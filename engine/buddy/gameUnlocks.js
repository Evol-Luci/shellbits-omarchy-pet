import { collectedPets } from './meadow.js';
const STARTER_GAMES = ['snack', 'typing', 'dance', 'breakout', 'wormtrack'];
export const SECTOR_CRAWL_ANOMALIES = 5;
export const SECTOR_CRAWL_BOND = 8;
export const SECTOR_CRAWL_UNLOCK = `Dismiss ${SECTOR_CRAWL_ANOMALIES} anomalies or reach Bond Level ${SECTOR_CRAWL_BOND} with any companion`;
/**
 * Worked out from the save instead of stored: dismissals only go up, and pets
 * keep their bond level even in the meadow, so it never locks again.
 */
export function isSectorCrawlUnlocked(config) {
    return (config.totalAnomalyDismissals ?? 0) >= SECTOR_CRAWL_ANOMALIES
        || collectedPets(config).some(p => (p.bondLevel ?? 0) >= SECTOR_CRAWL_BOND);
}
const DAY_MS = 86_400_000;
export const MEMORY_UPTIME_DAYS = 7;
export const MEMORY_UNLOCK = `Any companion reaches ${MEMORY_UPTIME_DAYS} days of uptime (Bio on)`;
/** Uptime is `ageMs`: it stands still while Bio is off, in deep sleep and in the meadow. */
export function hasMemoryUptime(companion) {
    return (companion.ageMs || 0) >= MEMORY_UPTIME_DAYS * DAY_MS;
}
/** The unlock text of a locked game, with how far along the player is where that is counted. */
export function unlockHintWithProgress(id, hint, config) {
    if (id !== 'memory')
        return hint;
    // Only pets at home: the ones in the meadow do not age.
    const best = (config.companions ?? []).reduce((top, c) => Math.max(top, c?.ageMs || 0), 0);
    const days = Math.min(MEMORY_UPTIME_DAYS, Math.floor(best / DAY_MS));
    return `${hint}. So far: ${days} of ${MEMORY_UPTIME_DAYS} days`;
}
export const SOLITAIRE_PAIRS = 8;
export const SOLITAIRE_HANDS = 5;
export const SOLITAIRE_UNLOCK = `Match ${SOLITAIRE_PAIRS} pairs in Memory Match or win ${SOLITAIRE_HANDS} hands of Blackjack`;
/** Worked out from the bests, so players who had one of them before the game existed get it too. */
export function isSolitaireUnlocked({ highScores = {} }) {
    return (highScores.memory ?? 0) >= SOLITAIRE_PAIRS || (highScores.blackjack ?? 0) >= SOLITAIRE_HANDS;
}
/**
 * Whether a game is open to play, for the menu, the launcher and the panel.
 * `configKey` is its name in `unlockedGames`.
 */
export function isUnlocked(id, configKey, config) {
    if (id === 'playdate')
        return (config.companions?.length ?? 0) >= 2;
    if (id === 'sectorcrawl')
        return isSectorCrawlUnlocked(config);
    if (id === 'solitaire')
        return isSolitaireUnlocked(config);
    return (config.unlockedGames ?? STARTER_GAMES).includes(configKey);
}
