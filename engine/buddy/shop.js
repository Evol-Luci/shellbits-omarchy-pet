import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { SHOP_HATS } from './types.js';
import { hatchNewCompanion } from './generation.js';
import { payOnce } from './points.js';
import { getCompanion } from './roster.js';
import { AUTO_FEEDER_COST, AUTO_FEEDER_MS, CRON_CARETAKER_COST, CRON_CARETAKER_MS, CRON_CARETAKER_MIN_PETS, SANITATION_COST, SANITATION_MIN_PETS, SANITATION_MIN_BOND, CARE_ITEM_MAX_MS, extendCover, } from './selfCare.js';
export const CARE_ITEM_TYPES = ['auto-feeder', 'cron-caretaker', 'sanitation'];
/** ByteStack level that puts Golden RAM on sale. */
export const GOLDEN_RAM_LEVEL = 15;
export function isCronCaretakerUnlocked(config) {
    return (config.companions?.length || 0) >= CRON_CARETAKER_MIN_PETS;
}
export function isSanitationUnlocked(config) {
    return (config.companions?.length || 0) >= SANITATION_MIN_PETS
        || (config.companions || []).some((c) => (c?.bondLevel || 0) >= SANITATION_MIN_BOND);
}
function formatHours(ms) {
    const h = Math.floor(ms / 3_600_000);
    const m = Math.round((ms % 3_600_000) / 60_000);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
/** Why a care item would be wasted right now, or ''. Used by the shop page and by the purchase itself. */
export function careItemBlock(type, config, companion, now = Date.now()) {
    const full = now + CARE_ITEM_MAX_MS - 60_000;
    if (type === 'cron-caretaker')
        return (config.caretakerAllUntil ?? 0) >= full ? 'Cron Caretaker is already scheduled for the next 24h! ⏱️' : '';
    if (type === 'sanitation')
        return config.sanitationSubroutine ? 'Sanitation Subroutine is already installed! 🧽' : '';
    if (!companion)
        return 'No ShellBit found!';
    // Neither item can wake a pet, and a sleeping pet's needs stand still.
    if (companion.isDeepSleep)
        return `${companion.name} is in Deep Sleep. Meds are free and wake them up.`;
    if (type === 'golden-ram') {
        return (companion.health ?? 100) >= 99.5 && (companion.happiness ?? 100) >= 99.5
            ? `${companion.name} already has full Health and Happiness.`
            : '';
    }
    return (companion.caretakerUntil ?? 0) >= full ? `${companion.name}'s Auto-Feeder is already full for the next 24h! 🍱` : '';
}
/** Care items: keep pets looked after while you are away. */
export function buyCareItem(type, now = Date.now()) {
    const config = getGlobalConfig();
    const pts = config.globalPoints || 0;
    const companion = getCompanion();
    const blocked = careItemBlock(type, config, companion, now);
    if (type === 'sanitation') {
        if (blocked)
            return { success: false, msg: blocked };
        if (!isSanitationUnlocked(config))
            return { success: false, msg: `Sanitation Subroutine unlocks at ${SANITATION_MIN_PETS} ShellBits or Bond Level ${SANITATION_MIN_BOND}.` };
        if (pts < SANITATION_COST)
            return { success: false, msg: `You need ${SANITATION_COST} points! (Balance: ${pts})` };
        payOnce(config, SANITATION_COST, 'buy:sanitation');
        config.sanitationSubroutine = true;
        for (const c of config.companions || [])
            if (c)
                c.poopCount = 0;
        saveGlobalConfig(config);
        return { success: true, msg: 'Sanitation Subroutine installed! Every ShellBit now cleans up after itself. 🧽✨' };
    }
    if (type === 'cron-caretaker') {
        if (!isCronCaretakerUnlocked(config))
            return { success: false, msg: `Cron Caretaker unlocks once you have ${CRON_CARETAKER_MIN_PETS} ShellBits.` };
        if (blocked)
            return { success: false, msg: blocked };
        if (pts < CRON_CARETAKER_COST)
            return { success: false, msg: `You need ${CRON_CARETAKER_COST} points! (Balance: ${pts})` };
        config.globalPoints = pts - CRON_CARETAKER_COST;
        config.caretakerAllUntil = extendCover(config.caretakerAllUntil, CRON_CARETAKER_MS, now);
        saveGlobalConfig(config);
        return { success: true, msg: `Cron Caretaker scheduled! Every ShellBit is looked after for ${formatHours(config.caretakerAllUntil - now)}. ⏱️` };
    }
    if (blocked || !companion)
        return { success: false, msg: blocked };
    if (pts < AUTO_FEEDER_COST)
        return { success: false, msg: `You need ${AUTO_FEEDER_COST} points! (Balance: ${pts})` };
    config.globalPoints = pts - AUTO_FEEDER_COST;
    companion.caretakerUntil = extendCover(companion.caretakerUntil, AUTO_FEEDER_MS, now);
    saveGlobalConfig(config);
    return { success: true, msg: `Auto-Feeder Daemon running! ${companion.name} is looked after for ${formatHours(companion.caretakerUntil - now)}. 🍱` };
}
const EGGS = ['mystery', 'prism', 'ancient', 'moth', 'diamond'];
export const SHOP_ITEM_IDS = [...EGGS, 'arcade-pack', 'golden-ram', ...CARE_ITEM_TYPES, 'hat-box'];
/** Buys anything in the shop for the pet on screen. Eggs wait in the save until hatchNextEgg(). */
export const buyItem = (id) => (id === 'hat-box' ? buyHatBox() : buyEgg(id, true));
/** The oldest paid egg that waits to hatch. */
export function nextEgg(config) {
    const egg = config?.pendingEggs?.[0];
    return EGGS.includes(egg?.type) ? egg : undefined;
}
/** Hatches the oldest paid egg. The egg leaves the save together with the new pet's arrival. */
export function hatchNextEgg() {
    const config = getGlobalConfig();
    const egg = nextEgg(config);
    if (!egg)
        return null;
    config.pendingEggs = config.pendingEggs.slice(1);
    return hatchNewCompanion(egg.type, egg.id);
}
const eggId = () => `egg_${Date.now().toString(36)}_${[1, 2].map(() => Math.random().toString(36).slice(2, 12)).join('')}`;
/** `keep` puts a bought egg in the save, paid for in the same write. Otherwise the caller hatches it. */
export function buyEgg(type = 'mystery', keep = false) {
    if (CARE_ITEM_TYPES.includes(type))
        return buyCareItem(type);
    const config = getGlobalConfig();
    const costs = { mystery: 1500, prism: 5000, ancient: 15000, moth: 25000, diamond: 50000, 'arcade-pack': 2000, 'golden-ram': 500 };
    const cost = costs[type] || 1500;
    if (type === 'diamond' && !config.unlockedShopItems?.includes('diamond-egg')) {
        return { success: false, msg: 'Diamond Egg is not yet unlocked. Reach Mogul status first!' };
    }
    if (type === 'arcade-pack') {
        if (config.unlockedGames?.includes('bytestack')) {
            return { success: false, msg: 'Arcade Expansion Pack is already owned! 🕹️' };
        }
        if ((config.globalPoints || 0) < cost)
            return { success: false, msg: `You need ${cost} points! (Balance: ${config.globalPoints})` };
        payOnce(config, cost, 'buy:arcade-pack');
        if (!config.unlockedGames)
            config.unlockedGames = [];
        config.unlockedGames.push('bytestack');
        saveGlobalConfig(config);
        return { success: true, msg: `Arcade Expansion Pack purchased! ByteStack unlocked! 🕹️` };
    }
    if (type === 'golden-ram') {
        if (!config.unlockedShopItems?.includes('golden-ram'))
            return { success: false, msg: 'Golden RAM is not yet unlocked. Reach Level 15 in ByteStack!' };
        const companion = getCompanion();
        const blocked = careItemBlock('golden-ram', config, companion);
        if (blocked || !companion)
            return { success: false, msg: blocked };
        if ((config.globalPoints || 0) < cost)
            return { success: false, msg: `You need ${cost} points! (Balance: ${config.globalPoints})` };
        config.globalPoints -= cost;
        companion.health = 100;
        companion.happiness = 100;
        saveGlobalConfig(config);
        return { success: true, msg: `Golden RAM installed! Health and Happiness fully restored! 💾✨` };
    }
    if (type !== 'mystery' && type !== 'diamond' && !config.unlockedShopItems?.includes(`${type}-egg`)) {
        return { success: false, msg: `${type.toUpperCase()} EGG is not yet unlocked!` };
    }
    if ((config.globalPoints || 0) < cost)
        return { success: false, msg: `You need ${cost} points! (Balance: ${config.globalPoints})` };
    config.globalPoints -= cost;
    if (keep)
        config.pendingEggs = [...(config.pendingEggs ?? []), { id: eggId(), type }];
    saveGlobalConfig(config);
    return { success: true, msg: `${type.toUpperCase()} EGG purchased! 🥚` };
}
export function buyHatBox() {
    const config = getGlobalConfig();
    // Tycoon title: Hat Box costs 400 instead of 500
    const cost = config.unlockedTitles?.includes('Tycoon') ? 400 : 500;
    const lockedShopHats = SHOP_HATS.filter(h => !config.unlockedHats?.includes(h));
    if (lockedShopHats.length === 0) {
        return { success: false, msg: 'All Hat Box hats owned! Earn remaining hats via achievements. 🎩✨' };
    }
    if (config.globalPoints < cost)
        return { success: false, msg: `You need ${cost} points! (Balance: ${config.globalPoints})` };
    const newHat = lockedShopHats[Math.floor(Math.random() * lockedShopHats.length)];
    payOnce(config, cost, `buy:hat:${newHat}`);
    if (!config.unlockedHats)
        config.unlockedHats = ['none'];
    config.unlockedHats.push(newHat);
    saveGlobalConfig(config);
    return { success: true, hat: newHat, msg: `Unboxed: ${newHat?.toUpperCase()}! 🎩 Added to wardrobe.` };
}
export function setBuddyHat(hat) {
    const config = getGlobalConfig();
    const buddy = getCompanion();
    if (!buddy)
        return;
    buddy.hat = hat;
    saveGlobalConfig(config);
    return `New hat equipped: ${hat.toUpperCase()}! 🎩`;
}
