import { ENEMIES, VICTORY_HEAL, isBoss, perkOf } from './balance.js';
import { me, reach } from './board.js';
import { ITEM_NAMES } from './content.js';
import { expose, heal, hitPlayer, say, stun, wound } from './effects.js';
import { FIGHTERS, FOE_MOVES, SKILLS, SKILL_IDS } from './moves.js';
/**
 * A battle: you choose, then every enemy does what it announced. Runs start one
 * by walking into an enemy or getting caught by one. The result is worked out at
 * once, and `run.beats` tells the screen how to play it back, step by step.
 */
export const MAX_FOES = 2;
export const MAX_CHARGE = 5;
const START_CHARGE = 2;
/** Damage let through while guarding. */
const GUARD = 0.35;
const OPEN_BONUS = 1.5;
const WEAK_BONUS = 1.5;
/** Turns an enemy leaves you alone after you ran. */
const LOST_TRACK = 5;
export const isSkill = (c) => SKILL_IDS.includes(c);
/** The four skills of a pet's best stats, best first. */
export function skillsOf(pet) {
    return [...SKILL_IDS].sort((a, b) => stat(pet, SKILLS[b].stat) - stat(pet, SKILLS[a].stat)).slice(0, 4);
}
const stat = (pet, name) => Math.max(1, Math.min(100, Number(pet.stats[name]) || 1));
export const foesOf = (run) => (run.battle?.foes ?? []).flatMap(id => run.floor.enemies.find(e => e.id === id) ?? []);
export const moveOf = (run, e) => FOE_MOVES[run.battle?.moves[e.id] ?? 'bite'];
export const isOpen = (run, e) => e.exposed > 0 || run.battle?.marked === e.id || Boolean(moveOf(run, e).open);
export function runChance(run) {
    const foes = foesOf(run);
    if (foes.some(e => isBoss(e.kind)))
        return 0;
    if (foes.every(e => e.exposed > 0))
        return 1;
    return Math.min(1, 0.55 + 0.2 * (run.battle?.tries ?? 0));
}
// ─── telling the screen what happened ─────────────────────────────────────────
export function stageOf(run) {
    return {
        hp: run.hp, maxHp: run.maxHp, charge: run.battle?.charge ?? 0, shields: run.shields, guarding: Boolean(run.battle?.guarding),
        foes: foesOf(run).map(e => ({
            id: e.id, kind: e.kind, hp: Math.max(0, e.hp), maxHp: e.maxHp, shielded: e.shielded, open: isOpen(run, e), stunned: e.exposed > 0,
            next: e.exposed > 0 ? 'Stunned' : moveOf(run, e).name,
        })),
    };
}
/** Runs one step of the fight and records it, with whatever was said while it happened. */
function beat(run, cue, step) {
    const before = stageOf(run);
    const earlier = run.log;
    run.log = [];
    step();
    const said = run.log;
    run.log = [...earlier, ...said].slice(-40);
    const after = stageOf(run);
    const deltas = {};
    if (after.hp !== before.hp)
        deltas.pet = after.hp - before.hp;
    for (const f of before.foes) {
        const now = after.foes.find(o => o.id === f.id);
        const change = (now?.hp ?? 0) - f.hp;
        if (change)
            deltas[f.id] = change;
    }
    (run.beats ??= []).push({ ...cue, said, before, after, deltas });
}
// ─── beginning and end ────────────────────────────────────────────────────────
/** Starts a fight with an enemy and one awake friend of it that stands close by. */
export function openBattle(run, e, how) {
    const asleep = !e.awake;
    e.awake = true;
    e.hidden = false;
    const near = run.floor.enemies.filter(o => o !== e && o.awake && !o.hidden && reach(o, e) <= 2).sort((a, b) => reach(a, e) - reach(b, e));
    // THE_UNALLOCATED and its Echo always come together.
    const pair = e.kind === 'echo' || e.kind === 'unallocated' ? run.floor.enemies.find(o => o.kind === (e.kind === 'echo' ? 'unallocated' : 'echo')) : undefined;
    const foes = [e, ...(pair ? [pair] : near)].slice(0, MAX_FOES);
    run.battle = { foes: foes.map(f => f.id), round: 0, charge: START_CHARGE, guarding: false, tries: 0, moves: {}, rescued: run.saves.rescue, size: foes.length };
    run.phase = 'battle';
    for (const f of foes) {
        f.beat = 0;
        f.reload = 0;
        f.exposed = Math.min(f.exposed, isBoss(f.kind) ? 1 : 2);
    }
    if (asleep && how === 'meet')
        e.exposed = 1;
    plan(run);
    beat(run, { kind: 'open', actor: 'pet' }, () => {
        const names = foes.map(f => ENEMIES[f.kind].name).join(' and ');
        say(run, how === 'ambush' ? `${names} caught you!` : asleep ? `You sneak up on ${names}.` : `${names} ${foes.length > 1 ? 'stand' : 'stands'} in your way!`);
    });
    if (how === 'ambush')
        foeActs(run, e);
    settle(run);
}
/** Lets go of the fight when it is over, one way or another. */
function settle(run) {
    const { battle } = run;
    if (!battle)
        return true;
    battle.foes = foesOf(run).map(e => e.id);
    // A rescue takes the pet out of the fight.
    const pulled = run.saves.rescue && !battle.rescued;
    if (battle.foes.length > 0 && run.phase === 'battle' && !pulled)
        return false;
    if (pulled)
        leaveFoes(run);
    else if (run.phase !== 'over') {
        beat(run, { kind: 'won', actor: 'pet' }, () => {
            const back = heal(run, VICTORY_HEAL * battle.size);
            say(run, `${run.pet.name} wins!${back ? ` Catching your breath: +${back} HP.` : ''}`);
        });
    }
    close(run);
    return true;
}
function leaveFoes(run) {
    for (const e of foesOf(run)) {
        e.reload = LOST_TRACK;
        e.exposed = 0;
        e.intent = { kind: 'rest' };
    }
}
function close(run) {
    run.battle = undefined;
    run.phased = false;
    if (run.phase === 'battle')
        run.phase = 'explore';
}
// ─── a round ──────────────────────────────────────────────────────────────────
/** Why a command cannot be used now, or null. */
export function commandProblem(run, command) {
    const { battle } = run;
    if (!battle)
        return 'There is no fight.';
    if (isSkill(command)) {
        if (!skillsOf(run.pet).includes(command))
            return `${run.pet.name} does not know that.`;
        return battle.charge >= SKILLS[command].cost ? null : `Needs ${SKILLS[command].cost} charge. You get 1 a turn, and 2 for guarding.`;
    }
    switch (command) {
        case 'patch': return run.belt.patch <= 0 ? 'No Med-Patches left.' : run.hp >= run.maxHp ? 'Health is already full.' : null;
        case 'emp': return run.belt.emp <= 0 ? 'No EMP Grenades left.' : null;
        case 'blink': return run.belt.blink <= 0 ? 'No Phase Blinks left.' : foesOf(run).some(e => isBoss(e.kind)) ? 'It would only follow you.' : null;
        case 'run': return runChance(run) > 0 ? null : 'There is no running from this one.';
        default: return null;
    }
}
/** One choice, and everything that follows from it. Returns false when it cannot be done. */
export function battleTurn(run, command, target) {
    const { battle } = run;
    if (!battle || commandProblem(run, command))
        return false;
    const foes = foesOf(run);
    const foe = foes.find(e => e.id === target) ?? foes[0];
    battle.guarding = command === 'guard';
    battle.last = isSkill(command) ? 'skill' : command === 'guard' ? 'guard' : 'hit';
    if (command === 'run' || command === 'blink') {
        if (escape(run, command))
            return true;
    }
    else if (command === 'guard') {
        beat(run, { kind: 'guard', actor: 'pet' }, () => { gainCharge(run, 1); say(run, `${run.pet.name} braces.`); });
    }
    else if (command === 'patch') {
        beat(run, { kind: 'heal', actor: 'pet' }, () => {
            run.belt.patch--;
            run.tally.patchesUsed++;
            say(run, `Med-Patch applied. +${heal(run, me(run).heal)} HP.`);
        });
    }
    else if (command === 'emp') {
        beat(run, { kind: 'skill', actor: 'pet', fx: 'wave' }, () => {
            run.belt.emp--;
            for (const e of foes)
                stun(run, e);
            say(run, `${ITEM_NAMES.emp}! ${foes.length > 1 ? 'They are' : 'It is'} stunned.`);
        });
    }
    else if (command === 'attack') {
        beat(run, { kind: 'hit', actor: 'pet', target: foe.id, fx: 'lunge' }, () => { say(run, `${run.pet.name} attacks!`); strike(run, foe, 1); });
    }
    else {
        beat(run, { kind: 'skill', actor: 'pet', target: foe.id, fx: SKILLS[command].fx }, () => useSkill(run, foe, command));
    }
    if (settle(run))
        return true;
    // A round with no connection: nobody but you gets a turn.
    const lost = run.mutators.includes('packetloss') && (battle.round + 1) % 6 === 0;
    if (lost)
        beat(run, { kind: 'rest', actor: 'pet' }, () => say(run, 'Packet loss. Every enemy freezes.'));
    for (const e of lost ? [] : foesOf(run)) {
        if (!run.floor.enemies.includes(e))
            continue;
        foeActs(run, e);
        if (settle(run))
            return true;
    }
    run.phased = false;
    battle.guarding = false;
    battle.round++;
    run.turn++;
    gainCharge(run, 1);
    if (run.weakened > 0)
        run.weakened--;
    for (const e of foesOf(run)) {
        if (e.rattled > 0)
            e.rattled--;
        if (e.steady > 0)
            e.steady--;
    }
    plan(run);
    return true;
}
function gainCharge(run, n) {
    run.battle.charge = Math.min(MAX_CHARGE, run.battle.charge + n);
}
function escape(run, how) {
    const sure = how === 'blink';
    const away = sure || run.rng.combat() < runChance(run);
    beat(run, { kind: away ? 'away' : 'guard', actor: 'pet' }, () => {
        if (sure)
            run.belt.blink--;
        say(run, !away ? 'No way past!' : sure ? 'Blink. You are gone before it looks up.' : 'You got away. It will take a moment to find you again.');
    });
    if (!away) {
        run.battle.tries++;
        return false;
    }
    leaveFoes(run);
    close(run);
    return true;
}
/** The pet hits something. Everything that makes hits better comes together here. */
function strike(run, e, power, weak = false) {
    const { damage, critChance, rattle } = me(run);
    const { name } = ENEMIES[e.kind];
    if (e.shielded) {
        say(run, `${name}'s shield takes the hit.`);
        return;
    }
    const flat = damage + run.bonusDamage + (!e.heckled && perkOf(run.pet) === 'vanguard' ? 2 : 0) - (run.weakened > 0 ? 1 : 0);
    const crit = run.rng.combat() < critChance;
    const total = Math.max(1, Math.round(flat * power * (isOpen(run, e) ? OPEN_BONUS : 1) * (weak ? WEAK_BONUS : 1) * (crit ? (run.modules.includes('recursive') ? 2.25 : 1.5) : 1)));
    say(run, `${crit ? 'Critical hit! ' : ''}${weak ? 'That is its weak spot! ' : ''}${name} takes ${total}.`);
    if (run.battle?.marked === e.id)
        run.battle.marked = undefined;
    if (!e.heckled) {
        e.heckled = true;
        e.rattled = Math.max(e.rattled, rattle.turns);
    }
    wound(run, e, total);
}
function useSkill(run, e, id) {
    const skill = SKILLS[id];
    const { name } = ENEMIES[e.kind];
    run.battle.charge -= skill.cost;
    say(run, `${run.pet.name} uses ${skill.name}!`);
    const spread = Array.isArray(skill.power) ? skill.power[0] + run.rng.combat() * (skill.power[1] - skill.power[0]) : skill.power;
    // From 0.8 times for a poor stat to 1.2 times for a perfect one.
    const power = spread * (0.8 + stat(run.pet, skill.stat) / 250);
    const weak = FIGHTERS[e.kind].weak === id;
    if (id === 'short' && e.shielded && e.kind !== 'unallocated') {
        e.shielded = false;
        say(run, `${name}'s shield goes out.`);
    }
    if (id === 'pepsong')
        say(run, `+${heal(run, Math.round(me(run).heal * 0.8))} HP.`);
    strike(run, e, power, weak);
    if (weak || id === 'deepscan')
        learn(run, e);
    if (e.hp <= 0 || !run.battle)
        return;
    if (id === 'deepscan' && !e.shielded && e.exposed === 0) {
        // Open for the next hit, but still able to act.
        run.battle.marked = e.id;
        say(run, `Weak to ${SKILLS[FIGHTERS[e.kind].weak].name}.`);
    }
    if (id === 'short' && e.exposed === 0 && run.rng.combat() < me(run).hackChance * (isBoss(e.kind) ? 0.4 : 0.6)) {
        stun(run, e);
        if (e.exposed > 0)
            say(run, `${name} is stunned!`);
    }
    if (id === 'roast')
        e.rattled = 3;
}
function learn(run, e) {
    run.known = [...new Set([...(run.known ?? []), e.kind])];
}
// ─── the other side ───────────────────────────────────────────────────────────
function foeActs(run, e) {
    const name = ENEMIES[e.kind].name;
    if (e.exposed > 0) {
        beat(run, { kind: 'rest', actor: e.id }, () => { say(run, `${name} is stunned.`); e.exposed--; });
        return;
    }
    const move = moveOf(run, e);
    e.beat++;
    if (move.power === 0) {
        beat(run, { kind: move.shield ? 'guard' : 'rest', actor: e.id }, () => say(run, move.line.replace('%s', name)));
        return;
    }
    beat(run, { kind: 'hit', actor: e.id, fx: move.fx }, () => {
        say(run, move.line.replace('%s', name));
        const before = run.hp;
        hitPlayer(run, e, move.power * (run.battle.guarding ? GUARD : 1));
        const took = before - run.hp;
        if (move.drain && took > 0)
            e.hp = Math.min(e.maxHp, e.hp + Math.round(took * move.drain));
        // Standing firm against a big one throws the enemy off balance.
        if (run.battle?.guarding && move.power >= 1.5 && run.floor.enemies.includes(e) && !e.shielded) {
            expose(run, e, 1);
            say(run, `You hold! ${name} loses its balance.`);
        }
    });
}
/** Announces what every enemy will do next. */
function plan(run) {
    const battle = run.battle;
    for (const e of foesOf(run)) {
        const { moves, angry } = FIGHTERS[e.kind];
        const list = angry && e.hp <= e.maxHp / 2 ? angry : moves;
        let next = list[e.beat % list.length];
        if (e.kind === 'echo' && battle.last)
            next = battle.last === 'guard' ? 'mimicguard' : battle.last === 'skill' ? 'mimicskill' : 'mimic';
        battle.moves[e.id] = next;
        if (e.exposed > 0) {
            e.shielded = false;
            continue;
        }
        e.shielded = Boolean(FOE_MOVES[next].shield)
            || (e.kind === 'unallocated' && run.floor.enemies.some(o => o.kind === 'echo'));
    }
}
/** An enemy that turns up during a fight joins it, if there is room. */
export function joinBattle(run, e) {
    const { battle } = run;
    if (!battle || battle.foes.length >= MAX_FOES)
        return;
    battle.foes.push(e.id);
    battle.size++;
    e.beat = 0;
    battle.moves[e.id] = FIGHTERS[e.kind].moves[0];
}
