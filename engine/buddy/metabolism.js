import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { getSeasonalEvent, getBuddyBirthdayEvent } from '../utils/events.js';
import { getCompanion } from './roster.js';
import { careCoverage, hasSanitation, SELF_CARE_HUNGER_CAP, SELF_CARE_MOOD_FLOOR } from './selfCare.js';
import { checkAgeMilestones, checkBondMilestones } from './achievements.js';
/** Delay between feeding and the resulting poop (see feedBuddy). */
export const DIGESTION_DELAY_MS = 1000 * 60 * 5;
/** How often the daemon runs a bio tick (was 30s; halved for the always-on plugin). */
export const BIO_TICK_MS = 60_000;
/**
 * Bio slow-down factor: hunger, mood loss and health loss all run this many
 * times slower than the original ShellBits rates, so care is needed half as often.
 */
export const BIO_SLOWDOWN = 2;
/** Longer gaps are replayed in steps this long, so time away is no harsher than time at the desk. */
export const REPLAY_STEP_MS = 5 * 60_000;
/** Gaps at least this long get a "while you were away" summary. */
export const AWAY_SUMMARY_MIN_MS = 30 * 60_000;
/** Pets named in the summary; the rest are counted. */
const AWAY_SUMMARY_MAX_PETS = 5;
const vitalsOf = (c) => ({
    hunger: c.hunger ?? 0,
    happiness: c.happiness ?? 100,
    health: c.health ?? 100,
    poopCount: c.poopCount ?? 0,
    isDeepSleep: Boolean(c.isDeepSleep),
});
function describeAway(c, before) {
    if (before.isDeepSleep)
        return null;
    const petId = c.id ?? '';
    if (c.isDeepSleep)
        return { petId, tone: 'urgent', text: `${c.name} fell into deep sleep. Medicine will wake it.` };
    const parts = [];
    const hunger = Math.round(c.hunger - before.hunger);
    const mood = Math.round(c.happiness - before.happiness);
    const health = Math.round(c.health - before.health);
    const messes = c.poopCount - before.poopCount;
    if (hunger !== 0)
        parts.push(`hunger ${hunger > 0 ? '+' : ''}${hunger}`);
    if (mood !== 0)
        parts.push(`mood ${mood > 0 ? '+' : ''}${mood}`);
    if (health !== 0)
        parts.push(`health ${health > 0 ? '+' : ''}${health}`);
    if (messes > 0)
        parts.push(`${messes} new mess${messes === 1 ? '' : 'es'}`);
    if (parts.length === 0)
        return { petId, tone: 'good', text: `${c.name} was well looked after.` };
    const worse = health < 0 || c.hunger >= 70 || c.happiness < 40;
    return { petId, tone: worse ? 'warning' : 'good', text: `${c.name}: ${parts.join(', ')}.` };
}
/**
 * Bring every pet up to `now` after the daemon (or the computer) was off, and
 * store what happened as `config.awaySummary` when the gap was long enough.
 */
export function catchUpTimeAway(now = Date.now()) {
    const config = getGlobalConfig();
    if (!config.tamagotchiMode || typeof config.bioPausedAt === 'number')
        return {};
    const pets = (config.companions || []).filter((c) => c && !c.isDeepSleep);
    const awayMs = Math.max(0, ...pets.map((c) => now - (c.lastUpdate || now)));
    if (awayMs < AWAY_SUMMARY_MIN_MS)
        return {};
    const active = getCompanion();
    let milestoneMsg = '';
    const lines = [];
    for (const c of pets) {
        const before = vitalsOf(c);
        milestoneMsg += tickCompanionBio(c, config, now);
        const line = describeAway(c, before);
        if (line)
            lines.push(line);
    }
    const rank = { urgent: 0, warning: 1, good: 2 };
    const activeId = active?.id ?? '';
    lines.sort((a, b) => Number(b.petId === activeId) - Number(a.petId === activeId) || rank[a.tone] - rank[b.tone]);
    config.awaySummary = {
        endedAt: now,
        awayMs,
        lines: lines.slice(0, AWAY_SUMMARY_MAX_PETS),
        morePets: Math.max(0, lines.length - AWAY_SUMMARY_MAX_PETS),
    };
    saveGlobalConfig(config);
    return { milestoneMsg: milestoneMsg.trim() || undefined };
}
/**
 * Bio Processes OFF: remember when the pause began. While paused,
 * tickMetabolism does nothing, so no hunger, mood, health, age or
 * digestion time accrues.
 */
export function pauseBioProcesses(config, now = Date.now()) {
    if (typeof config.bioPausedAt !== 'number')
        config.bioPausedAt = now;
    for (const c of config.companions || []) {
        if (c)
            c.lastUpdate = now;
    }
}
/**
 * Bio Processes ON: drop the paused period instead of applying it as
 * catch-up. Every companion's clock restarts at `now`, and digestion
 * timers that were still running when the pause began resume with the
 * time they had left (capped at one digestion delay from now).
 */
export function resumeBioProcesses(config, now = Date.now()) {
    const globalPausedAt = typeof config.bioPausedAt === 'number' ? config.bioPausedAt : undefined;
    for (const c of config.companions || []) {
        if (!c)
            continue;
        // Pauses saved before bioPausedAt existed: toggle-off stamped lastUpdate.
        const pausedAt = Math.min(now, globalPausedAt ?? c.lastUpdate ?? now);
        const shift = now - pausedAt;
        if (Array.isArray(c.digestionQueue) && shift > 0) {
            c.digestionQueue = c.digestionQueue.map((t) => t <= pausedAt ? t : Math.min(t + shift, now + DIGESTION_DELAY_MS));
        }
        // Paid and earned cover does not burn while paused.
        if (shift > 0) {
            if ((c.selfCareUntil ?? 0) > pausedAt)
                c.selfCareUntil += shift;
            if ((c.caretakerUntil ?? 0) > pausedAt)
                c.caretakerUntil += shift;
        }
        c.lastUpdate = now;
    }
    if (typeof globalPausedAt === 'number' && (config.caretakerAllUntil ?? 0) > globalPausedAt) {
        config.caretakerAllUntil += now - Math.min(now, globalPausedAt);
    }
    delete config.bioPausedAt;
}
export function tickMetabolism() {
    const config = getGlobalConfig();
    // Bio Processes OFF: nothing ticks, nothing is saved.
    if (!config.tamagotchiMode)
        return;
    // Turned back on without going through toggleTamagotchiMode (e.g. another
    // process wrote the config): finish the resume so the pause is not caught up.
    if (typeof config.bioPausedAt === 'number') {
        resumeBioProcesses(config);
        saveGlobalConfig(config);
        return;
    }
    const now = Date.now();
    const active = getCompanion();
    // A long gap here means the computer was suspended.
    let milestoneMsg = catchUpTimeAway(now).milestoneMsg ?? '';
    // Every pet lives on while Bio Processes are on, on screen or not.
    for (const c of config.companions || []) {
        if (!c || c === active)
            continue;
        milestoneMsg += tickCompanionBio(c, config, now);
    }
    const buddy = active;
    if (!buddy || buddy.isDeepSleep) {
        saveGlobalConfig(config);
        return milestoneMsg.trim() ? { proactiveSpark: false, milestoneMsg: milestoneMsg.trim() } : undefined;
    }
    const elapsedActive = now - (buddy.lastUpdate || now);
    milestoneMsg += tickCompanionBio(buddy, config, now);
    if (elapsedActive <= 0) {
        saveGlobalConfig(config);
        return milestoneMsg.trim() ? { proactiveSpark: false, milestoneMsg: milestoneMsg.trim() } : undefined;
    }
    // Passive well-being rewards
    if (!buddy.isSick && !buddy.isDeepSleep) {
        let passivePoints = 0;
        let passiveXP = 0;
        if (buddy.health >= 80) {
            passivePoints += 5;
            passiveXP += 2;
        }
        if (buddy.happiness >= 80) {
            passivePoints += 5;
            passiveXP += 2;
        }
        if (buddy.health === 100 && buddy.happiness === 100) {
            passivePoints += 5;
            passiveXP += 1;
        }
        const seasonalEvent = getSeasonalEvent();
        const birthdayEvent = getBuddyBirthdayEvent(buddy.hatchedAt);
        let activeMult = (birthdayEvent || seasonalEvent).bonusMultiplier ?? 1;
        // 'Seasonal' title adds an extra 1.1× on top of the event multiplier
        if (config.unlockedTitles?.includes('Seasonal'))
            activeMult *= 1.1;
        // 'Investor' title: +1 passive pt per tick
        if (config.unlockedTitles?.includes('Investor'))
            passivePoints += 1;
        config.globalPoints = (config.globalPoints || 0) + Math.round(passivePoints * activeMult);
        config.lifetimePoints = (config.lifetimePoints || 0) + Math.round(passivePoints * activeMult);
        // 'unkillable' perk: +10% bond XP
        const xpMult = buddy.perks?.includes('unkillable') ? 1.1 : 1.0;
        buddy.bondXP = (buddy.bondXP || 0) + Math.round(passiveXP * xpMult);
        // Bond level-up from passive XP (calls checkBondMilestones for proper milestone firing)
        while (buddy.bondXP >= buddy.bondLevel * 100) {
            const xpNeeded = buddy.bondLevel * 100;
            buddy.bondLevel++;
            buddy.bondXP -= xpNeeded;
            milestoneMsg += checkBondMilestones(buddy, config);
        }
    }
    // Proactive spark: base 3%, rises to 20% when in need
    const inNeed = buddy.hunger >= 70 || buddy.happiness < 40 || buddy.health < 50 || (buddy.poopCount || 0) >= 2;
    const sparkChance = inNeed ? 0.20 : 0.03;
    const proactiveSpark = !buddy.isDeepSleep && Math.random() < sparkChance;
    if (config.globalPoints >= 50000 && !config.unlockedShopItems?.includes('moth-egg')) {
        if (!config.unlockedShopItems)
            config.unlockedShopItems = [];
        config.unlockedShopItems.push('moth-egg');
    }
    if ((config.unlockedHats?.length || 0) >= 5 && !config.unlockedShopItems?.includes('wardrobe')) {
        if (!config.unlockedShopItems)
            config.unlockedShopItems = [];
        config.unlockedShopItems.push('wardrobe');
    }
    saveGlobalConfig(config);
    return {
        proactiveSpark,
        hunger: buddy.hunger,
        happiness: buddy.happiness,
        health: buddy.health,
        poopCount: buddy.poopCount,
        milestoneMsg: milestoneMsg.trim() || undefined,
    };
}
/**
 * Apply elapsed bio time to one companion: age, digestion, hunger, mood,
 * sickness, health and deep sleep. Self-care, caretakers and the Sanitation
 * Subroutine soften it. Rewards and bond XP are handled by the caller for the
 * on-screen pet only. Returns any milestone text. Does not save. `calm` rules out
 * new sickness, which is left to luck.
 */
export function tickCompanionBio(buddy, config, now = Date.now(), calm = false) {
    if (buddy.isDeepSleep)
        return '';
    let last = buddy.lastUpdate || now;
    if (now <= last) {
        buddy.lastUpdate = now;
        return '';
    }
    // Each step sees the hunger, messes and cover of its own moment. Applying a
    // whole night at once would charge health loss for hours before the pet was
    // starving, or drop the protection of a caretaker that ran out at dawn.
    const replaying = now - last > REPLAY_STEP_MS;
    let milestoneMsg = '';
    while (last < now && !buddy.isDeepSleep) {
        const step = Math.min(now, last + REPLAY_STEP_MS);
        milestoneMsg += tickBioStep(buddy, config, step, step - last, replaying || calm);
        last = step;
    }
    buddy.lastUpdate = now;
    return milestoneMsg;
}
function tickBioStep(buddy, config, now, elapsed, replaying) {
    let milestoneMsg = '';
    const cover = careCoverage(buddy, config, now);
    const tidy = cover !== null || hasSanitation(config);
    // Age tracking + age milestones
    buddy.ageMs = (buddy.ageMs || 0) + elapsed;
    milestoneMsg += checkAgeMilestones(buddy, config);
    // Digestion queue → poop spawning (a covered or sanitised pet cleans up)
    if (buddy.digestionQueue && buddy.digestionQueue.length > 0) {
        buddy.digestionQueue = buddy.digestionQueue.filter((timestamp) => {
            if (now >= timestamp) {
                if (!tidy)
                    buddy.poopCount = (buddy.poopCount || 0) + 1;
                return false;
            }
            return true;
        });
    }
    if (tidy)
        buddy.poopCount = 0;
    if (cover === 'caretaker')
        buddy.isSick = false;
    // Hunger: +1 unit per 20 min (10 min × BIO_SLOWDOWN; robots/shinies: 22 min; Silicon title: 10% slower; Glutton Warden: 5% slower)
    const siliconSlowed = config.unlockedTitles?.includes('Silicon') ? 1.1 : 1.0;
    const glutWarden = config.unlockedTitles?.includes('Glutton Warden') ? 1.053 : 1.0; // ~5% slower
    const speciesSlowed = (buddy.species === 'robot' || buddy.shiny) ? 1.1 : 1.0;
    const hungerIntervalMs = 1000 * 60 * 10 * BIO_SLOWDOWN * speciesSlowed * siliconSlowed * glutWarden;
    const prevHunger = buddy.hunger || 0;
    buddy.hunger = Math.min(100, prevHunger + elapsed / hungerIntervalMs);
    if (cover === 'caretaker')
        buddy.hunger = prevHunger;
    else if (cover === 'self')
        buddy.hunger = Math.min(buddy.hunger, Math.max(prevHunger, SELF_CARE_HUNGER_CAP));
    // Track critical hunger event (first tick hunger reaches 100)
    if (prevHunger < 100 && buddy.hunger >= 100) {
        buddy.criticalHungerEvents = (buddy.criticalHungerEvents || 0) + 1;
    }
    // Happiness: -1 per 16 min, dirty/sick → 8 min (× BIO_SLOWDOWN); Beloved title: +1 per tick
    const prevHappiness = buddy.happiness ?? 100;
    const moodIntervalMs = ((buddy.poopCount || 0) > 0 || buddy.isSick ? (1000 * 60 * 4) : (1000 * 60 * 8)) * BIO_SLOWDOWN;
    buddy.happiness = Math.max(0, prevHappiness - elapsed / moodIntervalMs);
    if (cover === 'caretaker')
        buddy.happiness = prevHappiness;
    else if (cover === 'self')
        buddy.happiness = Math.max(buddy.happiness, Math.min(prevHappiness, SELF_CARE_MOOD_FLOOR));
    if (config.unlockedTitles?.includes('Beloved')) {
        buddy.happiness = Math.min(100, buddy.happiness + elapsed / BIO_TICK_MS);
    }
    // No new sickness starts while the player had no way to see or treat it.
    if (!replaying && cover === null && !buddy.isSick && (buddy.poopCount || 0) > 0 && Math.random() < 0.03)
        buddy.isSick = true;
    // Health: -1 per 10 min (× BIO_SLOWDOWN) when starving/sick/filthy; +1 per 5 min when well
    // 'resilient' perk: health decay is 15% slower. Covered pets never lose health.
    const resilientMult = buddy.perks?.includes('resilient') ? (1 / 0.85) : 1.0;
    const shouldDecayHealth = buddy.hunger >= 100 || buddy.isSick || (buddy.poopCount || 0) >= 3;
    const prevHealth = buddy.health ?? 100;
    if (shouldDecayHealth && cover === null) {
        buddy.health = Math.max(0, prevHealth - elapsed / (1000 * 60 * 5 * BIO_SLOWDOWN * resilientMult));
    }
    else if (!shouldDecayHealth || cover === 'caretaker') {
        buddy.health = Math.min(100, prevHealth + elapsed / (1000 * 60 * 5));
    }
    // Deep sleep trigger — track critical health event before flipping state
    if (prevHealth > 0 && buddy.health <= 0 && !buddy.isDeepSleep) {
        buddy.criticalHealthEvents = (buddy.criticalHealthEvents || 0) + 1;
        buddy.isDeepSleep = true;
        buddy.deepSleepCount = (buddy.deepSleepCount || 0) + 1;
    }
    return milestoneMsg;
}
