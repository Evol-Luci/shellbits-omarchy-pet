const HOUR = 60 * 60 * 1000;
/**
 * Self-care windows earned by bond level. Tending a pet (feed, clean, heal,
 * pet) starts a window during which it looks after itself. Highest tier first.
 */
export const SELF_CARE_TIERS = [
    { bondLevel: 25, ms: 12 * HOUR },
    { bondLevel: 20, ms: 6 * HOUR },
    { bondLevel: 15, ms: 3 * HOUR },
    { bondLevel: 10, ms: 1 * HOUR },
];
/** Care items sold in the shop. */
export const AUTO_FEEDER_COST = 750;
export const AUTO_FEEDER_MS = 4 * HOUR;
export const CRON_CARETAKER_COST = 3000;
export const CRON_CARETAKER_MS = 8 * HOUR;
export const CRON_CARETAKER_MIN_PETS = 3;
export const SANITATION_COST = 10000;
export const SANITATION_MIN_PETS = 5;
export const SANITATION_MIN_BOND = 15;
/** Buying a timed care item again adds time, up to this far ahead. */
export const CARE_ITEM_MAX_MS = 24 * HOUR;
/** Hunger never rises past this during self-care. */
export const SELF_CARE_HUNGER_CAP = 60;
/** Mood never falls below this during self-care. */
export const SELF_CARE_MOOD_FLOOR = 50;
export function selfCareWindowMs(bondLevel) {
    const level = bondLevel ?? 1;
    for (const tier of SELF_CARE_TIERS)
        if (level >= tier.bondLevel)
            return tier.ms;
    return 0;
}
/** Start (or extend) the pet's self-care window after the player tends it. */
export function markTended(c, now = Date.now()) {
    if (!c)
        return;
    const windowMs = selfCareWindowMs(c.bondLevel);
    if (windowMs <= 0)
        return;
    c.selfCareUntil = Math.max(c.selfCareUntil ?? 0, now + windowMs);
}
/** What, if anything, is looking after this pet right now. A paid caretaker wins. */
export function careCoverage(c, config, now = Date.now()) {
    if ((c.caretakerUntil ?? 0) > now || (config?.caretakerAllUntil ?? 0) > now)
        return 'caretaker';
    if ((c.selfCareUntil ?? 0) > now)
        return 'self';
    return null;
}
/** Remaining ms of each kind of cover, for the UI. */
export function careRemaining(c, config, now = Date.now()) {
    const caretakerUntil = Math.max(c.caretakerUntil ?? 0, config?.caretakerAllUntil ?? 0);
    return {
        selfCareMs: Math.max(0, (c.selfCareUntil ?? 0) - now),
        caretakerMs: Math.max(0, caretakerUntil - now),
    };
}
export function hasSanitation(config) {
    return config?.sanitationSubroutine === true;
}
/** Add `ms` of cover to a timestamp, capped at CARE_ITEM_MAX_MS from now. */
export function extendCover(until, ms, now = Date.now()) {
    return Math.min(Math.max(until ?? 0, now) + ms, now + CARE_ITEM_MAX_MS);
}
