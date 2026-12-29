export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const RARITY_COLORS = {
    common: 'white',
    uncommon: 'green',
    rare: 'blue',
    epic: 'magenta',
    legendary: 'yellow',
};
/** One more star per step up. */
export const RARITY_STARS = Object.fromEntries(RARITIES.map((rarity, step) => [rarity, '★'.repeat(step + 1)]));
export const RARITY_WEIGHTS = {
    common: 100,
    uncommon: 50,
    rare: 20,
    epic: 10,
    legendary: 2,
};
/** Which species hatch from which egg. The save file stores these names. */
export const BASIC_POOL = [
    'duck', 'goose', 'blob', 'cat', 'turtle', 'snail', 'rabbit', 'mushroom', 'chonk', 'cactus',
];
export const SPECIALTY_POOL = [
    'dragon', 'octopus', 'owl', 'penguin', 'ghost', 'axolotl', 'capybara', 'robot',
];
export const DIAMOND_POOL = [
    // Bio-Data
    'sloth', 'bat', 'fox', 'bee', 'jelly',
    // Legacy Hardware
    'screen', 'disk', 'tube', 'bulb', 'cable',
    // Anomalous
    'void', 'glitchpet', 'slime', 'mimic', 'star',
    // Environmental
    'luna', 'fern', 'toad', 'spider', 'narwhal',
];
export const SPECIES = [...BASIC_POOL, ...SPECIALTY_POOL, 'moth', ...DIAMOND_POOL];
/** Eyes a pet can hatch with. */
export const HATCHABLE_EYES = ['•', '◦', '◇', '▪', '¤', '+'];
/** Eyes of pets hatched before the December 2026 redraw. They keep them; new pets get the ones above. */
export const EARLY_EYES = ['·', '✦', '×', '◉', '@', '°'];
// Age-gated eyes — never rolled from eggs, only earned through aging.
//
// Pool progressions (non-shiny):
//   Basic pool:     ♦ (30d) → ★ (100d) → ∞ (365d)
//   Specialty pool: ◈ (30d) → Ω (100d) → ψ (365d)
//   Moth:           ⊕ (30d) → ψ (100d) → ❋ (365d)
//
// Shiny progression (any non-moth shiny, overrides pool):
//   ✧ (7d) → ✶ (30d) → ⊛ (100d) → ✺ (365d)
//
// Shiny moth follows the moth progression (it is always shiny by nature).
export const AGE_EYES_BASIC = ['♦', '★', '∞'];
export const AGE_EYES_SPECIALTY = ['◈', 'Ω', 'ψ'];
export const AGE_EYES_MOTH = ['⊕', 'ψ', '❋'];
export const AGE_EYES_SHINY = ['✧', '✶', '⊛', '✺'];
export const EYES = [
    ...HATCHABLE_EYES,
    ...EARLY_EYES,
    // Basic pool age eyes
    '♦', '★', '∞',
    // Specialty pool age eyes
    '◈', 'Ω', 'ψ',
    // Moth age eyes
    '⊕', '❋',
    // Shiny age eyes
    '✧', '✶', '⊛', '✺',
];
/**
 * The save names this title as it was called until December 2026. It is also
 * the receipt for its reward, so the stored name must not change.
 */
export const PARROT_TITLE = 'Simon Says Master';
/** The same for the top Pet Bash award, shown as Bash King. */
export const BASH_TITLE = 'Breakout King';
/** A stored title as the player should read it. */
export function titleName(stored) {
    if (stored === PARROT_TITLE)
        return 'Parrot Whisperer';
    return stored === BASH_TITLE ? 'Bash King' : stored;
}
export const HATS = [
    'none', 'crown', 'tophat', 'propeller', 'halo', 'wizard', 'beanie', 'tinyduck', 'soul', 'harddrive',
    'chef', 'cowboy', 'viking', 'deerstalker', 'spacehelmet',
    'pirate', 'froggy', 'kabuto', 'birthday', 'headset',
    'paperboat', 'thorns', 'mining', 'catears', 'glitch',
];
// Hats purchasable via the Mystery Hat Box (all other hats are earned strictly via achievements/milestones)
export const SHOP_HATS = [
    'tophat', 'halo', 'wizard', 'beanie', 'tinyduck',
];
export const ACHIEVEMENT_HATS = HATS.filter((h) => h !== 'none' && !SHOP_HATS.includes(h));
export const STAT_NAMES = ['bravery', 'intelligence', 'clumsiness', 'optimism', 'snark', 'tech'];
