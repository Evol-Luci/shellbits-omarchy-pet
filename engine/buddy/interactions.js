import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { getCompanion } from './roster.js';
import { feedReward, cleanReward, petReward } from './rewards.js';
import { checkDeepSleepMilestones, checkEventStamp } from './achievements.js';
import { getPetContext, savePetContext } from '../utils/pet-context.js';
import { markTended } from './selfCare.js';
import { isTooFullToEat, isTooMessyToEat } from './careRules.js';
export function feedBuddy() {
    const config = getGlobalConfig();
    const buddy = getCompanion();
    if (!buddy || buddy.isDeepSleep)
        return { msg: 'Zzz...' };
    if (isTooMessyToEat(buddy))
        return { msg: "It's too messy here! 🤢", refused: true };
    if (isTooFullToEat(buddy))
        return { msg: "I'm still full! Maybe later... 😌", refused: true };
    // Fill amount scales with care titles
    let fillAmount = config.hasGourmetTreats ? 50 : 30;
    if (config.unlockedTitles?.includes('Head Chef'))
        fillAmount = 70;
    else if (config.unlockedTitles?.includes('Sous Chef'))
        fillAmount = 60;
    // Bottomless Pit title: +5 bonus happiness on feed
    const bonusHappiness = config.unlockedTitles?.includes('Bottomless Pit') ? 5 : 0;
    buddy.hunger = Math.max(0, (buddy.hunger || 0) - fillAmount);
    buddy.happiness = Math.min(100, (buddy.happiness || 0) + 10 + bonusHappiness);
    if (!buddy.digestionQueue)
        buddy.digestionQueue = [];
    buddy.digestionQueue.push(Date.now() + 1000 * 60 * 5);
    markTended(buddy);
    if (buddy.id) {
        const ctx = getPetContext(buddy.id);
        ctx.lastFed = Date.now();
        ctx.lastInteraction = Date.now();
        savePetContext(ctx);
    }
    const rewards = feedReward();
    const stampMsg = checkEventStamp(config);
    const milestone = [rewards?.milestone, stampMsg].filter(Boolean).join('\n');
    return { msg: `Delicious! *munch*\n+${rewards?.points} pts, +${rewards?.xp} xp`, milestone: milestone || undefined };
}
export function cleanBuddy() {
    const buddy = getCompanion();
    if (!buddy)
        return { msg: 'No ShellBit found!', refused: true };
    if (buddy.isDeepSleep)
        return { msg: 'Zzz...', refused: true };
    if ((buddy.poopCount || 0) <= 0) {
        return { msg: 'Already spotless here! ✨', refused: true };
    }
    const config = getGlobalConfig();
    buddy.poopCount = 0;
    buddy.happiness = Math.min(100, (buddy.happiness || 0) + 20);
    markTended(buddy);
    // Spotless title: +10 bonus happiness on clean
    if (config.unlockedTitles?.includes('Spotless')) {
        buddy.happiness = Math.min(100, buddy.happiness + 10);
    }
    // Neat Freak title: clean also restores +5 health
    if (config.unlockedTitles?.includes('Neat Freak')) {
        buddy.health = Math.min(100, (buddy.health ?? 100) + 5);
    }
    if (buddy.id) {
        const ctx = getPetContext(buddy.id);
        ctx.lastCleaned = Date.now();
        ctx.lastInteraction = Date.now();
        savePetContext(ctx);
    }
    const rewards = cleanReward();
    const stampMsg = checkEventStamp(config);
    const milestone = [rewards?.milestone, stampMsg].filter(Boolean).join('\n');
    return { msg: `All clean now! ✨\n+${rewards?.points} pts, +${rewards?.xp} xp`, milestone: milestone || undefined };
}
export function healBuddy() {
    const config = getGlobalConfig();
    const buddy = getCompanion();
    if (!buddy)
        return { msg: 'No ShellBit found!' };
    if (buddy.isDeepSleep) {
        buddy.isDeepSleep = false;
        buddy.health = 50;
        buddy.hunger = 50;
        buddy.happiness = Math.min(100, buddy.happiness + 20);
        buddy.lastUpdate = Date.now();
        config.totalHeals = (config.totalHeals || 0) + 1;
        buddy.recoveryCount = (buddy.recoveryCount || 0) + 1;
        markTended(buddy);
        const milestone = checkDeepSleepMilestones(buddy, config).trim();
        saveGlobalConfig(config);
        if (buddy.id) {
            const ctx = getPetContext(buddy.id);
            ctx.lastHealed = Date.now();
            ctx.lastInteraction = Date.now();
            savePetContext(ctx);
        }
        return { msg: 'The Special Meds worked! Welcome back! ❤️', milestone: milestone || undefined };
    }
    const healAmount = config.unlockedTitles?.includes('Field Medic') ? 50 : 30;
    let cured = false;
    if (buddy.isSick) {
        buddy.isSick = false;
        cured = true;
    }
    if (buddy.health < 100 || cured) {
        const prevHealth = buddy.health;
        buddy.health = Math.min(100, buddy.health + healAmount);
        const actualGain = Math.round(buddy.health - prevHealth);
        config.totalHeals = (config.totalHeals || 0) + 1;
        markTended(buddy);
        saveGlobalConfig(config);
        if (buddy.id) {
            const ctx = getPetContext(buddy.id);
            ctx.lastHealed = Date.now();
            ctx.lastInteraction = Date.now();
            savePetContext(ctx);
        }
        if (cured && actualGain === 0)
            return { msg: 'Sickness cured! 💊 Feeling much better!' };
        const cureMsg = cured ? 'Sickness cured! 💊 ' : '';
        return { msg: `${cureMsg}Feeling much better now! ✨ (+${actualGain} health)` };
    }
    return { msg: 'I feel fine! No medicine needed.' };
}
export function petBuddy() {
    const config = getGlobalConfig();
    const buddy = getCompanion();
    if (!buddy || buddy.isDeepSleep)
        return { msg: 'Zzz...' };
    const envCd = Number(process.env.SHELLBITS_PET_COOLDOWN_MS);
    const petCooldownMs = Number.isFinite(envCd) && envCd >= 0 ? envCd : 30_000;
    const now = Date.now();
    if (buddy.id && petCooldownMs > 0) {
        const ctx = getPetContext(buddy.id);
        if (ctx.lastPetted && (now - ctx.lastPetted) < petCooldownMs) {
            return { msg: '*purr* (Already feeling loved!)', cooldown: true };
        }
        ctx.lastPetted = now;
        ctx.lastInteraction = now;
        savePetContext(ctx);
    }
    // Gentle title: pet gives +10 happiness instead of +5
    const happinessBonus = config.unlockedTitles?.includes('Gentle') ? 10 : 5;
    buddy.happiness = Math.min(100, (buddy.happiness || 0) + happinessBonus);
    markTended(buddy);
    const rewards = petReward();
    const stampMsg = checkEventStamp(config);
    const milestone = [rewards?.milestone, stampMsg].filter(Boolean).join('\n');
    saveGlobalConfig(config);
    return { msg: `*purr* (Heart full!)\n+${rewards?.points} pts, +${rewards?.xp} xp`, milestone: milestone || undefined };
}
