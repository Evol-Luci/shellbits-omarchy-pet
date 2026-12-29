import { getGlobalConfig, saveGlobalConfig } from './config.js';
// Thresholds for each friendship level
export const LEVEL_THRESHOLDS = {
    acquaintance: 3,
    friend: 10,
    bestFriends: 25,
};
const LEVEL_ORDER = ['acquaintance', 'friend', 'bestFriends'];
const rank = (level) => (level ? LEVEL_ORDER.indexOf(level) : -1);
function sortedIds(a, b) {
    return a < b ? [a, b] : [b, a];
}
function levelForScore(score) {
    if (score >= LEVEL_THRESHOLDS.bestFriends)
        return 'bestFriends';
    if (score >= LEVEL_THRESHOLDS.friend)
        return 'friend';
    if (score >= LEVEL_THRESHOLDS.acquaintance)
        return 'acquaintance';
    return 'acquaintance';
}
export function getFriendship(idA, idB) {
    const config = getGlobalConfig();
    const key = sortedIds(idA, idB);
    return (config.friendships || []).find((f) => f.ids[0] === key[0] && f.ids[1] === key[1]);
}
export function getOrCreateFriendship(idA, idB) {
    const existing = getFriendship(idA, idB);
    if (existing)
        return existing;
    const record = {
        ids: sortedIds(idA, idB),
        level: 'acquaintance',
        positiveInteractions: 0,
        lastInteraction: Date.now(),
        playdatesShared: 0,
        dmExchanges: 0,
    };
    const config = getGlobalConfig();
    if (!config.friendships)
        config.friendships = [];
    config.friendships.push(record);
    saveGlobalConfig(config);
    return record;
}
export function addPositiveInteraction(idA, idB, amount, shared = {}) {
    const config = getGlobalConfig();
    if (!config.friendships)
        config.friendships = [];
    const key = sortedIds(idA, idB);
    let record = config.friendships.find((f) => f.ids[0] === key[0] && f.ids[1] === key[1]);
    if (!record) {
        record = {
            ids: key,
            level: 'acquaintance',
            positiveInteractions: 0,
            lastInteraction: Date.now(),
            playdatesShared: 0,
            dmExchanges: 0,
        };
        config.friendships.push(record);
    }
    record.positiveInteractions += amount;
    record.lastInteraction = Date.now();
    record.playdatesShared = (record.playdatesShared ?? 0) + (shared.playdates ?? 0);
    record.dmExchanges = (record.dmExchanges ?? 0) + (shared.dms ?? 0);
    // Looking back on memories can lift a level early; time together never lowers it.
    const earned = levelForScore(record.positiveInteractions);
    if (rank(earned) > rank(record.level))
        record.level = earned;
    saveGlobalConfig(config);
    return record;
}
export function getFriendsOf(companionId, minLevel) {
    const config = getGlobalConfig();
    const all = (config.friendships || []).filter((f) => f.ids.includes(companionId));
    if (!minLevel)
        return all;
    const minIdx = LEVEL_ORDER.indexOf(minLevel);
    return all.filter((f) => LEVEL_ORDER.indexOf(f.level) >= minIdx);
}
/** Announces a new friendship level once, and pairs up best friends. */
export function checkFriendshipMilestones(given) {
    const config = getGlobalConfig();
    const record = getFriendship(given.ids[0], given.ids[1]) ?? given;
    const { ids, level } = record;
    if (rank(level) <= Math.max(rank('acquaintance'), rank(record.announcedLevel)))
        return '';
    const companions = config.companions || [];
    const compA = companions.find(c => c.id === ids[0]);
    const compB = companions.find(c => c.id === ids[1]);
    if (!compA || !compB)
        return '';
    let msg = '';
    record.announcedLevel = level;
    if (level === 'friend') {
        msg += `${compA.name} and ${compB.name} are now FRIENDS!`;
    }
    if (level === 'bestFriends') {
        msg += `★ BEST FRIENDS! ${compA.name} and ${compB.name} have become best friends!`;
        // Each companion may have only one best friend — assign only if they don't have one
        if (!compA.bestFriendId) {
            compA.bestFriendId = compB.id;
        }
        if (!compB.bestFriendId) {
            compB.bestFriendId = compA.id;
        }
    }
    saveGlobalConfig(config);
    return msg;
}
export const FRIENDSHIP_LABELS = {
    new: 'Just met',
    acquaintance: 'Acquaintance',
    friend: 'Friend',
    bestFriends: 'Best friends',
};
/** Where a pet stands with another one, and how far the next level is. */
export function friendshipProgress(companionId, otherId) {
    const record = getFriendship(companionId, otherId);
    const score = record ? getPersonalScore(record, companionId) : 0;
    const reached = Math.max(rank(record?.level), 0);
    const stage = reached === 0 && score < LEVEL_THRESHOLDS.acquaintance ? 'new' : LEVEL_ORDER[reached];
    const nextLevel = stage === 'new' ? 'acquaintance' : LEVEL_ORDER[reached + 1];
    const from = stage === 'new' ? 0 : LEVEL_THRESHOLDS[stage];
    const nextAt = nextLevel ? LEVEL_THRESHOLDS[nextLevel] : null;
    const percent = nextAt === null ? 100 : Math.max(0, Math.min(100, Math.round(((score - from) / (nextAt - from)) * 100)));
    return { stage, score, nextAt, percent, record };
}
// ── Asymmetric enrichment ─────────────────────────────────────────────────────
// Returns the personal interaction score for a specific companion in the pair
export function getPersonalScore(record, companionId) {
    const isA = record.ids[0] === companionId;
    const enrichment = isA ? (record.enrichmentA ?? 0) : (record.enrichmentB ?? 0);
    return record.positiveInteractions + enrichment;
}
// Returns the level from this companion's personal perspective (enrichment-adjusted)
export function getPersonalLevel(record, companionId) {
    return levelForScore(getPersonalScore(record, companionId));
}
// Adds enrichment only to the enriching companion's side — does NOT change shared positiveInteractions
export function addPersonalEnrichment(enricherId, otherId, amount) {
    const config = getGlobalConfig();
    if (!config.friendships)
        config.friendships = [];
    const key = sortedIds(enricherId, otherId);
    let record = config.friendships.find((f) => f.ids[0] === key[0] && f.ids[1] === key[1]);
    if (!record) {
        record = {
            ids: key,
            level: 'acquaintance',
            positiveInteractions: 0,
            lastInteraction: Date.now(),
            playdatesShared: 0,
            dmExchanges: 0,
        };
        config.friendships.push(record);
    }
    const isA = key[0] === enricherId;
    const prevLevel = getPersonalLevel(record, enricherId);
    if (isA) {
        record.enrichmentA = (record.enrichmentA ?? 0) + amount;
    }
    else {
        record.enrichmentB = (record.enrichmentB ?? 0) + amount;
    }
    const newLevel = getPersonalLevel(record, enricherId);
    record.lastInteraction = Date.now();
    // Upgrade the shared level too if personal level exceeds it
    if (LEVEL_ORDER.indexOf(newLevel) > LEVEL_ORDER.indexOf(record.level)) {
        record.level = newLevel;
    }
    saveGlobalConfig(config);
    return { record, levelChanged: newLevel !== prevLevel, newLevel };
}
export function removeFriendshipsForCompanion(companionId) {
    const config = getGlobalConfig();
    if (!config.friendships)
        return;
    // Remove all friendships involving this companion
    config.friendships = config.friendships.filter((f) => !f.ids.includes(companionId));
    // Clear bestFriendId on any companion that pointed to this one
    for (const c of config.companions) {
        if (c.bestFriendId === companionId) {
            c.bestFriendId = undefined;
        }
    }
    saveGlobalConfig(config);
}
