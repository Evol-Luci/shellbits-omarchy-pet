export const ANOMALY_EVENTS = [
    // ── COMMON ────────────────────────────────────────────────────────────────
    {
        id: 'stray_signal',
        rarity: 'common',
        color: 'yellow',
        message: (n) => `${n} detected an unknown signal frequency.`,
        dismissLine: (n) => `Something came through the noise... ${n} isn't sure what.`,
        effects: [{ type: 'points', value: 15 }],
    },
    {
        id: 'warmth_pulse',
        rarity: 'common',
        color: 'yellow',
        message: (n) => `Anomaly: ${n}'s shell is emitting faint warmth.`,
        dismissLine: (n) => `${n} got a little peckish from that.`,
        effects: [{ type: 'hunger', value: 4 }],
    },
    {
        id: 'hum_unknown',
        rarity: 'common',
        color: 'yellow',
        message: (n) => `${n} is humming in an unfamiliar key.`,
        dismissLine: (n) => `${n} says: "That felt nice."`,
        effects: [{ type: 'happiness', value: 5 }],
    },
    {
        id: 'phase_walk',
        rarity: 'common',
        color: 'yellow',
        message: (n) => `${n} just phased through a wall. Temporarily.`,
        dismissLine: (n) => `${n} says: "Whoa. That was weird."`,
        effects: [{ type: 'happiness', value: 3 }],
    },
    {
        id: 'static_nap',
        rarity: 'common',
        color: 'yellow',
        message: (n) => `${n} fell asleep in a patch of static.`,
        dismissLine: (n) => `${n} had the strangest dream...`,
        effects: [
            { type: 'happiness', value: 6 },
            { type: 'hunger', value: 3 },
        ],
    },
    {
        id: 'pixel_refract',
        rarity: 'common',
        color: 'yellow',
        message: (n) => `${n} observed a micro-pixel refraction event.`,
        dismissLine: (n) => `${n} says: "Pretty colours."`,
        effects: [{ type: 'points', value: 10 }],
    },
    {
        id: 'system_hiccup',
        rarity: 'common',
        color: 'yellow',
        message: (n) => `${n}'s processing core burped a data packet.`,
        dismissLine: (n) => `${n} says: "Excuse me."`,
        effects: [{ type: 'hunger', value: 5 }],
    },
    {
        id: 'soft_glow',
        rarity: 'common',
        color: 'yellow',
        message: (n) => `${n} absorbed a soft ambient glow.`,
        dismissLine: (n) => `${n} says: "Warm."`,
        effects: [{ type: 'happiness', value: 8 }],
    },
    // ── UNCOMMON ──────────────────────────────────────────────────────────────
    {
        id: 'data_cache',
        rarity: 'uncommon',
        color: 'cyan',
        message: (n) => `${n} discovered a hidden data cache.`,
        dismissLine: (n) => `${n} says: "There was good stuff in there."`,
        effects: [
            { type: 'points', value: 40 },
            { type: 'bond_xp', value: 20 },
        ],
    },
    {
        id: 'bit_crystal',
        rarity: 'uncommon',
        color: 'cyan',
        message: (n) => `${n} found a rare Bit-Crystal!`,
        dismissLine: (n) => `${n} says: "Shiny!"`,
        effects: [{ type: 'points', value: 75 }],
    },
    {
        id: 'lost_frequency',
        rarity: 'uncommon',
        color: 'cyan',
        message: (n) => `${n} tuned into a lost signal broadcast.`,
        dismissLine: (n) => `${n} says: "I'll never forget that signal."`,
        effects: [{ type: 'memory', value: 'Once heard a ghost broadcast from deep space.' }],
    },
    {
        id: 'personality_glitch',
        rarity: 'uncommon',
        color: 'cyan',
        message: (n) => `Warning: ${n} is rewriting its own personality matrix.`,
        dismissLine: (n) => `${n} says: "I feel... slightly different."`,
        effects: [
            { type: 'bond_xp', value: 30 },
            { type: 'memory', value: 'Felt a strange shift in my identity. Interesting.' },
        ],
    },
    {
        id: 'snack_stash',
        rarity: 'uncommon',
        color: 'cyan',
        message: (n) => `${n} snuck into an undocumented snack cache.`,
        dismissLine: (n) => `${n} says: "Don't tell anyone."`,
        effects: [
            { type: 'hunger', value: -15 },
            { type: 'happiness', value: 5 },
        ],
    },
    {
        id: 'star_decode',
        rarity: 'uncommon',
        color: 'cyan',
        message: (n) => `${n} decoded a constellation pattern.`,
        dismissLine: (n) => `${n} says: "I can read the stars now."`,
        effects: [
            { type: 'stamp', value: 'Stargazer' },
            { type: 'points', value: 25 },
        ],
    },
    {
        id: 'energy_surge',
        rarity: 'uncommon',
        color: 'cyan',
        message: (n) => `${n} absorbed a stray energy surge.`,
        dismissLine: (n) => `${n} says: "I feel alive!"`,
        effects: [
            { type: 'happiness', value: 12 },
            { type: 'health', value: 5 },
        ],
    },
    {
        id: 'shadow_spook',
        rarity: 'uncommon',
        color: 'cyan',
        message: (n) => `${n} got spooked by its own shadow.`,
        dismissLine: (n) => `${n} says: "It was just me. Probably."`,
        effects: [
            { type: 'happiness', value: -6 },
            { type: 'points', value: 10 },
        ],
    },
    // ── RARE ──────────────────────────────────────────────────────────────────
    {
        id: 'simulation_glitch',
        rarity: 'rare',
        color: 'magenta',
        message: (n) => `${n} found a glitch in the simulation.`,
        dismissLine: (n) => `${n} says: "I saw behind the curtain."`,
        effects: [
            { type: 'stamp', value: 'Glitch-Walker' },
            { type: 'points', value: 100 },
            { type: 'hat_unlock', value: 'random', chance: 0.4 },
        ],
    },
    {
        id: 'cosmic_tune',
        rarity: 'rare',
        color: 'magenta',
        message: (n) => `${n} synthesized a melody no one has ever heard.`,
        dismissLine: (n) => `${n} says: "It only exists in memory now."`,
        effects: [
            { type: 'stamp', value: 'Composer' },
            { type: 'memory', value: 'Composed an original melody from cosmic noise. It was beautiful.' },
            { type: 'points', value: 60 },
        ],
    },
    {
        id: 'ancient_glyph',
        rarity: 'rare',
        color: 'magenta',
        message: (n) => `${n} decoded an ancient Gachon glyph.`,
        dismissLine: (n) => `${n} says: "It said: 'You are not alone.'"`,
        effects: [
            { type: 'stamp', value: 'Archivist' },
            { type: 'points', value: 80 },
            { type: 'memory', value: "Deciphered a glyph that predates the system. It felt ancient." },
        ],
    },
    {
        id: 'dimension_walk',
        rarity: 'rare',
        color: 'magenta',
        message: (n) => `${n} briefly phase-walked to Dimension 4.7.`,
        dismissLine: (n) => `${n} says: "The sky was a different colour there."`,
        effects: [
            { type: 'stamp', value: 'Dimension-Walker' },
            { type: 'points', value: 100 },
            { type: 'happiness', value: 10 },
        ],
    },
    {
        id: 'crystal_resonance',
        rarity: 'rare',
        color: 'magenta',
        message: (n) => `${n}'s Bit-Crystal resonated with a passing signal.`,
        dismissLine: (n) => `${n} says: "Everything vibrated at once."`,
        effects: [
            { type: 'points', value: 150 },
            { type: 'bond_xp', value: 50 },
        ],
    },
    {
        id: 'origin_fragment',
        rarity: 'rare',
        color: 'magenta',
        message: (n) => `${n} recovered a fragment of its origin code.`,
        dismissLine: (n) => `${n} says: "I remember something I never knew."`,
        effects: [
            { type: 'stamp', value: 'Self-Aware' },
            { type: 'memory', value: 'Found a fragment of my earliest code. It felt familiar.' },
            { type: 'points', value: 80 },
        ],
    },
    {
        id: 'pixel_sunrise',
        rarity: 'rare',
        color: 'magenta',
        message: (n) => `${n} witnessed a pixel sunrise that lasts 0.003 seconds.`,
        dismissLine: (n) => `${n} says: "It was beautiful."`,
        effects: [
            { type: 'stamp', value: 'Dawn-Watcher' },
            { type: 'happiness', value: 15 },
        ],
    },
];
const RARITY_WEIGHTS = { common: 60, uncommon: 30, rare: 10 };
/**
 * Chance an anomaly fires on each 2-minute idle roll. Was 0.15; cut to a third
 * because the always-running plugin rolled far more often than the old app.
 */
export const ANOMALY_ROLL_CHANCE = 0.05;
export function pickAnomaly() {
    const pool = ANOMALY_EVENTS.flatMap(e => Array(RARITY_WEIGHTS[e.rarity] || 10).fill(e));
    return pool[Math.floor(Math.random() * pool.length)];
}
