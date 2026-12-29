import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { runPayout } from './runRewards.js';
import { getCompanion } from './roster.js';
import { getPetContext, savePetContext } from '../utils/pet-context.js';
import { checkCollectorSets, checkBondMilestones, checkCareMilestones, checkWealthTiers } from './achievements.js';
const RARITY_MULTS = { common: 1.0, uncommon: 1.2, rare: 1.5, epic: 1.8, legendary: 2.5 };
function distributeRewards(baseValue, type, buddy = getCompanion()) {
    const config = getGlobalConfig();
    if (!buddy)
        return undefined;
    const rarityMult = RARITY_MULTS[buddy.rarity] || 1.0;
    let finalMult = 1.0;
    if (type === 'clean' && config.unlockedTitles?.includes('Janitor'))
        finalMult = 2.0;
    if (type === 'play' && buddy.specialty === 'play')
        finalMult *= 2.0;
    if (type === 'feed' && buddy.specialty === 'gourmet')
        finalMult *= 1.5;
    if (type === 'clean' && buddy.specialty === 'cleaner')
        finalMult *= 1.5;
    const points = Math.round(baseValue * rarityMult * finalMult);
    // XP modifiers: Soulbound (+25% global), Radiant (+20% for shinies)
    let xpMult = finalMult > 1 ? 1.2 : 1.0;
    if (config.unlockedTitles?.includes('Soulbound'))
        xpMult *= 1.25;
    if (buddy.shiny && config.unlockedTitles?.includes('Radiant'))
        xpMult *= 1.20;
    const xp = Math.round(baseValue * xpMult);
    // Update points (both current and lifetime)
    config.globalPoints = (config.globalPoints || 0) + points;
    config.lifetimePoints = (config.lifetimePoints || 0) + points;
    // Update care counters
    if (type === 'clean')
        config.totalCleans = (config.totalCleans || 0) + 1;
    if (type === 'feed')
        config.totalFeeds = (config.totalFeeds || 0) + 1;
    if (type === 'pet')
        config.totalPets = (config.totalPets || 0) + 1;
    // Bond XP
    buddy.bondXP = (buddy.bondXP || 0) + xp;
    // Bond level-up loop — delegates milestone logic to checkBondMilestones
    let milestoneMsg = '';
    while (buddy.bondXP >= (buddy.bondLevel * 100)) {
        const xpNeeded = buddy.bondLevel * 100;
        buddy.bondLevel++;
        buddy.bondXP -= xpNeeded;
        milestoneMsg += checkBondMilestones(buddy, config);
    }
    // Care and wealth milestones
    milestoneMsg += checkCareMilestones(config);
    milestoneMsg += checkWealthTiers(config);
    // Collector set check
    milestoneMsg += checkCollectorSets();
    saveGlobalConfig(config);
    return { points, xp, leveledUp: false, newLevel: buddy.bondLevel, milestone: milestoneMsg.trim() };
}
const CHAT_REWARD_GAP_MS = 60_000;
/** A chat pays at most once a minute per pet, so talking isn't a points machine. */
export function processChatReward() {
    const buddy = getCompanion();
    if (!buddy?.id)
        return undefined;
    const ctx = getPetContext(buddy.id);
    if (Date.now() - (ctx.lastChatReward ?? 0) < CHAT_REWARD_GAP_MS)
        return undefined;
    ctx.lastChatReward = Date.now();
    savePetContext(ctx);
    return distributeRewards(10, 'chat');
}
/** Pays an arcade run by its score (rules in runRewards.ts) to the active pet, or to `buddy`. A weak run never costs anything. */
export function playBuddy(run, buddy = getCompanion()) {
    if (!buddy)
        return { msg: '', success: false };
    const payout = runPayout(run);
    if (payout.tier === 'none')
        return { msg: 'Nothing scored this time. No harm done!', success: false };
    buddy.happiness = Math.min(100, (buddy.happiness || 0) + payout.happiness);
    if (payout.tier === 'good')
        buddy.hunger = Math.min(100, (buddy.hunger || 0) + 5);
    const rewards = distributeRewards(payout.base, 'play', buddy);
    const how = payout.record ? `${payout.scoreText}, new best x1.5` : payout.scoreText;
    return {
        msg: `${payout.tier === 'good' ? 'Fun!' : 'Nice try!'} +${payout.happiness} Happiness ⭐\n+${rewards?.points} pts, +${rewards?.xp} xp (${how})`,
        success: payout.tier === 'good',
        milestone: rewards?.milestone || undefined,
    };
}
export function feedReward() { return distributeRewards(20, 'feed'); }
export function cleanReward() { return distributeRewards(15, 'clean'); }
export function petReward() { return distributeRewards(5, 'pet'); }
// Reward for playdate session — applies to all companions listed by ID
export function playdateSessionReward(partnerIds, points, bondXpEach, happinessDelta) {
    const config = getGlobalConfig();
    config.globalPoints = (config.globalPoints || 0) + points;
    config.lifetimePoints = (config.lifetimePoints || 0) + points;
    let milestoneMsg = '';
    // Apply to active companion
    const active = getCompanion();
    if (active) {
        active.bondXP = (active.bondXP || 0) + bondXpEach;
        active.happiness = Math.max(0, Math.min(100, (active.happiness || 0) + happinessDelta));
        while (active.bondXP >= active.bondLevel * 100) {
            active.bondXP -= active.bondLevel * 100;
            active.bondLevel++;
            milestoneMsg += checkBondMilestones(active, config);
        }
    }
    // Apply to partner companions
    for (const id of partnerIds) {
        const partner = config.companions.find((c) => c.id === id);
        if (partner) {
            partner.bondXP = (partner.bondXP || 0) + bondXpEach;
            partner.happiness = Math.max(0, Math.min(100, (partner.happiness || 0) + happinessDelta));
            while (partner.bondXP >= partner.bondLevel * 100) {
                partner.bondXP -= partner.bondLevel * 100;
                partner.bondLevel++;
                milestoneMsg += checkBondMilestones(partner, config);
            }
        }
    }
    milestoneMsg += checkWealthTiers(config);
    saveGlobalConfig(config);
    return milestoneMsg.trim();
}
export function checkLoginStreak() {
    const config = getGlobalConfig();
    const today = new Date().toISOString().slice(0, 10);
    if (config.lastLoginDate === today)
        return { streakMsg: '', points: 0, streak: config.loginStreak || 1 };
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    config.loginStreak = config.lastLoginDate === yesterday ? (config.loginStreak || 0) + 1 : 1;
    config.lastLoginDate = today;
    const streak = config.loginStreak;
    let bonus = 50;
    let msg = `📅 Day ${streak} streak! +${bonus} pts`;
    if (streak >= 30) {
        bonus = 500;
        msg = `🔥 30-DAY STREAK! +${bonus} pts bonus!`;
    }
    else if (streak >= 14) {
        bonus = 250;
        msg = `🔥 2-WEEK STREAK! Day ${streak}! +${bonus} pts`;
    }
    else if (streak >= 7) {
        bonus = 150;
        msg = `🔥 WEEK STREAK! Day ${streak}! +${bonus} pts`;
    }
    else if (streak >= 3) {
        bonus = 100;
        msg = `🔥 ${streak}-day streak! +${bonus} pts`;
    }
    config.globalPoints = (config.globalPoints || 0) + bonus;
    config.lifetimePoints = (config.lifetimePoints || 0) + bonus;
    saveGlobalConfig(config);
    return { streakMsg: msg, points: bonus, streak };
}
