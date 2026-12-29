import { EMP_STUN, ENEMIES, STUMBLES_PER_FLOOR, isBoss, shardsFor } from './balance.js';
import { joinBattle } from './battle.js';
import { EVENTS, LORE, quip } from './content.js';
import { DIRS, enemyAt, me, reach, same, steps, strength, threatened } from './board.js';
import { distances, isSolid, key, makeEnemy, tileAt } from './generation.js';
/** What can happen to the player, the enemies and the shards, whoever caused it. */
const LOG_LINES = 40;
export function say(run, text) {
    run.log.push(text);
    if (run.log.length > LOG_LINES)
        run.log.shift();
}
export function heal(run, amount) {
    const before = run.hp;
    run.hp = Math.min(run.maxHp, run.hp + amount);
    return run.hp - before;
}
/** Adds loose shards at this depth's worth and returns how many. */
export function gain(run, amount) {
    const shards = shardsFor(run, amount);
    run.atRisk += shards;
    return shards;
}
export function finish(run, outcome) {
    run.outcome = outcome;
    run.phase = 'over';
}
/** The next unread page of the Lore Codex, earliest chapter first, never past this Act's. */
export function findLore(run) {
    const known = new Set([...run.past.lore, ...run.lore]);
    const missing = LORE.filter(p => !known.has(p.id));
    const found = missing.find(p => p.chapter < Math.ceil(run.floor.number / 3)) ?? missing[0];
    if (!found)
        return;
    run.lore.push(found.id);
    say(run, `Lore Codex page found: ${found.title}.`);
}
// ─── enemies ──────────────────────────────────────────────────────────────────
/** Leaves an enemy open for a while. Its plan is off. */
export function expose(run, e, turns) {
    e.exposed = Math.max(e.exposed, turns);
    e.shielded = false;
    if (run.modules.includes('coil') && run.scanCooldown > 0)
        run.scanCooldown--;
}
/** A stun from an EMP. Bosses shrug it off after one turn, and for a while after that. */
export function stun(run, e) {
    e.awake = true;
    e.hidden = false;
    if (isBoss(e.kind)) {
        if (e.steady > 0)
            return;
        e.steady = 4;
        // A dropped shield is worth hitting; anything else just loses its turn.
        expose(run, e, e.shielded ? 2 : 1);
    }
    else {
        expose(run, e, EMP_STUN);
        e.reload = 0;
    }
    e.intent = { kind: 'rest' };
}
export function wound(run, e, damage, cause = 'hit') {
    if (e.shielded || !run.floor.enemies.includes(e))
        return;
    e.hp -= damage;
    if (e.hp > 0) {
        if (isBoss(e.kind) && !e.called && e.hp <= e.maxHp / 2)
            secondWind(run, e);
        return;
    }
    run.floor.enemies = run.floor.enemies.filter(o => o !== e);
    run.kills++;
    if (cause === 'static')
        run.tally.staticKills++;
    const { name, shards } = ENEMIES[e.kind];
    say(run, `${name} deleted. +${gain(run, shards)} shards.`);
    if (run.modules.includes('symlink') && run.used.symlink < 3) {
        run.used.symlink++;
        heal(run, 2);
    }
    if (e.kind === 'echo')
        for (const o of run.floor.enemies)
            if (o.kind === 'unallocated') {
                say(run, 'With the Echo gone, THE_UNALLOCATED can be touched.');
                o.shielded = false;
            }
    if (isBoss(e.kind))
        bossDown(run, e);
}
function bossDown(run, e) {
    if (!isBoss(e.kind))
        return;
    run.bosses.push(e.kind);
    if (run.modules.length === 0)
        run.tally.bareBoss = true;
    // Anything it called goes with it, so the walk to the exit is quiet.
    run.floor.enemies = [];
    say(run, `${run.pet.name}: "${quip(run.pet.species, 'boss')}"`);
    if (e.kind === 'unallocated' && run.mode !== 'endless') {
        run.floor.eventId = 'ending';
        run.eventAt = undefined;
        run.phase = 'event';
        return;
    }
    findLore(run);
    say(run, 'The beacon lights up, and the stairs unlock.');
}
/** What each boss does once, at half health. */
function secondWind(run, boss) {
    boss.called = true;
    if (boss.kind === 'hound') {
        if (summon(run, boss, 'glitchbug'))
            say(run, 'The Hound howls in hexadecimal. A Glitchbug answers.');
    }
    else if (boss.kind === 'sentinel') {
        if (summon(run, boss, 'worm'))
            say(run, 'SENTINEL_0xF opens a hatch. A Worm-Drone rolls out.');
    }
    else {
        say(run, 'THE_UNALLOCATED spreads out. It stops bothering with rows.');
        const boon = storyBoon(run);
        if (boon)
            applyBoon(run, boss, boon);
    }
}
/** Puts a helper on the floor, a fair distance from the player. */
export function summon(run, caller, kind) {
    const near = distances(run.floor, caller, (x, y) => !isSolid(tileAt(run.floor, x, y)));
    let best = null;
    let far = -1;
    for (const [k] of near) {
        const [x, y] = k.split(',').map(Number);
        const at = { x, y };
        const d = steps(at, run.player);
        if (x < 9 || d > 8 || d <= far || enemyAt(run, at) || tileAt(run.floor, x, y) !== '.')
            continue;
        best = at;
        far = d;
    }
    if (!best)
        return false;
    const e = makeEnemy(kind, best, Math.max(...run.floor.enemies.map(o => o.id)) + 1, run.rng.enemies);
    e.awake = true;
    run.floor.enemies.push(e);
    joinBattle(run, e);
    return true;
}
/** The latest story choice of this run that THE_UNALLOCATED has reason to remember. */
function storyBoon(run) {
    return Object.entries(run.choices)
        .map(([id, index]) => EVENTS[id].choices[index]?.boon)
        .filter((b) => Boolean(b))
        .at(-1);
}
function applyBoon(run, boss, { kind, line }) {
    say(run, line);
    if (kind === 'heal')
        heal(run, 12);
    else if (kind === 'shield')
        run.shields += 2;
    else if (kind === 'stun') {
        boss.intent = { kind: 'rest' };
        expose(run, boss, 4);
    }
    else
        boss.hp = Math.max(1, boss.hp - 12);
}
/** Stuns everything within reach and burns out the traps there. */
export function pulse(run, radius) {
    const hit = run.floor.enemies.filter(e => reach(e, run.player) <= radius);
    for (const e of hit)
        stun(run, e);
    run.floor.traps = run.floor.traps.filter(t => reach(t, run.player) > radius);
    return hit.length;
}
// ─── the player ───────────────────────────────────────────────────────────────
/** Clumsiness paying off. At most twice a floor, and each object only gets one try. */
export function stumble(run, shards) {
    if (run.used.stumbles >= STUMBLES_PER_FLOOR || run.rng.combat() >= me(run).stumbleChance)
        return false;
    run.used.stumbles++;
    run.tally.stumbles++;
    const total = gain(run, shards + (run.modules.includes('magnet') ? 35 : 0));
    say(run, `Lucky stumble! +${total} shards. "${quip(run.pet.species, 'stumble')}"`);
    if (run.modules.includes('wiring') && run.used.stumbles === 1 && pulse(run, 1) > 0)
        say(run, 'Loose Wiring sparks and stuns everything nearby.');
    return true;
}
export function hitPlayer(run, e, power = 1) {
    const { name } = ENEMIES[e.kind];
    if (run.phased)
        return;
    if (run.rng.combat() < me(run).dodge) {
        say(run, `${run.pet.name} trips, and ${name} hits thin air.`);
        return;
    }
    if (run.modules.includes('capacitor') && !run.used.capacitor) {
        run.used.capacitor = true;
        say(run, `Buffer Capacitor absorbs ${name}'s hit.`);
        return;
    }
    if (run.shields > 0) {
        run.shields--;
        say(run, `Your shield blocks ${name}'s hit.`);
        return;
    }
    let damage = Math.max(1, Math.round(strength(run, e) * power));
    if (run.modules.includes('mirror') && !run.used.mirror && (isBoss(e.kind) || e.kind === 'echo')) {
        run.used.mirror = true;
        const back = Math.floor(damage / 2);
        damage -= back;
        say(run, `Mirror Buffer sends ${back} back.`);
        wound(run, e, back);
    }
    say(run, `${name} hits you for ${damage}.`);
    if (run.modules.includes('firewall') && !run.used.firewall) {
        run.used.firewall = true;
        say(run, 'Snarky Firewall sends 4 back.');
        wound(run, e, 4);
    }
    if (e.kind === 'leech') {
        run.scanCooldown += 3;
        e.hp = Math.min(e.maxHp, e.hp + 3);
        say(run, 'It drains your scanner. 3 more turns to charge.');
    }
    hurt(run, damage);
}
/** Takes health, and spends a one-time save before letting a run end. */
export function hurt(run, damage) {
    if (run.phased)
        return;
    const before = run.hp;
    run.hp = Math.max(0, run.hp - damage);
    run.tally.actDamage += before - run.hp;
    if (run.hp > 0) {
        const line = run.maxHp * 0.25;
        if (before > line && run.hp <= line)
            say(run, `${run.pet.name}: "${quip(run.pet.species, 'low')}"`);
        return;
    }
    // The rest of this turn cannot undo a save.
    if (run.modules.includes('reboot') && !run.saves.reboot) {
        run.saves.reboot = true;
        run.hp = 1;
        run.phased = true;
        if (run.battle) {
            for (const e of run.floor.enemies)
                if (run.battle.foes.includes(e.id))
                    stun(run, e);
        }
        else
            pulse(run, 1);
        say(run, 'Emergency Reboot! You are back with 1 HP.');
        return;
    }
    if (!run.saves.rescue) {
        run.saves.rescue = true;
        run.hp = 1;
        run.phased = true;
        stepToSafety(run);
        const friend = run.pet.bestFriend;
        if (friend) {
            run.saves.rescuer = friend;
            say(run, `${friend.name} jumps in front of you! "Not today." You are pulled clear with 1 HP.`);
        }
        else
            say(run, 'An old recovery partition catches you and sets you down with 1 HP.');
        return;
    }
    say(run, 'Signal lost.');
    finish(run, 'lost');
}
/** The nearest tile with no static, trap or warned strike on it. Stays put if there is none. */
function stepToSafety(run) {
    const danger = threatened(run);
    const near = distances(run.floor, run.player, (x, y) => !isSolid(tileAt(run.floor, x, y)) && !enemyAt(run, { x, y }));
    for (const [k] of near) {
        const [x, y] = k.split(',').map(Number);
        const at = { x, y };
        if (tileAt(run.floor, x, y) === '~' || danger.has(key(x, y)) || run.floor.traps.some(t => same(t, at)))
            continue;
        // Next to an enemy is not safe either.
        if (DIRS.some(d => enemyAt(run, { x: x + d.x, y: y + d.y })))
            continue;
        run.player = at;
        return;
    }
}
