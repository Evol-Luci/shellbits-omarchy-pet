import { hashString, mulberry32 } from '../../../utils/rng.js';
import { BLINK_RANGE, CAMPFIRE_HEAL, CAMPFIRE_MAX_HP, EMP_RADIUS, LAST_FLOOR, MAX_BELT, MAX_MODULES, REROLL_TECH, STAIRS_HEAL, START_BELT, TRAP_DAMAGE, actOf, isBossFloor, maxHpFor, perkOf, priceOf, } from './balance.js';
import { ACT_EVENTS, ARC_IDS, CAMPFIRE_ALLY, CAMPFIRE_ALONE, DEEP_MUTATORS, EVENTS, ITEM_NAMES, MODULES, MODULE_IDS, MUTATORS, quip, } from './content.js';
import { enemyAt, exitReady, inView, interactable, me, reach, same } from './board.js';
import { finish, findLore, gain, heal, hurt, pulse, say, stumble, wound } from './effects.js';
import { battleTurn, openBattle } from './battle.js';
import { commitIntents, floorTurn } from './foes.js';
import { distances, generateFloor, isSolid, key, tileAt } from './generation.js';
export { canSee, enemyAt, exitReady, inDanger, inView, interactable, strength, threatened, } from './board.js';
/**
 * Sector Crawl's rules, with no drawing, clock or save access. `act` applies
 * one player action and, if it took a turn, everything the floor does back.
 * The same seed, pet and actions always give the same run.
 */
const STREAMS = ['topology', 'enemies', 'events', 'loot', 'combat', 'flavor'];
/** Separate streams, so a lucky pet rolling more often never changes the map. */
function streams(seed) {
    return Object.fromEntries(STREAMS.map(name => [name, mulberry32(hashString(`${seed}:${name}`))]));
}
export function createRun(pet, seed, { past, daily, id } = {}) {
    const rng = streams(seed);
    const mutators = daily ? [daily.mutator] : [];
    const maxHp = maxHpFor(pet) + (daily?.mutator === 'borrowed' ? 6 : 0);
    const run = {
        id: id ?? seed, seed, mode: daily ? 'daily' : 'standard', daily, mutators, pet, past: past ?? { lore: [], arcs: {} }, rng,
        phase: 'explore', floor: undefined, player: { x: 0, y: 0 },
        hp: maxHp, maxHp, belt: { ...START_BELT }, scanCooldown: 0, shields: 0,
        modules: [], draft: [], canReroll: false, banked: 0, atRisk: 0, floorsCleared: 0, bosses: [],
        kills: 0, turn: 0, floorTurns: 0, bonusDamage: 0, weakened: 0,
        used: { stumbles: 0, symlink: 0, capacitor: false, firewall: false, mirror: false },
        saves: { reboot: false, rescue: false }, phased: false, choices: {}, lore: [],
        tally: { stumbles: 0, hacks: 0, failedHacks: 0, staticKills: 0, patchesUsed: 0, actDamage: 0, cleanActs: 0, bareBoss: false },
        log: [],
    };
    if (daily?.mutator === 'readonly')
        run.belt.patch = MAX_BELT;
    if (daily?.mutator === 'emergency')
        run.belt = { patch: 2, emp: 2, blink: 2 };
    if (daily?.mutator === 'hotswap')
        run.modules.push(MODULE_IDS[Math.floor(rng.loot() * MODULE_IDS.length)]);
    enterFloor(run, 1);
    if (daily)
        say(run, `Daily run ${daily.date}: ${MUTATORS[daily.mutator].name}. ${MUTATORS[daily.mutator].text}`);
    say(run, `${pet.name} drops into sector 0x01. It smells of warm dust.`);
    return run;
}
/** The story for a floor. Peeked from its own stream so it does not depend on how earlier floors were played. */
function storyFor(run, number) {
    if (isBossFloor(number))
        return undefined;
    const act = actOf(number);
    const story = mulberry32(hashString(`${run.seed}:story:${act}`));
    const inFirst = story() < 0.5;
    if (inFirst !== (number % 3 === 1))
        return undefined;
    const pool = ACT_EVENTS[act - 1] ?? ACT_EVENTS.flat();
    return pool[Math.floor(story() * pool.length)];
}
const OPENINGS = {
    3: 'Sector 0x03. Something large is panting in the dark.',
    4: 'The Static Archive. Endless shelves, and all of them are humming.',
    6: 'Sector 0x06. A shield the size of a door turns to face you.',
    7: 'The Kernel Abyss. The floor is only here because you expect it.',
    9: 'Sector 0x09. It is very quiet. Something is holding its breath.',
    10: 'Overflow Deep. Nobody has written this part down.',
};
export const hex = (n) => `0x${n.toString(16).toUpperCase().padStart(2, '0')}`;
function enterFloor(run, number, revealed = false) {
    if (run.mode === 'endless' && number > LAST_FLOOR + 1 && number % 3 === 1) {
        const next = DEEP_MUTATORS.filter(m => !run.mutators.includes(m));
        const added = next[Math.floor(run.rng.flavor() * next.length)];
        if (added) {
            run.mutators.push(added);
            say(run, `The Deep shifts: ${MUTATORS[added].name}. ${MUTATORS[added].text}`);
        }
    }
    run.floor = generateFloor(number, run.rng, storyFor(run, number), run.mutators);
    run.player = { ...run.floor.spawn };
    run.used = { stumbles: 0, symlink: 0, capacitor: false, firewall: false, mirror: false };
    run.floorTurns = 0;
    run.phase = 'explore';
    if (number > 1)
        say(run, OPENINGS[number] ?? `Sector ${hex(number)}. The walls hum a little louder.`);
    if (revealed)
        revealFloor(run);
    look(run);
    commitIntents(run);
}
export function currentEvent(run) {
    const id = run.floor.eventId;
    if (!id)
        return null;
    const event = EVENTS[id];
    const before = run.past.arcs[id];
    const text = event.stages[Math.min(event.stages.length - 1, before?.met ?? 0)];
    const last = before ? event.choices[before.choice]?.echo : undefined;
    return { ...event, text, echo: last && `Last time you ${last}.` };
}
function look(run) {
    const { vision } = me(run);
    for (let y = run.player.y - vision; y <= run.player.y + vision; y++) {
        for (let x = run.player.x - vision; x <= run.player.x + vision; x++) {
            if (inView(run, { x, y }))
                run.floor.seen.add(key(x, y));
        }
    }
    if (perkOf(run.pet) === 'scout')
        for (const t of run.floor.traps)
            if (reach(t, run.player) <= 3)
                t.known = true;
}
function revealFloor(run) {
    for (let y = 0; y < run.floor.height; y++)
        for (let x = 0; x < run.floor.width; x++)
            run.floor.seen.add(key(x, y));
    for (const t of run.floor.traps)
        t.known = true;
}
// ─── the player's side ────────────────────────────────────────────────────────
/** Applies one action. Returns whether it did anything. */
export function act(run, action) {
    run.beats = undefined;
    if (run.phase === 'over')
        return false;
    if (run.phase === 'home')
        return homeAction(run, action);
    if (action.type === 'leave') {
        finish(run, 'left');
        return true;
    }
    switch (run.phase) {
        case 'battle': {
            if (action.type !== 'battle' || !battleTurn(run, action.command, action.target))
                return false;
            // Whatever is left on the floor makes new plans once the dust settles.
            if (run.phase === 'explore') {
                look(run);
                commitIntents(run);
            }
            return true;
        }
        case 'event': return action.type === 'choose' && chooseEvent(run, action.index);
        case 'campfire': return campfireAction(run, action);
        case 'draft': return draftAction(run, action);
        case 'replace': return replaceAction(run, action);
        default:
    }
    if (!playerTurn(run, action))
        return false;
    // Phases change inside playerTurn, which the compiler cannot see.
    if (run.phase !== 'explore') {
        run.phased = false;
        return true;
    }
    look(run);
    floorTurn(run);
    return true;
}
function playerTurn(run, action) {
    switch (action.type) {
        case 'wait': return true;
        case 'move': return move(run, action.dx, action.dy);
        case 'patch': return usePatch(run);
        case 'emp': return useEmp(run);
        case 'blink': return useBlink(run, { x: action.x, y: action.y });
        case 'scan': return scan(run);
        case 'interact': return interact(run);
        default: return false;
    }
}
function usePatch(run) {
    if (run.belt.patch <= 0) {
        say(run, 'No Med-Patches left.');
        return false;
    }
    if (run.hp >= run.maxHp) {
        say(run, 'Health is already full.');
        return false;
    }
    run.belt.patch--;
    run.tally.patchesUsed++;
    say(run, `Med-Patch applied. +${heal(run, me(run).heal)} HP.`);
    return true;
}
function useEmp(run) {
    if (run.belt.emp <= 0) {
        say(run, 'No EMP Grenades left.');
        return false;
    }
    run.belt.emp--;
    const hit = pulse(run, EMP_RADIUS);
    say(run, hit ? `EMP! ${hit} ${hit === 1 ? 'enemy is' : 'enemies are'} stunned.` : 'EMP! The lights flicker. Nothing was close enough.');
    return true;
}
/** Why a Phase Blink cannot land on a tile, or null when it can. */
export function blinkProblem(run, at) {
    if (run.belt.blink <= 0)
        return 'No Phase Blinks left.';
    if (same(at, run.player))
        return 'You are already here.';
    if (reach(at, run.player) > BLINK_RANGE)
        return `Too far. A Blink reaches ${BLINK_RANGE} tiles.`;
    if (!run.floor.seen.has(key(at.x, at.y)))
        return 'You cannot see what is there.';
    const tile = tileAt(run.floor, at.x, at.y);
    if (isSolid(tile) || enemyAt(run, at))
        return 'Something is in the way.';
    if (tile === '~')
        return 'Static scrambles the landing.';
    // Never into a room there is no way out of.
    const linked = distances(run.floor, run.player, (x, y) => tileAt(run.floor, x, y) === '%' || !isSolid(tileAt(run.floor, x, y)));
    return linked.has(key(at.x, at.y)) ? null : 'There is no way back from there.';
}
function useBlink(run, at) {
    const problem = blinkProblem(run, at);
    if (problem) {
        say(run, problem);
        return false;
    }
    run.belt.blink--;
    say(run, 'Blink. You are over here now.');
    arrive(run, at);
    return true;
}
function move(run, dx, dy) {
    if (Math.abs(dx) + Math.abs(dy) !== 1)
        return false;
    const to = { x: run.player.x + dx, y: run.player.y + dy };
    const enemy = enemyAt(run, to);
    if (enemy) {
        if (enemy.hidden) {
            enemy.hidden = false;
            enemy.awake = true;
            say(run, 'The cache opens. It has teeth.');
            openBattle(run, enemy, 'ambush');
        }
        else
            openBattle(run, enemy, 'meet');
        return true;
    }
    const tile = tileAt(run.floor, to.x, to.y);
    if (tile === '%')
        return chip(run, to);
    if (tile === 'T' || tile === '?' || tile === 'R')
        return interact(run, to);
    if (isSolid(tile))
        return false;
    arrive(run, to);
    return true;
}
/** Steps onto a tile and deals with whatever is lying there. */
function arrive(run, to) {
    run.player = to;
    const cache = run.floor.caches.findIndex(c => same(c, to));
    if (cache >= 0) {
        const [found] = run.floor.caches.splice(cache, 1);
        say(run, `Cache recovered. +${gain(run, found.shards)} shards.`);
    }
    const item = run.floor.items.find(p => same(p, to));
    if (item) {
        if (give(run, item.kind)) {
            run.floor.items = run.floor.items.filter(i => i !== item);
            say(run, `Found a ${ITEM_NAMES[item.kind]}.`);
        }
        else
            say(run, `You carry ${MAX_BELT} already. The ${ITEM_NAMES[item.kind]} stays here.`);
    }
    const trap = run.floor.traps.findIndex(t => same(t, to));
    if (trap >= 0) {
        run.floor.traps.splice(trap, 1);
        if (stumble(run, 15))
            say(run, `${run.pet.name} trips over the trap and lands on its power supply.`);
        else
            springTrap(run);
    }
    if (run.phase !== 'explore')
        return;
    const tile = tileAt(run.floor, to.x, to.y);
    const ready = exitReady(run);
    if (tile === '>')
        say(run, ready ? 'Stairs. Press E to go deeper.' : 'The stairs are locked while the boss is running.');
    if (tile === '^')
        say(run, ready ? 'Extraction beacon. Press E to leave with every shard.' : 'The beacon is dead while the boss is running.');
}
function springTrap(run) {
    say(run, `A trap snaps shut. -${TRAP_DAMAGE} HP.`);
    hurt(run, TRAP_DAMAGE);
}
/** Adds a tool to the belt, if there is room. */
function give(run, kind) {
    if (run.belt[kind] >= MAX_BELT)
        return false;
    run.belt[kind]++;
    return true;
}
/** A cracked wall gives way on the second hit, or the first with some luck or the right hat. */
function chip(run, at) {
    const k = key(at.x, at.y);
    const first = !run.floor.cracks[k];
    if (first && perkOf(run.pet) !== 'hardware' && !stumble(run, 10)) {
        run.floor.cracks[k] = 1;
        say(run, 'The cracked wall shakes. One more hit.');
        return true;
    }
    run.floor.tiles[at.y][at.x] = '.';
    say(run, 'The cracked wall falls apart.');
    return true;
}
function scan(run) {
    if (run.scanCooldown > 0) {
        say(run, `Scan is charging: ${run.scanCooldown} more ${run.scanCooldown === 1 ? 'turn' : 'turns'}.`);
        return false;
    }
    const { scanRadius: radius, scanCooldown } = me(run);
    let traps = 0;
    const near = (p) => (p.x - run.player.x) ** 2 + (p.y - run.player.y) ** 2 <= (radius + 0.5) ** 2;
    for (let y = 0; y < run.floor.height; y++)
        for (let x = 0; x < run.floor.width; x++)
            if (near({ x, y }))
                run.floor.seen.add(key(x, y));
    for (const t of run.floor.traps)
        if (!t.known && near(t)) {
            t.known = true;
            traps++;
        }
    const found = run.floor.enemies.filter(near);
    const mimics = found.filter(e => e.hidden);
    for (const m of mimics)
        m.hidden = false;
    // One more than the wait, because this turn's end takes one off.
    run.scanCooldown = scanCooldown + 1;
    const parts = [
        found.length ? `${found.length} ${found.length === 1 ? 'process' : 'processes'}` : '',
        traps ? `${traps} ${traps === 1 ? 'trap' : 'traps'}` : '',
        mimics.length ? 'a cache that is not a cache' : '',
    ].filter(Boolean);
    say(run, `Scan: ${parts.length ? parts.join(', ') : 'nothing new'}.`);
    if (run.modules.includes('ping'))
        for (const e of found) {
            e.awake = true;
            wound(run, e, 3);
        }
    return true;
}
function interact(run, target) {
    const spot = target ? { at: target, tile: tileAt(run.floor, target.x, target.y) } : interactable(run);
    if (!spot) {
        say(run, 'Nothing to use here.');
        return false;
    }
    switch (spot.tile) {
        case '>':
            descend(run);
            return true;
        case '^':
            leaveByBeacon(run);
            return true;
        case '?':
            run.phase = 'event';
            run.eventAt = spot.at;
            return true;
        case 'R': return hackRelay(run, spot.at);
        case 'trap': return disarm(run, spot.at);
        default: return hackTerminal(run, spot.at);
    }
}
function tryHack(run, bonus = 0) {
    const ok = run.rng.combat() < me(run).hackChance + bonus;
    run.tally[ok ? 'hacks' : 'failedHacks']++;
    return ok;
}
/** A terminal gets one try, then it is spent either way. */
function hackTerminal(run, at) {
    run.floor.tiles[at.y][at.x] = '.';
    const ok = tryHack(run);
    if (run.modules.includes('scavenger'))
        say(run, `You keep the spare parts. +${gain(run, 15)} shards.`);
    if (ok) {
        revealFloor(run);
        say(run, `Terminal unlocked: a map of this sector and ${gain(run, 40)} shards.`);
        findLore(run);
    }
    else {
        const zap = run.mutators.includes('terminals') ? 5 : 2;
        say(run, `Access denied. The terminal zaps you for ${zap} and goes dark.`);
        hurt(run, zap);
    }
    return true;
}
/** A relay drops the Sentinel's shield. A failed try hurts but can be repeated. */
function hackRelay(run, at) {
    const boss = run.floor.enemies.find(e => e.kind === 'sentinel');
    if (!boss?.awake || !boss.shielded) {
        say(run, 'The relay hums. Its shield is not up right now.');
        return false;
    }
    if (tryHack(run, 0.1)) {
        run.floor.tiles[at.y][at.x] = '.';
        boss.shielded = false;
        boss.exposed = 5;
        boss.intent = { kind: 'rest' };
        say(run, 'Relay cut. The shield drops and stays down for a while!');
    }
    else {
        say(run, 'The relay bites back for 2. Try again?');
        hurt(run, 2);
    }
    return true;
}
function disarm(run, at) {
    run.floor.traps = run.floor.traps.filter(t => !same(t, at));
    if (run.rng.combat() < me(run).hackChance + 0.2) {
        const pay = run.modules.includes('scavenger') ? ` +${gain(run, 15)} shards.` : '';
        say(run, `Trap disarmed.${pay}`);
        if (run.modules.includes('patchwork')) {
            run.shields++;
            say(run, 'Patchwork Armor turns it into a shield.');
        }
    }
    else
        springTrap(run);
    return true;
}
function chooseEvent(run, index) {
    const event = currentEvent(run);
    const choice = event?.choices[index];
    const id = run.floor.eventId;
    if (!choice || !id)
        return false;
    const apply = (effect, result) => {
        const shards = effect.shards ? ` +${gain(run, effect.shards)} shards.` : '';
        say(run, `${result}${shards}`);
        if (effect.hp && effect.hp > 0)
            heal(run, effect.hp);
        // A choice can cost health but never end the run.
        if (effect.hp && effect.hp < 0)
            run.hp = Math.max(1, run.hp + effect.hp);
        if (effect.damage)
            run.bonusDamage += effect.damage;
        if (effect.shield)
            run.shields += effect.shield;
        if (effect.reveal)
            revealFloor(run);
        if (effect.item && !give(run, effect.item))
            say(run, `You carry ${MAX_BELT} already, so you leave the ${ITEM_NAMES[effect.item]}.`);
        if (effect.lore)
            findLore(run);
    };
    apply(choice.effect, choice.result);
    if (choice.bonus && (run.pet.stats[choice.bonus.stat] ?? 0) >= 50)
        apply(choice.bonus.effect, choice.bonus.result);
    run.choices[id] = index;
    if (run.eventAt)
        run.floor.tiles[run.eventAt.y][run.eventAt.x] = '.';
    run.eventAt = undefined;
    run.phase = 'explore';
    if (id === 'ending')
        say(run, 'The beacon lights up. Time to go home.');
    return true;
}
// ─── between floors ───────────────────────────────────────────────────────────
function leaveByBeacon(run) {
    run.floorsCleared++;
    if (isBossFloor(run.floor.number))
        closeAct(run);
    if (run.floor.number === LAST_FLOOR && run.mode !== 'endless') {
        // The story is over and can be paid out. Only then comes the question.
        run.outcome = 'cleared';
        run.phase = 'home';
    }
    else
        finish(run, 'extracted');
}
function closeAct(run) {
    if (run.tally.actDamage === 0)
        run.tally.cleanActs++;
    run.tally.actDamage = 0;
}
function homeAction(run, action) {
    if (action.type === 'choose' && action.index === 1) {
        run.mode = 'endless';
        run.filed = { arcs: arcsMet(run) };
        run.outcome = undefined;
        makeSafe(run);
        openCampfire(run);
        return true;
    }
    if (action.type !== 'leave' && !(action.type === 'choose' && action.index === 0))
        return false;
    finish(run, 'cleared');
    return true;
}
/** Half of the loose shards become safe. */
function makeSafe(run) {
    const safe = Math.floor(run.atRisk / 2);
    run.banked += safe;
    run.atRisk -= safe;
    return safe;
}
function descend(run) {
    run.floorsCleared++;
    const safe = makeSafe(run);
    const rested = heal(run, STAIRS_HEAL);
    say(run, `Sector clear. ${safe} shards made safe.${rested ? ` A short rest: +${rested} HP.` : ''}`);
    if (isBossFloor(run.floor.number)) {
        closeAct(run);
        openCampfire(run);
    }
    else
        toDraft(run);
}
const WARES = ['patch', 'emp', 'blink', 'shield'];
function openCampfire(run) {
    const ally = run.pet.ally;
    run.campfire = { rested: false, ally };
    run.phase = 'campfire';
    // The Deep gives nothing for free.
    const extra = run.mode === 'endless' ? 0 : CAMPFIRE_MAX_HP;
    run.maxHp += extra;
    run.hp += extra;
    const lines = ally ? CAMPFIRE_ALLY : CAMPFIRE_ALONE;
    say(run, lines[Math.floor(run.rng.flavor() * lines.length)].replace('%s', ally?.name ?? ''));
    say(run, `${extra ? `The fire feels good: ${extra} more max HP. ` : ''}${run.pet.name}: "${quip(run.pet.species, 'fire')}"`);
}
/** What a campfire has on offer, in the order of the number keys. */
export function campfireOffers(run) {
    const rested = run.campfire?.rested ?? true;
    const ally = run.campfire?.ally;
    const restHeal = Math.floor(run.maxHp * CAMPFIRE_HEAL * (run.mutators.includes('maintenance') ? 0.5 : 1));
    return [
        { label: `${ally ? `Share a snack with ${ally.name}` : 'Rest by the maintenance station'} (+${restHeal} HP)`, open: !rested },
        { label: ally ? `Compare notes with ${ally.name} (map of the next floor)` : 'Study the technician\'s map (next floor)', open: !rested },
        ...WARES.map(ware => {
            const price = priceOf(run, ware);
            const full = (ware === 'shield' ? run.shields : run.belt[ware]) >= MAX_BELT;
            const name = ware === 'shield' ? 'Shield, blocks one hit' : ITEM_NAMES[ware];
            return { label: full ? `${ware === 'shield' ? 'Shield' : name} (you carry ${MAX_BELT} already)` : name, price, open: !full && run.atRisk >= price };
        }),
    ];
}
function campfireAction(run, action) {
    if (action.type === 'skip') {
        toDraft(run);
        return true;
    }
    if (action.type !== 'choose' || !run.campfire)
        return false;
    const offer = campfireOffers(run)[action.index];
    if (!offer?.open)
        return false;
    if (action.index < 2) {
        run.campfire.rested = true;
        if (action.index === 0) {
            const amount = Math.floor(run.maxHp * CAMPFIRE_HEAL * (run.mutators.includes('maintenance') ? 0.5 : 1));
            say(run, `You rest. +${heal(run, amount)} HP.`);
            // Once a run, however many fires you share.
            if (run.campfire.ally)
                run.shared = run.campfire.ally;
        }
        else {
            run.peek = true;
            say(run, 'You know the way through the next sector now.');
        }
        return true;
    }
    const ware = WARES[action.index - 2];
    run.atRisk -= offer.price;
    if (ware === 'shield')
        run.shields++;
    else
        give(run, ware);
    say(run, `Traded ${offer.price} loose shards.`);
    return true;
}
function toDraft(run) {
    run.campfire = undefined;
    run.draft = [];
    offerDraft(run);
    if (run.draft.length === 0)
        nextFloor(run);
    else
        run.phase = 'draft';
}
function nextFloor(run) {
    run.draft = [];
    run.canReroll = false;
    run.incoming = undefined;
    const revealed = Boolean(run.peek);
    run.peek = undefined;
    enterFloor(run, run.floor.number + 1, revealed);
}
function offerDraft(run) {
    const pool = MODULE_IDS.filter(m => !run.modules.includes(m));
    const before = [...run.draft].sort().join();
    const deal = () => {
        const left = [...pool];
        const out = [];
        while (left.length && out.length < 3)
            out.push(left.splice(Math.floor(run.rng.loot() * left.length), 1)[0]);
        return out;
    };
    do
        run.draft = deal();
    while (before && [...run.draft].sort().join() === before);
    // The pool must be bigger than one offer, or a reroll would deal the same cards.
    run.canReroll = !before && (run.pet.stats.tech ?? 0) >= REROLL_TECH && pool.length > 3;
}
function draftAction(run, action) {
    if (action.type === 'reroll') {
        if (!run.canReroll)
            return false;
        offerDraft(run);
        return true;
    }
    if (action.type === 'choose') {
        const id = run.draft[action.index];
        if (!id)
            return false;
        if (run.modules.length >= MAX_MODULES) {
            run.incoming = id;
            run.phase = 'replace';
            return true;
        }
        run.modules.push(id);
        say(run, `${MODULES[id].name} installed.`);
    }
    else if (action.type !== 'skip')
        return false;
    nextFloor(run);
    return true;
}
/** All slots are taken: pick the one to give up, or go back to the offer. */
function replaceAction(run, action) {
    if (action.type === 'skip') {
        run.incoming = undefined;
        run.phase = 'draft';
        return true;
    }
    if (action.type !== 'choose' || !run.incoming || !run.modules[action.index])
        return false;
    const [old] = run.modules.splice(action.index, 1, run.incoming);
    say(run, `${MODULES[run.incoming].name} replaces ${MODULES[old].name}.`);
    nextFloor(run);
    return true;
}
/** The stories met in this run, for the ones that go on over many runs. */
export const arcsMet = (run) => ARC_IDS.filter(id => run.choices[id] !== undefined);
