import { CROSSFIRE, CURSOR_RANGE, DASH_RANGE, ENEMIES, SHOT_RANGE, STATIC_BITE, STATIC_DAMAGE, WAKE_RANGE, isBoss, perkOf, } from './balance.js';
import { DIRS, canSee, enemyAt, lane, reach, same, steps } from './board.js';
import { openBattle } from './battle.js';
import { expose, hurt, say, summon, wound } from './effects.js';
import { distances, isSolid, key, tileAt } from './generation.js';
/**
 * The floor's half of a turn: every enemy does what it warned about, then
 * commits to its next move. Attacks hit the tiles they named, never the player.
 */
const REST = { kind: 'rest' };
/** The Sentinel keeps its shield up for this many turns between volleys. */
const SENTINEL_GUARD = 2;
const BORROWED_TURNS = 60;
const ECHO_STYLES = {
    bravery: 'charge', intelligence: 'mark', tech: 'mark', optimism: 'mend', clumsiness: 'erratic', snark: 'mock',
};
export function echoStyle(pet) {
    const [top] = Object.entries(pet.stats).sort((a, b) => b[1] - a[1]);
    return ECHO_STYLES[top[0]];
}
export function floorTurn(run) {
    const lost = run.mutators.includes('packetloss') && (run.turn + 1) % 6 === 0;
    if (lost && run.floor.enemies.some(e => e.awake))
        say(run, 'Packet loss. Every enemy freezes mid-step.');
    const order = lost ? [] : [...run.floor.enemies].sort((a, b) => Number(isBoss(b.kind)) - Number(isBoss(a.kind)) || a.y - b.y || a.x - b.x);
    for (const e of order) {
        if (!run.floor.enemies.includes(e))
            continue;
        resolve(run, e);
        // The run may be over, or the last boss may just have fallen.
        if (run.phase !== 'explore') {
            run.phased = false;
            return;
        }
    }
    if (tileAt(run.floor, run.player.x, run.player.y) === '~' && !run.modules.includes('cloak')) {
        const full = run.mutators.includes('static') ? STATIC_DAMAGE + 1 : STATIC_DAMAGE;
        const damage = perkOf(run.pet) === 'anomaly' ? Math.max(1, Math.floor(full / 2)) : full;
        if (!run.phased)
            say(run, `Static crackles. -${damage} HP.`);
        hurt(run, damage);
    }
    run.turn++;
    run.floorTurns++;
    if (run.mutators.includes('borrowed') && run.floorTurns > BORROWED_TURNS && run.floorTurns % 8 === 0 && run.phase === 'explore') {
        say(run, 'Borrowed time runs out. -1 HP.');
        hurt(run, 1);
    }
    run.phased = false;
    if (run.phase !== 'explore')
        return;
    if (run.scanCooldown > 0)
        run.scanCooldown--;
    if (run.weakened > 0)
        run.weakened--;
    for (const e of run.floor.enemies) {
        if (e.rattled > 0)
            e.rattled--;
        if (e.steady > 0)
            e.steady--;
    }
    commitIntents(run);
}
// ─── doing what was announced ─────────────────────────────────────────────────
function resolve(run, e) {
    if (!e.awake)
        return;
    if (e.exposed > 0) {
        e.exposed--;
        if (e.exposed === 0)
            e.beat = 0;
        return;
    }
    switch (e.intent.kind) {
        case 'rest':
            if (e.reload > 0)
                e.reload--;
            e.beat++;
            return;
        case 'move':
            e.beat++;
            move(run, e);
            return;
        case 'phase':
            phase(run, e, e.intent.to);
            return;
        case 'strike':
            strike(run, e, e.intent.tiles);
            return;
        case 'dash':
            dash(run, e, e.intent.tiles);
            return;
    }
}
function move(run, e) {
    if (e.kind === 'echo') {
        const style = echoStyle(run.pet);
        if (style === 'mend')
            e.hp = Math.min(e.maxHp, e.hp + 1);
        if (style === 'erratic' && run.rng.enemies() < 0.35) {
            const open = DIRS.map(d => ({ x: e.x + d.x, y: e.y + d.y })).filter(p => free(run, e, p) && !same(p, run.player));
            const to = open[Math.floor(run.rng.enemies() * open.length)];
            if (to)
                Object.assign(e, to);
            return;
        }
    }
    approach(run, e);
    // A Worm-Drone covers two tiles a turn and does not look where it is going.
    if (e.kind === 'worm') {
        if (staticBites(run, e))
            return;
        if (steps(e, run.player) > 1) {
            approach(run, e);
            staticBites(run, e);
        }
    }
}
/** Static on the tile under a careless process. Returns whether that finished it. */
function staticBites(run, e) {
    if (tileAt(run.floor, e.x, e.y) !== '~')
        return false;
    say(run, `Static bites ${ENEMIES[e.kind].name} for ${STATIC_BITE}.`);
    wound(run, e, STATIC_BITE, 'static');
    return e.hp <= 0;
}
function phase(run, e, to) {
    e.beat++;
    if (!free(run, e, to) || same(to, run.player))
        return;
    e.x = to.x;
    e.y = to.y;
    if (e.kind === 'stalker') {
        say(run, 'A Phase Stalker steps out of the air.');
        // It has to walk for a while before it can do that again, or it could never be caught.
        e.steady = 5;
    }
}
function strike(run, e, tiles) {
    const { name } = ENEMIES[e.kind];
    e.beat++;
    if (e.kind === 'packet' || e.kind === 'cursor' || e.kind === 'turret')
        e.reload = 2;
    if (e.kind === 'stalker')
        e.reload = 1;
    const relay = tiles.find(t => tileAt(run.floor, t.x, t.y) === 'R');
    if (relay && e.kind === 'sentinel') {
        run.floor.tiles[relay.y][relay.x] = '.';
        say(run, 'The beam fries its own relay! The shield is gone for a while.');
        expose(run, e, 5);
    }
    if (e.kind === 'turret') {
        for (const t of tiles) {
            const other = enemyAt(run, t);
            if (!other || other === e)
                continue;
            say(run, `The Turret hits ${ENEMIES[other.kind].name} for ${CROSSFIRE}.`);
            other.hidden = false;
            wound(run, other, CROSSFIRE);
            if (run.phase !== 'explore')
                return;
        }
    }
    if (tiles.some(t => same(t, run.player))) {
        openBattle(run, e, 'ambush');
        return;
    }
    if (e.kind === 'sentinel') {
        if (e.exposed === 0)
            expose(run, e, 3);
        say(run, 'The beam misses. SENTINEL_0xF has to cool down.');
    }
    else if (e.kind === 'unallocated') {
        expose(run, e, 2);
        say(run, 'It misses you and loses its shape for a moment.');
    }
    else if (e.reload === 0 || e.kind === 'stalker') {
        // Missing leaves it open: the reward for reading the warning.
        expose(run, e, 2);
        say(run, `${name} misses and stumbles.`);
    }
}
function dash(run, e, tiles) {
    const { name } = ENEMIES[e.kind];
    e.beat++;
    e.reload = 1;
    const from = { x: e.x, y: e.y };
    for (const t of tiles) {
        if (same(t, run.player)) {
            openBattle(run, e, 'ambush');
            return;
        }
        if (tileAt(run.floor, t.x, t.y) === '%') {
            run.floor.tiles[t.y][t.x] = '.';
            expose(run, e, 3);
            e.reload = 0;
            say(run, `${name} crashes through the cracked wall. It is stunned!`);
            return;
        }
        if (enemyAt(run, t))
            return;
        e.x = t.x;
        e.y = t.y;
        if (staticBites(run, e))
            return;
    }
    if (same(e, from))
        return;
    say(run, `${name} charges past and skids.`);
    // Time to step in and land one good hit.
    expose(run, e, 2);
    e.reload = 0;
}
const free = (run, e, at) => !isSolid(tileAt(run.floor, at.x, at.y)) && !run.floor.enemies.some(o => o !== e && same(o, at));
/** One step closer. A Stray Packet would rather line up a shot than touch you. */
function approach(run, e) {
    const careless = e.kind === 'worm';
    const open = (x, y) => free(run, e, { x, y }) && (careless || tileAt(run.floor, x, y) !== '~');
    const dist = distances(run.floor, run.player, open);
    const options = DIRS.map(d => ({ x: e.x + d.x, y: e.y + d.y }))
        .filter(p => open(p.x, p.y) && !same(p, run.player) && dist.has(key(p.x, p.y)));
    if (e.kind === 'packet') {
        const shot = options.filter(p => steps(p, run.player) > 1 && lane(run, p) !== null);
        if (shot.length) {
            Object.assign(e, { x: shot[0].x, y: shot[0].y });
            return;
        }
    }
    options.sort((a, b) => dist.get(key(a.x, a.y)) - dist.get(key(b.x, b.y)));
    const best = options[0];
    if (best && dist.get(key(best.x, best.y)) < (dist.get(key(e.x, e.y)) ?? Infinity)) {
        e.x = best.x;
        e.y = best.y;
    }
}
// ─── deciding what comes next ─────────────────────────────────────────────────
const WAKING = {
    hound: 'DEFRAG_HOUND lifts its head. Its eyes are progress bars.',
    sentinel: 'SENTINEL_0xF raises its shield. "STATE YOUR VERSION."',
    unallocated: 'The dark turns around. THE_UNALLOCATED has your outline.',
};
export function commitIntents(run) {
    for (const e of [...run.floor.enemies]) {
        if (!e.awake && !e.hidden && e.kind !== 'mimic') {
            e.awake = isBoss(e.kind) ? run.player.x >= 8 : reach(e, run.player) <= WAKE_RANGE && canSee(run, e, run.player);
            if (e.awake && WAKING[e.kind])
                say(run, WAKING[e.kind]);
            if (e.awake && e.kind === 'unallocated' && summon(run, e, 'echo')) {
                e.shielded = true;
                say(run, `It borrows ${run.pet.name}'s shape. Beat the Echo to reach it.`);
            }
        }
        if (e.awake && e.exposed === 0) {
            if (e.kind === 'wraith')
                e.shielded = run.turn % 2 === 0;
            if (e.kind === 'sentinel')
                e.shielded = true;
        }
        e.intent = plan(run, e);
    }
}
function plan(run, e) {
    if (!e.awake || e.exposed > 0 || e.reload > 0)
        return REST;
    const near = steps(e, run.player);
    switch (e.kind) {
        case 'packet':
        case 'turret': {
            const dir = lane(run, e);
            if (!dir || near > SHOT_RANGE)
                return e.kind === 'turret' ? REST : { kind: 'move' };
            return { kind: 'strike', tiles: ray(run, e, dir, SHOT_RANGE) };
        }
        case 'cursor':
            return mark(run, e, CURSOR_RANGE);
        case 'hound':
            return charge(run, e, e.called ? DASH_RANGE + 2 : DASH_RANGE);
        case 'worm':
            if (near !== 1)
                return { kind: 'move' };
            // It lunges through you, so straight back is no escape.
            return { kind: 'strike', tiles: ray(run, e, { x: run.player.x - e.x, y: run.player.y - e.y }, 2) };
        case 'stalker':
            if (near === 1)
                return { kind: 'strike', tiles: [{ ...run.player }] };
            return e.steady === 0 && near <= 8 && canSee(run, e, run.player) ? stalk(run, e) : { kind: 'move' };
        case 'echo': {
            const style = echoStyle(run.pet);
            if (style === 'charge')
                return charge(run, e, 3);
            if (style === 'mark')
                return mark(run, e, 4);
            break;
        }
        case 'sentinel':
            if (e.beat < (e.called ? SENTINEL_GUARD - 1 : SENTINEL_GUARD))
                return REST;
            return { kind: 'strike', tiles: sweep(run, sentinelAxis(run, e), e.called) };
        case 'unallocated':
            return loom(run, e, near);
        default:
    }
    return near === 1 ? { kind: 'strike', tiles: [{ ...run.player }] } : { kind: 'move' };
}
/** Charges down a lane, overshooting by one tile: near enough to punish, unless a cracked wall is in its way. */
function charge(run, e, range) {
    const near = steps(e, run.player);
    const dir = lane(run, e);
    if (!dir || near > range)
        return { kind: 'move' };
    const tiles = ray(run, e, dir, range, true);
    const wall = tiles.some(t => tileAt(run.floor, t.x, t.y) === '%');
    return { kind: 'dash', dir, tiles: wall ? tiles : tiles.slice(0, near + 1) };
}
/** Marks the tile you are on, from anywhere it can see you. */
function mark(run, e, range) {
    return reach(e, run.player) <= range && canSee(run, e, run.player)
        ? { kind: 'strike', tiles: [{ ...run.player }] }
        : { kind: 'move' };
}
/** Names a tile next to you, the far side first. */
function stalk(run, e) {
    const { player } = run;
    const spots = DIRS.map(d => ({ x: player.x + d.x, y: player.y + d.y }))
        .filter(p => free(run, e, p) && tileAt(run.floor, p.x, p.y) !== '~')
        .sort((a, b) => steps(b, e) - steps(a, e));
    return spots[0] ? { kind: 'phase', to: spots[0] } : { kind: 'move' };
}
function ray(run, from, dir, range, breaks = false) {
    const out = [];
    for (let i = 1; i <= range; i++) {
        const at = { x: from.x + dir.x * i, y: from.y + dir.y * i };
        const tile = tileAt(run.floor, at.x, at.y);
        if (isSolid(tile)) {
            if (breaks && tile === '%')
                out.push(at);
            break;
        }
        out.push(at);
    }
    return out;
}
/** The whole open row or column through the player, up to and including a relay. Wide ones take a neighbour too, but always leave a step out. */
function sweep(run, axis, wide) {
    const { player } = run;
    const along = axis === 'row' ? [{ x: -1, y: 0 }, { x: 1, y: 0 }] : [{ x: 0, y: -1 }, { x: 0, y: 1 }];
    const across = axis === 'row' ? [{ x: 0, y: -1 }, { x: 0, y: 1 }] : [{ x: -1, y: 0 }, { x: 1, y: 0 }];
    const line = (from) => [from, ...along.flatMap(dir => {
            const out = [];
            for (let at = { x: from.x + dir.x, y: from.y + dir.y };; at = { x: at.x + dir.x, y: at.y + dir.y }) {
                const tile = tileAt(run.floor, at.x, at.y);
                if (!isSolid(tile)) {
                    out.push(at);
                    continue;
                }
                if (tile === 'R')
                    out.push(at);
                return out;
            }
        })];
    const tiles = line({ ...player });
    if (wide) {
        const sides = across.map(d => ({ x: player.x + d.x, y: player.y + d.y }));
        const open = sides.filter(p => !isSolid(tileAt(run.floor, p.x, p.y)) && !enemyAt(run, p));
        if (open.length === 2)
            tiles.push(...line(open[(player.x + player.y) % 2]));
    }
    return tiles;
}
/** A relay in line with the player is a temptation it cannot resist. Otherwise it alternates. */
function sentinelAxis(run, e) {
    for (const axis of ['row', 'column']) {
        if (sweep(run, axis, false).some(t => tileAt(run.floor, t.x, t.y) === 'R'))
            return axis;
    }
    return (run.turn + e.id) % 2 ? 'row' : 'column';
}
/** THE_UNALLOCATED: comes close, then a row, a column, or everything around you except where you stand. */
function loom(run, e, near) {
    if (e.shielded) {
        // While its Echo fights, it only sweeps now and then.
        return run.turn % 5 === 0 ? { kind: 'strike', tiles: sweep(run, run.turn % 2 ? 'row' : 'column', false) } : { kind: 'move' };
    }
    if (near > 2) {
        const { player } = run;
        const spot = [...distances(run.floor, player, (x, y) => !isSolid(tileAt(run.floor, x, y)))]
            .filter(([, d]) => d === 2)
            .map(([k]) => { const [x, y] = k.split(',').map(Number); return { x: x, y: y }; })
            .find(p => free(run, e, p) && tileAt(run.floor, p.x, p.y) !== '~');
        return spot ? { kind: 'phase', to: spot } : { kind: 'move' };
    }
    const pattern = run.turn % 3;
    if (pattern < 2)
        return { kind: 'strike', tiles: sweep(run, pattern ? 'row' : 'column', e.called) };
    const around = [];
    const wide = e.called ? 2 : 1;
    for (let dy = -wide; dy <= wide; dy++) {
        for (let dx = -wide; dx <= wide; dx++) {
            const at = { x: run.player.x + dx, y: run.player.y + dy };
            if ((dx || dy) && !isSolid(tileAt(run.floor, at.x, at.y)))
                around.push(at);
        }
    }
    return { kind: 'strike', tiles: around };
}
