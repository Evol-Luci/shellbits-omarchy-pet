/** Every number that decides how hard Sector Crawl is and what it scores. */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const FLOORS_PER_ACT = 3;
export const LAST_FLOOR = 9;
export const BASE_HP = 24;
export const WELL_RESTED_HP = 4;
export const START_BELT = { patch: 2, emp: 1, blink: 1 };
export const MAX_BELT = 3;
export const MAX_MODULES = 3;
export const STUMBLES_PER_FLOOR = 2;
export const REROLL_TECH = 80;
/** Health back between floors, and from resting at a campfire. */
export const STAIRS_HEAL = 6;
/** Health back after winning a battle, per enemy that was in it. */
export const VICTORY_HEAL = 4;
export const CAMPFIRE_HEAL = 0.5;
/** Max health gained at each campfire, so later Acts are not a wall. */
export const CAMPFIRE_MAX_HP = 6;
export const actOf = (floor) => Math.ceil(floor / FLOORS_PER_ACT);
export const isBossFloor = (floor) => floor % FLOORS_PER_ACT === 0;
/** The way out waits one floor before each boss, and behind it. */
export const hasBeacon = (floor) => isBossFloor(floor) || isBossFloor(floor + 1);
export const BOSSES = ['hound', 'sentinel', 'unallocated'];
export const bossOf = (floor) => BOSSES[(actOf(floor) - 1) % BOSSES.length];
/** Every hat has a perk. A new hat will not compile until it has one too. */
export const HAT_PERKS = {
    none: 'unhatted',
    wizard: 'mystic', halo: 'mystic', soul: 'mystic', headset: 'mystic',
    mining: 'hardware', harddrive: 'hardware', cowboy: 'hardware',
    deerstalker: 'scout', catears: 'scout', propeller: 'scout',
    chef: 'care', birthday: 'care', beanie: 'care', froggy: 'care',
    pirate: 'wealth', crown: 'wealth', tophat: 'wealth', paperboat: 'wealth',
    spacehelmet: 'anomaly', glitch: 'anomaly', tinyduck: 'anomaly',
    viking: 'vanguard', kabuto: 'vanguard', thorns: 'vanguard',
};
export const PERK_TEXT = {
    mystic: 'Scans reach 1 tile further',
    hardware: 'Breaks cracked walls at once, hacks 10% better',
    scout: 'Spots traps up to 3 tiles away',
    care: 'Med-Patches heal 3 more',
    wealth: '15% more shards',
    anomaly: 'Static hurts half as much',
    vanguard: 'First hit on each enemy does 2 more',
    unhatted: '10% better at dodging',
};
export const perkOf = (pet) => HAT_PERKS[pet.hat ?? 'none'] ?? 'unhatted';
/** What the six stats (1 to 100), the hat and today's rules do. Low stats stay playable, high ones stay capped. */
export function derive(pet, mutators = []) {
    const s = (name) => clamp(Number(pet.stats[name]) || 1, 1, 100);
    const perk = perkOf(pet);
    const has = (m) => mutators.includes(m);
    const vision = Math.max(2, Math.min(6, 3 + Math.floor(s('intelligence') / 33)) - (has('fog') ? 1 : 0));
    return {
        damage: 4 + Math.floor(s('bravery') / 25) + (has('glass') ? 2 : 0),
        critChance: 0.05 + s('bravery') * 0.002,
        vision,
        scanCooldown: clamp(5 - Math.floor(s('intelligence') / 33), 2, 5) + (has('emergency') ? 2 : 0),
        scanRadius: vision + 2 + (perk === 'mystic' ? 1 : 0),
        hackChance: clamp(30 + Math.round(s('tech') * 0.6) + (perk === 'hardware' ? 10 : 0) + (has('terminals') ? 20 : 0), 30, 95) / 100,
        heal: 6 + Math.floor(s('optimism') / 20) + (perk === 'care' ? 3 : 0),
        stumbleChance: clamp(10 + Math.round(s('clumsiness') * 0.45), 10, 55) / 100,
        dodge: Math.min(25, Math.min(15, Math.floor(s('clumsiness') / 7)) + (perk === 'unhatted' ? 10 : 0)) / 100,
        rattle: s('snark') >= 80 ? { atk: 2, turns: 2 } : s('snark') >= 40 ? { atk: 1, turns: 2 } : { atk: 1, turns: 1 },
        discount: Math.min(25, Math.floor(s('snark') / 4)) / 100,
    };
}
export const maxHpFor = (pet) => BASE_HP + (pet.wellRested ? WELL_RESTED_HP : 0);
export const ENEMIES = {
    glitchbug: { name: 'Glitchbug', glyph: 'G', hp: [7, 10], atk: 3, shards: 8 },
    packet: { name: 'Stray Packet', glyph: 'p', hp: [5, 7], atk: 3, shards: 10 },
    mimic: { name: 'Mimic Cache', glyph: 'M', hp: [8, 10], atk: 4, shards: 35 },
    elite: { name: 'Overclocked Glitchbug', glyph: 'O', hp: [12, 15], atk: 4, shards: 25 },
    hound: { name: 'DEFRAG_HOUND', glyph: 'H', hp: [30, 30], atk: 5, shards: 80 },
    worm: { name: 'Worm-Drone', glyph: 'W', hp: [10, 13], atk: 6, shards: 8 },
    cursor: { name: 'Rogue Cursor', glyph: 'C', hp: [8, 10], atk: 6, shards: 9 },
    leech: { name: 'Null Leech', glyph: 'L', hp: [11, 14], atk: 5, shards: 9 },
    turret: { name: 'Turret', glyph: 'K', hp: [12, 12], atk: 6, shards: 10 },
    sentinel: { name: 'SENTINEL_0xF', glyph: 'S', hp: [46, 46], atk: 7, shards: 90 },
    stalker: { name: 'Phase Stalker', glyph: 'P', hp: [13, 16], atk: 8, shards: 8 },
    wraith: { name: 'Parity Wraith', glyph: 'Y', hp: [14, 18], atk: 6, shards: 8 },
    echo: { name: 'Mirror Echo', glyph: '&', hp: [18, 22], atk: 7, shards: 16 },
    unallocated: { name: 'THE_UNALLOCATED', glyph: 'U', hp: [60, 60], atk: 8, shards: 110 },
};
export const isBoss = (kind) => BOSSES.includes(kind);
export const WAKE_RANGE = 6;
export const SHOT_RANGE = 6;
export const CURSOR_RANGE = 5;
export const DASH_RANGE = 4;
export const EMP_RADIUS = 2;
export const EMP_STUN = 2;
export const BLINK_RANGE = 4;
export const STATIC_DAMAGE = 2;
/** What static does to a process that crosses it. */
export const STATIC_BITE = 3;
export const TRAP_DAMAGE = 3;
/** Damage a shot does to another process in its way. */
export const CROSSFIRE = 4;
export const CACHE_SHARDS = [20, 34];
export const EXTRACT_BONUS = 1.25;
/** Shards are worth more the deeper they are, once, when they are found. */
const DEPTH = [1, 1.4, 2, 2.5];
export function shardsFor(run, amount) {
    const depth = DEPTH[Math.min(DEPTH.length, actOf(run.floor.number)) - 1];
    const hat = perkOf(run.pet) === 'wealth' ? 1.15 : 1;
    const day = run.mutators.includes('bountiful') ? 1.3 : run.mutators.includes('fog') ? 1.15 : 1;
    return Math.max(1, Math.floor(amount * depth * hat * day));
}
/** Overflow Deep makes everything tougher, up to floor 0x0F. */
export const endlessScale = (floor) => 1 + 0.1 * Math.max(0, Math.min(15, floor) - LAST_FLOOR);
/** Its hits keep getting harder, so every run down there ends somewhere. */
export const deepDamage = (floor) => Math.max(0, floor - LAST_FLOOR);
export const PRICES = { patch: 40, emp: 35, blink: 35, shield: 45 };
export function priceOf(run, ware) {
    const cut = derive(run.pet).discount + (run.modules.includes('broker') ? 0.25 : 0);
    return Math.max(1, Math.floor(PRICES[ware] * (1 - cut) * (run.mutators.includes('maintenance') ? 0.5 : 1)));
}
/** Shards kept at the end. Getting out keeps everything and a bonus; otherwise only what is safe. */
export function finalHaul(outcome, banked, atRisk) {
    return outcome === 'cleared' || outcome === 'extracted' ? banked + Math.floor(atRisk * EXTRACT_BONUS) : banked;
}
/** The run's score: high score, awards and pay (RUN_RULES.sectorcrawl) all follow it. */
export function expeditionScore(run) {
    const out = run.outcome === 'cleared' || run.outcome === 'extracted';
    return finalHaul(run.outcome, run.banked, run.atRisk) + run.floorsCleared * (out ? 100 : 50) + run.bosses.length * 300;
}
