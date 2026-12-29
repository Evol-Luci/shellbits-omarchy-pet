import { CACHE_SHARDS, ENEMIES, LAST_FLOOR, actOf, bossOf, endlessScale, hasBeacon, isBossFloor } from './balance.js';
/**
 * Floors are six authored 8x6 rooms on a 3x2 grid, never scattered tiles:
 * spawn, approach, junction, main fight and exit in a row, plus one optional
 * room off the path. Each floor is checked before it is played.
 *
 * Room letters: e enemy, K turret, $ cache, t trap, + Med-Patch, i a random tool.
 * Rooms may be mirrored,
 * so rows 2-3 at the sides and columns 3-4 at top and bottom stay open for doors.
 */
export const ROOM_W = 8;
export const ROOM_H = 6;
export const MAP_W = 3 * (ROOM_W + 1) + 1;
export const MAP_H = 2 * (ROOM_H + 1) + 1;
const MAX_TRIES = 16;
const SPAWN_ROOMS = [
    ['........', '.#....#.', '........', '........', '.#....#.', '........'],
    ['#......#', '........', '........', '........', '........', '#......#'],
];
/** Rooms with one enemy and rooms with two, by Act. Overflow Deep uses them all. */
const LIGHT_ROOMS = [
    [
        // Broken Cache
        ['........', '.#....#.', '...$....', '.....e..', '.#....#.', '........'],
        // Static Causeway
        ['........', '.~~..~~.', '.....e..', '..$.....', '.~~..~~.', '........'],
        // Emergency Relay
        ['.....t..', '..%..%..', '.#....#.', '.#.e..#.', '..%..%..', '........'],
        // Dead End Archive
        ['..#..#..', '........', '......e.', '...t....', '.#$...#.', '........'],
    ],
    [
        // Reading Room
        ['.#....#.', '.#.~..#.', '.....e..', '........', '.#..~.#.', '.#$...#.'],
        // Leaking Conduit
        ['~~......', '.~~...t.', '........', '...e....', '.$...~~.', '......~~'],
        // Guarded Shelf
        ['......K.', '..##....', '........', '........', '....##..', '.$....e.'],
        // Static Orchard
        ['........', '.~.~.~..', '.....e..', '........', '..~.~.~.', '...$..t.'],
    ],
    [
        // Mirror Hall
        ['........', '.#.##.#.', '......e.', '........', '.#.##.#.', '...$....'],
        // Folded Corridor
        ['.%....%.', '.%.t..%.', '........', '....e...', '.%....%.', '.%..$.%.'],
        // Unwritten Room
        ['..~..~..', '........', '.e......', '........', '........', '..~$.~..'],
        // Echo Chamber
        ['#......#', '..#..#..', '........', '...e....', '..#..#..', '#..$...#'],
    ],
];
const FIGHT_ROOMS = [
    [
        // Crossfire Hall
        ['........', '.##..##.', '......e.', '.e......', '.##..##.', '....$...'],
        // Corrupt Nursery
        ['..#..#..', '.e....e.', '........', '...$....', '.#....#.', '..t.....'],
        // Mirror Pool
        ['........', '.e.~~...', '........', '........', '...~~.e.', '.$......'],
        // Hidden Partition
        ['#......#', '..%..%..', '.e....e.', '........', '..%$.%..', '#......#'],
    ],
    [
        // Turret Gallery
        ['.K......', '...#....', '......e.', '.e......', '....#...', '..$.....'],
        // Flooded Stacks
        ['..~~.~~.', '.e......', '........', '........', '......e.', '.~~.~~$.'],
        // Quarantine Ward
        ['#..%...#', '..e.....', '........', '........', '.....e..', '#.$.%..#'],
        // Crossed Wires
        ['....~...', '.#.~~.#.', '.e......', '......e.', '.#.~~.#.', '...~..$.'],
    ],
    [
        // Parity Court
        ['........', '.##..##.', '.e....e.', '........', '.##..##.', '...$....'],
        // Void Garden
        ['.~....~.', '...e....', '........', '........', '....e...', '.~.$..~.'],
        // Half a Room
        ['#.#..#.#', '........', '......e.', '.e......', '..t.....', '#.#$.#.#'],
        // Kernel Panic
        ['..%..%..', '.e.~~...', '........', '........', '...~~.e.', '..%$.%..'],
    ],
];
const EXIT_ROOM = ['........', '.#....#.', '...>....', '........', '.#....#.', '........'];
/** The last floor before the boss also has a way out. */
const EXIT_BEACON_ROOM = ['........', '.#....#.', '..>.....', '.....^..', '.#....#.', '........'];
const EVENT_ROOM = ['#......#', '........', '........', '...?....', '........', '#......#'];
const VAULT_ROOM = ['#......#', '..$.....', '........', '........', '..i..$..', '#......#'];
const TERMINAL_ROOM = ['#......#', '........', '...T....', '........', '.....t..', '#......#'];
const PLAIN_ROOM = ['........', '........', '...e....', '....$...', '........', '........'];
/** Preparation room on the left, arena on the right: B is the boss, R a relay for the Sentinel's shield. */
const BOSS_FLOORS = {
    // Cracked walls and static, for a dog that cannot stop.
    hound: [
        [
            '############################',
            '########...................#',
            '#......#...................#',
            '#......#...%.........%.....#',
            '#......#...................#',
            '#......#.......~~~.........#',
            '#...........................',
            '#.S.+...........^.>...B....#',
            '#......#...................#',
            '#......#.......~~~.........#',
            '#......#...................#',
            '#......#...%.........%.....#',
            '########...................#',
            '########...................#',
            '############################',
        ],
        [
            '############################',
            '########...................#',
            '#......#..~.............~..#',
            '#......#.....%.....%.......#',
            '#......#...................#',
            '#......#...................#',
            '#...........................',
            '#.S.+......%....^.>...B....#',
            '#......#...................#',
            '#......#...................#',
            '#......#.....%.....%.......#',
            '#......#..~.............~..#',
            '########...................#',
            '########...................#',
            '############################',
        ],
    ],
    // Relays at the ends of long rows and columns, so its own beam can reach them.
    sentinel: [
        [
            '############################',
            '########........R..........#',
            '#......#...................#',
            '#..i...#...#...........#...#',
            '#......#...................#',
            '#......#.......~...~.......#',
            '#..........................#',
            '#.S.+......^.....B.....>...#',
            '#......#...................#',
            '#......#.......~...~.......#',
            '#......#...................#',
            '#......#...#...........#...#',
            '#......#...................#',
            '########..........R........#',
            '############################',
        ],
        [
            '############################',
            '########...................#',
            '#......#.R.................#',
            '#..i...#.......#...#.......#',
            '#......#...................#',
            '#......#....~.........~....#',
            '#..........................#',
            '#.S.+......^.....B.....>...#',
            '#......#...................#',
            '#......#....~.........~....#',
            '#......#...................#',
            '#......#.......#...#.......#',
            '#......#.................R.#',
            '########...................#',
            '############################',
        ],
    ],
    // Plenty of open floor: every attack here is a question of where to stand.
    unallocated: [
        [
            '############################',
            '########...................#',
            '#......#...................#',
            '#..i...#.....#.......#.....#',
            '#......#...................#',
            '#......#.........~.........#',
            '#..........................#',
            '#.S.+..........^.>...B.....#',
            '#......#...................#',
            '#......#.........~.........#',
            '#......#...................#',
            '#......#.....#.......#.....#',
            '#......#...................#',
            '########...................#',
            '############################',
        ],
        [
            '############################',
            '########...................#',
            '#......#...................#',
            '#..i...#..~.............~..#',
            '#......#.......#...#.......#',
            '#......#...................#',
            '#..........................#',
            '#.S.+..........^.>...B.....#',
            '#......#...................#',
            '#......#...................#',
            '#......#.......#...#.......#',
            '#......#..~.............~..#',
            '#......#...................#',
            '########...................#',
            '############################',
        ],
    ],
};
export const key = (x, y) => `${x},${y}`;
export function tileAt(floor, x, y) {
    return floor.tiles[y]?.[x] ?? '#';
}
export function isSolid(tile) {
    return tile === '#' || tile === '%' || tile === 'T' || tile === '?' || tile === 'R';
}
const DIRS = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
/** Steps from `from` to every tile `open` lets through. */
export function distances(floor, from, open) {
    const dist = new Map([[key(from.x, from.y), 0]]);
    const queue = [from];
    for (let i = 0; i < queue.length; i++) {
        const p = queue[i];
        const d = dist.get(key(p.x, p.y));
        for (const dir of DIRS) {
            const x = p.x + dir.x;
            const y = p.y + dir.y;
            const k = key(x, y);
            if (x < 0 || y < 0 || x >= floor.width || y >= floor.height || dist.has(k) || !open(x, y))
                continue;
            dist.set(k, d + 1);
            queue.push({ x, y });
        }
    }
    return dist;
}
const roll = (rng, [lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export function makeEnemy(kind, at, id, rng, scale = 1) {
    const def = ENEMIES[kind];
    const hp = Math.round(roll(rng, def.hp) * scale);
    return {
        id, kind, x: at.x, y: at.y, hp, maxHp: hp, atk: def.atk,
        awake: false, hidden: kind === 'mimic', exposed: 0, shielded: false, rattled: 0, heckled: false,
        reload: 0, steady: 0, beat: 0, called: false, intent: { kind: 'rest' },
    };
}
/** Five neighbouring rooms in a row, and the sixth, which hangs off one of the middle three. */
function pickPath(rng) {
    const next = (r) => [0, 1, 2, 3, 4, 5].filter(o => {
        const dx = Math.abs((o % 3) - (r % 3));
        const dy = Math.abs(Math.floor(o / 3) - Math.floor(r / 3));
        return dx + dy === 1;
    });
    const options = [];
    const walk = (path) => {
        if (path.length === 5) {
            const detour = [0, 1, 2, 3, 4, 5].find(r => !path.includes(r));
            for (const from of path.slice(1, 4))
                if (next(from).includes(detour))
                    options.push({ path, detour, from });
            return;
        }
        for (const n of next(path[path.length - 1]))
            if (!path.includes(n))
                walk([...path, n]);
    };
    for (let start = 0; start < 6; start++)
        walk([start]);
    return pick(rng, options);
}
function mirrored(room, rng) {
    let out = room;
    if (rng() < 0.5)
        out = [...out].reverse();
    if (rng() < 0.5)
        out = out.map(row => [...row].reverse().join(''));
    return out;
}
const emptyFloor = (number) => ({
    number, width: MAP_W, height: MAP_H,
    tiles: Array.from({ length: MAP_H }, () => Array.from({ length: MAP_W }, () => '#')),
    seen: new Set(), spawn: { x: 1, y: 1 }, caches: [], items: [], traps: [], enemies: [], cracks: {},
});
/** Who lives in each Act, with how often they turn up. */
const LOCALS = [
    [['glitchbug', 6], ['packet', 4]],
    [['worm', 4], ['cursor', 3], ['leech', 3]],
    [['stalker', 4], ['wraith', 4], ['cursor', 2]],
    [['worm', 2], ['cursor', 2], ['leech', 2], ['stalker', 3], ['wraith', 3], ['elite', 1]],
];
function local(rng, act) {
    const table = LOCALS[Math.min(LOCALS.length, act) - 1];
    let at = rng() * table.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [kind, weight] of table)
        if ((at -= weight) < 0)
            return kind;
    return table[0][0];
}
const randomItem = (rng) => {
    const at = rng();
    return at < 0.5 ? 'patch' : at < 0.75 ? 'emp' : 'blink';
};
function buildFloor(number, rng, plan, plain) {
    const floor = emptyFloor(number);
    const { path, detour, from } = pickPath(rng.topology);
    const spots = {};
    const caches = [];
    const turrets = [];
    const act = actOf(number);
    const scale = endlessScale(number);
    const rooms = (list) => (act > list.length ? list.flat() : list[act - 1]);
    const stamp = (slot, source) => {
        const room = mirrored(source, rng.topology);
        const ox = 1 + (slot % 3) * (ROOM_W + 1);
        const oy = 1 + Math.floor(slot / 3) * (ROOM_H + 1);
        spots[slot] = [];
        room.forEach((row, y) => [...row].forEach((ch, x) => {
            const at = { x: ox + x, y: oy + y };
            if (ch === 'e')
                spots[slot].push(at);
            else if (ch === '$')
                caches.push(at);
            else if (ch === 'K')
                turrets.push(at);
            else if (ch === 't')
                floor.traps.push({ ...at, known: false });
            else if (ch === 'i')
                floor.items.push({ ...at, kind: randomItem(rng.loot) });
            floor.tiles[at.y][at.x] = 'e$tiK'.includes(ch) ? '.' : ch;
        }));
        return { ox, oy };
    };
    const door = (a, b, tile) => {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        const ox = 1 + (lo % 3) * (ROOM_W + 1);
        const oy = 1 + Math.floor(lo / 3) * (ROOM_H + 1);
        if (hi - lo === 3)
            for (const x of [3, 4])
                floor.tiles[oy + ROOM_H][ox + x] = tile;
        else
            for (const y of [2, 3])
                floor.tiles[oy + y][ox + ROOM_W] = tile;
    };
    const start = stamp(path[0], plain ? SPAWN_ROOMS[1] : pick(rng.topology, SPAWN_ROOMS));
    floor.spawn = { x: start.ox + 3, y: start.oy + 2 };
    stamp(path[1], plain ? PLAIN_ROOM : pick(rng.topology, rooms(LIGHT_ROOMS)));
    stamp(path[2], plain ? PLAIN_ROOM : pick(rng.topology, rooms(LIGHT_ROOMS)));
    stamp(path[3], plain ? PLAIN_ROOM : pick(rng.topology, rooms(FIGHT_ROOMS)));
    stamp(path[4], hasBeacon(number) ? EXIT_BEACON_ROOM : EXIT_ROOM);
    stamp(detour, plan.detour === 'event' ? EVENT_ROOM : plan.detour === 'vault' ? VAULT_ROOM : TERMINAL_ROOM);
    for (let i = 0; i < 4; i++)
        door(path[i], path[i + 1], '.');
    door(from, detour, plan.detour === 'vault' ? '%' : '.');
    if (plan.detour === 'event')
        floor.eventId = plan.eventId;
    let id = 1;
    const add = (kind, at) => floor.enemies.push(makeEnemy(kind, at, id++, rng.enemies, scale));
    for (const slot of [path[1], path[2]]) {
        // The first floor keeps its second room quiet more often.
        for (const at of spots[slot])
            if (number > 1 || slot === path[1] || rng.enemies() < 0.5)
                add(local(rng.enemies, act), at);
    }
    // From the second floor on, something tougher leads the main fight; an Echo does so right before the last boss.
    const leader = hasBeacon(number) && (act >= 3 || plan.mutators.includes('mirror')) ? 'echo' : number > 1 && act <= 2 ? 'elite' : null;
    spots[path[3]].forEach((at, i) => add(i === 0 && leader ? leader : local(rng.enemies, act), at));
    for (const at of turrets)
        add('turret', at);
    // The deeper Acts are busier: never more than you can read, but no longer one at a time.
    const crowd = act === 1 ? [] : act === 2 ? [path[2], path[3]] : [path[1], path[2], path[3]];
    for (const slot of crowd) {
        const ox = 1 + (slot % 3) * (ROOM_W + 1);
        const oy = 1 + Math.floor(slot / 3) * (ROOM_H + 1);
        const spots = [];
        for (let y = oy; y < oy + ROOM_H; y++)
            for (let x = ox; x < ox + ROOM_W; x++) {
                const used = [...floor.enemies, ...floor.traps, ...floor.items, ...caches].some(p => p.x === x && p.y === y);
                if (tileAt(floor, x, y) === '.' && !used)
                    spots.push({ x, y });
            }
        add(local(rng.enemies, act), pick(rng.enemies, spots));
    }
    // Past the first Act, one cache spot holds a tool instead.
    if (act > 1 && caches.length > 1)
        floor.items.push({ ...caches.splice(Math.floor(rng.loot() * caches.length), 1)[0], kind: randomItem(rng.loot) });
    // One cache may be something else.
    const fake = rng.loot() < 0.5 ? Math.floor(rng.loot() * caches.length) : -1;
    caches.forEach((at, i) => {
        if (i === fake)
            add('mimic', at);
        else
            floor.caches.push({ ...at, shards: roll(rng.loot, CACHE_SHARDS) });
    });
    return floor;
}
function buildBossFloor(number, rng) {
    const floor = emptyFloor(number);
    floor.boss = bossOf(number);
    let rows = pick(rng.topology, BOSS_FLOORS[floor.boss]);
    if (rng.topology() < 0.5)
        rows = [...rows].reverse();
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === 'S')
            floor.spawn = { x, y };
        if (ch === '+')
            floor.items.push({ x, y, kind: 'patch' });
        if (ch === 'i')
            floor.items.push({ x, y, kind: rng.loot() < 0.5 ? 'emp' : 'blink' });
        if (ch === 'B')
            floor.enemies.push(makeEnemy(floor.boss, { x, y }, 1, rng.enemies, endlessScale(number)));
        const edge = x === MAP_W - 1 || y === 0 || y === MAP_H - 1;
        // Beating the last boss leads home first; the way further down opens there.
        const plain = 'S+iB'.includes(ch) || (ch === '>' && number === LAST_FLOOR);
        floor.tiles[y][x] = edge ? '#' : plain ? '.' : ch;
    }));
    return floor;
}
/** Today's rules, applied to a finished floor without making it unsafe. */
function mutate(floor, rng, mutators) {
    if (mutators.includes('readonly'))
        floor.items = floor.items.filter(i => i.kind !== 'patch');
    if (!mutators.includes('static'))
        return floor;
    const taken = new Set([floor.spawn, ...floor.items, ...floor.caches, ...floor.traps, ...floor.enemies].map(p => key(p.x, p.y)));
    for (let i = 0; i < 14; i++) {
        const x = 1 + Math.floor(rng.topology() * (floor.width - 2));
        const y = 1 + Math.floor(rng.topology() * (floor.height - 2));
        if (tileAt(floor, x, y) !== '.' || taken.has(key(x, y)))
            continue;
        floor.tiles[y][x] = '~';
        if (floorProblem(floor))
            floor.tiles[y][x] = '.';
    }
    return floor;
}
/** What is wrong with a floor, or null when it is safe to play. */
export function floorProblem(floor) {
    const trap = new Set(floor.traps.map(t => key(t.x, t.y)));
    const { spawn } = floor;
    if (isSolid(tileAt(floor, spawn.x, spawn.y)) || tileAt(floor, spawn.x, spawn.y) === '~' || trap.has(key(spawn.x, spawn.y)))
        return 'unsafe spawn';
    // The way to the exit never needs a broken wall, static or a hidden trap.
    const safe = distances(floor, spawn, (x, y) => !isSolid(tileAt(floor, x, y)) && tileAt(floor, x, y) !== '~' && !trap.has(key(x, y)));
    const any = distances(floor, spawn, (x, y) => tileAt(floor, x, y) !== '#');
    let exits = 0;
    for (let y = 0; y < floor.height; y++) {
        for (let x = 0; x < floor.width; x++) {
            const tile = tileAt(floor, x, y);
            if (tile !== '#' && !any.has(key(x, y)) && tile !== '%')
                return `cut off at ${x},${y}`;
            if (tile === '>' || tile === '^') {
                exits++;
                if (!safe.has(key(x, y)))
                    return 'exit not safely reachable';
            }
        }
    }
    if (exits === 0)
        return 'no exit';
    const taken = new Set();
    for (const e of floor.enemies) {
        if (isSolid(tileAt(floor, e.x, e.y)) || taken.has(key(e.x, e.y)))
            return 'enemy in a wall';
        taken.add(key(e.x, e.y));
        if (Math.abs(e.x - spawn.x) + Math.abs(e.y - spawn.y) < 5)
            return 'enemy too close to spawn';
    }
    return null;
}
/** Floor `number` of a run, with the story event it should hold, if any. */
export function generateFloor(number, rng, eventId, mutators = []) {
    if (isBossFloor(number))
        return mutate(buildBossFloor(number, rng), rng, mutators);
    const plan = eventId
        ? { detour: 'event', eventId, mutators }
        : { detour: rng.events() < 0.5 ? 'vault' : 'terminal', mutators };
    for (let i = 0; i < MAX_TRIES; i++) {
        const floor = buildFloor(number, rng, plan, false);
        if (!floorProblem(floor))
            return mutate(floor, rng, mutators);
    }
    for (;;) {
        const floor = buildFloor(number, rng, plan, true);
        if (!floorProblem(floor))
            return { ...mutate(floor, rng, mutators), fallback: true };
    }
}
