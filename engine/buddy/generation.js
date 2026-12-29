import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { savePetContext } from '../utils/pet-context.js';
import { hashString, mulberry32 } from '../utils/rng.js';
import { BASIC_POOL, DIAMOND_POOL, HATCHABLE_EYES, RARITIES, RARITY_WEIGHTS, SHOP_HATS, SPECIALTY_POOL, STAT_NAMES, } from './types.js';
import { collectedPets } from './meadow.js';
import { checkSpecialtyMastery, checkCollectorSets, checkRosterMilestones, checkShinyMilestones, checkPersonalityDiscovery, checkEventStamp, checkDiamondHatch } from './achievements.js';
export { BASIC_POOL, SPECIALTY_POOL, DIAMOND_POOL };
const TRAITS = ['grumpy', 'energetic', 'shy', 'clumsy', 'intellectual', 'snarky', 'optimistic', 'mysterious', 'lazy', 'hyperactive'];
const INTERESTS = ['debugging', 'eating snacks', 'staring at the wallpaper', 'writing bad code', 'sleeping', 'collecting shiny things', 'judgmental silences', 'pixel art'];
const SPECIALTIES = ['none', 'social', 'play', 'gourmet', 'cleaner'];
/** Chance of a shiny per Shiny Charm level (0 = no charm). */
const SHINY_CHANCE = [0.01, 0.05, 0.07, 0.10];
/**
 * How strong a pet of each grade is: six values, highest first, that are dealt
 * to its six stats in random order. Sector Crawl opens extras at 40, 50 and 80,
 * so tests hold the totals and those shares where they were. Values stop at 100:
 * a 105 always ends there, which gives every Legendary pet one perfect stat.
 */
export const STAT_HANDS = {
    common: [76, 37, 24, 16, 12, 6],
    uncommon: [80, 47, 38, 31, 22, 12],
    rare: [88, 58, 50, 42, 32, 20],
    epic: [100, 68, 59, 50, 42, 29],
    legendary: [105, 85, 72, 64, 57, 47],
    prismatic: [89, 66, 57, 51, 44, 31],
    transcendent: [105, 85, 79, 69, 60, 55],
};
/** A dealt value lands up to this far above or below what is in the hand. */
const STAT_SWING = 5;
const below = (rng, n) => Math.floor(rng() * n);
const oneOf = (rng, items) => items[below(rng, items.length)];
/** Lowest ticket number that still wins each rarity, out of all the weights. */
const RARITY_TICKETS = RARITIES.map((rarity, i) => ({
    rarity,
    from: RARITIES.slice(i + 1).reduce((sum, rarer) => sum + RARITY_WEIGHTS[rarer], 0),
}));
const TICKET_COUNT = RARITIES.reduce((sum, r) => sum + RARITY_WEIGHTS[r], 0);
/** The rarest grades hold the lowest tickets; `atLeast` lifts anything below it. */
function drawRarity(rng, atLeast) {
    const ticket = below(rng, TICKET_COUNT);
    const drawn = RARITY_TICKETS.findIndex(({ from }) => ticket >= from);
    return RARITIES[Math.max(drawn, RARITIES.indexOf(atLeast))];
}
function dealStats(rng, grade) {
    const hand = [...STAT_HANDS[grade]];
    const dealt = STAT_NAMES.map((name) => {
        const [card] = hand.splice(below(rng, hand.length), 1);
        const swing = below(rng, STAT_SWING * 2 + 1) - STAT_SWING;
        return [name, Math.min(100, Math.max(1, card + swing))];
    });
    return Object.fromEntries(dealt);
}
/** Everything about a new pet that comes from luck. Changes nothing. */
export function rollPet(rng, egg, shinyCharm = 0) {
    const eye = oneOf(rng, HATCHABLE_EYES);
    if (egg === 'moth') {
        return { species: 'moth', rarity: 'legendary', eye, hat: 'none', shiny: true, stats: dealStats(rng, 'legendary') };
    }
    const luckyShiny = rng() < (SHINY_CHANCE[shinyCharm] ?? SHINY_CHANCE[0]);
    const hat = (chance) => (rng() < chance ? oneOf(rng, SHOP_HATS) : 'none');
    if (egg === 'diamond') {
        const diamondTier = rng() < 0.2 ? 'transcendent' : 'prismatic';
        return {
            species: oneOf(rng, DIAMOND_POOL), rarity: 'legendary', diamondTier, eye, hat: hat(0.25),
            shiny: luckyShiny || diamondTier === 'transcendent', stats: dealStats(rng, diamondTier),
        };
    }
    const rarity = drawRarity(rng, egg === 'ancient' ? 'epic' : 'common');
    return {
        species: egg === 'mystery' ? oneOf(rng, BASIC_POOL) : oneOf(rng, SPECIALTY_POOL),
        rarity, eye, hat: hat(rarity === 'common' ? 0.1 : 1), shiny: luckyShiny, stats: dealStats(rng, rarity),
    };
}
/**
 * The same egg always gives the same pet, id included, so an egg hatched on the
 * phone and on the PC is still one pet. Without an egg it is pure luck.
 */
export function hatchNewCompanion(type = 'mystery', eggId) {
    const config = getGlobalConfig();
    const seed = eggId ?? Date.now().toString() + Math.random().toString();
    const rng = mulberry32(hashString(seed));
    const bones = rollPet(rng, type, config.shinyCharmTier ?? 0);
    const trait = oneOf(rng, TRAITS);
    const interest = oneOf(rng, INTERESTS);
    const specialty = oneOf(rng, SPECIALTIES);
    const petId = eggId ? `p_${eggId}` : 'p_' + Math.random().toString(36).substr(2, 9);
    const newCompanion = {
        ...bones,
        id: petId,
        name: 'Buddy',
        personality: `${/^[aeiou]/.test(trait) ? 'An' : 'A'} ${trait} ${bones.species} who loves ${interest}.`,
        interest,
        hatchedAt: Date.now(),
        hunger: 0, health: 100, happiness: 100,
        isSick: false, isDeepSleep: false,
        poopCount: 0, digestionQueue: [],
        lastUpdate: Date.now(),
        ageMs: 0, deepSleepTimeMs: 0, deepSleepCount: 0,
        isFavorite: false,
        bondLevel: 1, bondXP: 0,
        specialty,
        criticalHungerEvents: 0, criticalHealthEvents: 0,
        perks: [],
    };
    savePetContext({ id: petId, memory: [], lastInteraction: 0, lastFed: 0, lastCleaned: 0, lastPlayed: 0, lastHealed: 0 });
    if (!config.companions)
        config.companions = [];
    config.companions.push(newCompanion);
    config.activeCompanionIndex = config.companions.length - 1;
    config.totalCompanionsEverHatched = (config.totalCompanionsEverHatched || 0) + 1;
    // Legacy shiny charm flag kept in sync; shinyCharmTier is authoritative
    if (bones.shiny) {
        config.hasShinyCharm = true;
        config.totalShiniesEver = (config.totalShiniesEver || 0) + 1;
    }
    if (bones.hat !== 'none' && !config.unlockedHats?.includes(bones.hat)) {
        if (!config.unlockedHats)
            config.unlockedHats = ['none'];
        config.unlockedHats.push(bones.hat);
    }
    const discoveryCount = new Set(collectedPets(config).map((c) => c.species)).size;
    if (discoveryCount >= 18 && !config.unlockedShopItems.includes('moth-egg'))
        config.unlockedShopItems.push('moth-egg');
    const msgs = [];
    msgs.push(checkSpecialtyMastery());
    msgs.push(checkCollectorSets());
    msgs.push(checkRosterMilestones(config));
    if (bones.shiny)
        msgs.push(checkShinyMilestones(newCompanion, config));
    msgs.push(checkPersonalityDiscovery(newCompanion, config));
    msgs.push(checkEventStamp(config));
    if (type === 'diamond')
        msgs.push(checkDiamondHatch(newCompanion, config));
    const milestoneMsg = msgs.filter(Boolean).join('\n');
    saveGlobalConfig(config);
    return { companion: newCompanion, milestoneMsg };
}
