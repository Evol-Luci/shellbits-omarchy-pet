/** What ByteStack leaves in the save besides its points. */
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { checkBondMilestones, checkBytestackProgress, updateHighScore } from './achievements.js';
import { getCompanion } from './roster.js';
const GOLDEN_RAM_LEVEL = 15;
/** Notes a level when it is reached, so it counts even if the run is never finished. */
export function bookStackLevel(level) {
    const config = getGlobalConfig();
    if (level < 10 || level <= (config.bytestackMaxLevel || 0) && (level < GOLDEN_RAM_LEVEL || config.unlockedShopItems?.includes('golden-ram')))
        return '';
    config.bytestackMaxLevel = Math.max(config.bytestackMaxLevel || 0, level);
    let news = '';
    if (level >= GOLDEN_RAM_LEVEL && !config.unlockedShopItems?.includes('golden-ram')) {
        config.unlockedShopItems = [...(config.unlockedShopItems ?? []), 'golden-ram'];
        news = 'Unlocked GOLDEN RAM in Shop!';
    }
    saveGlobalConfig(config);
    return news;
}
/** Cleared lines also bring the pet closer. */
export function giveLineXP(lines) {
    const config = getGlobalConfig();
    const pet = getCompanion();
    if (!pet)
        return '';
    pet.bondXP = (pet.bondXP || 0) + lines * 2;
    let news = '';
    while (pet.bondXP >= (pet.bondLevel || 1) * 100) {
        pet.bondXP -= (pet.bondLevel || 1) * 100;
        pet.bondLevel = (pet.bondLevel || 1) + 1;
        news += checkBondMilestones(pet, config);
    }
    saveGlobalConfig(config);
    return news;
}
/** The totals and the high score of a run with at least one line. */
export function bookStackRun({ lines, level, score }) {
    const config = getGlobalConfig();
    config.totalLinesCleared = (config.totalLinesCleared || 0) + lines;
    config.byteStackGamesPlayed = (config.byteStackGamesPlayed || 0) + 1;
    config.bytestackMaxLevel = Math.max(config.bytestackMaxLevel || 0, level);
    saveGlobalConfig(config);
    const { milestoneMsg, isNewHighScore } = updateHighScore('bytestack', score);
    return { news: `${milestoneMsg}${checkBytestackProgress()}`, isNewHighScore };
}
