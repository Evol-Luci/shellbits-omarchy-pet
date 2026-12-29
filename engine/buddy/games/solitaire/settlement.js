import { getGlobalConfig, saveGlobalConfig, saveTogether } from '../../../utils/config.js';
import { updateHighScore, updateHighScoreTime } from '../../achievements.js';
import { playBuddy } from '../../rewards.js';
import { SOLITAIRE_BADGES, SOLITAIRE_BADGE_IDS, solitaireRecord } from '../../solitaireRecord.js';
import { clearDeal } from './persistence.js';
import { cardsHome, isCleared } from './rules.js';
const QUICK_MS = 3 * 60_000;
function earnedBadges(deal) {
    const earned = {
        three: deal.draw === 3,
        quick: deal.elapsedMs < QUICK_MS,
        notakebacks: deal.undos + deal.hints + deal.restarts === 0,
        second: deal.restarts > 0,
    };
    return SOLITAIRE_BADGE_IDS.filter(id => earned[id]);
}
/**
 * Ends a deal for good: counts a clear, its time and badges in one save, and
 * remembers the deal so it cannot end twice. The points themselves are paid by
 * the arcade's end screen, unless `payNow` says there will be none.
 */
export function settleDeal(deal, table, payNow = false) {
    const cleared = isCleared(table);
    const home = cardsHome(table);
    const news = [];
    let reward = '';
    const { saved } = saveTogether(() => {
        const config = getGlobalConfig();
        const record = solitaireRecord(config);
        if (record.lastPaid === deal.id)
            return;
        const badges = { ...record.badges };
        if (cleared) {
            const { milestoneMsg } = updateHighScore('solitaire', (config.highScores?.solitaire ?? 0) + 1);
            if (milestoneMsg)
                news.push(milestoneMsg.trim());
            updateHighScoreTime('solitaire', deal.elapsedMs);
            for (const id of earnedBadges(deal).filter(b => !badges[b])) {
                badges[id] = Date.now();
                news.push(`★ Badge: ${SOLITAIRE_BADGES[id].name}`);
            }
        }
        if (payNow) {
            const pay = playBuddy({ game: 'solitaire', score: home, finished: cleared });
            reward = home ? pay.msg.trim().split('\n').at(-1) : '';
            if (pay.milestone)
                news.push(pay.milestone);
        }
        config.solitaire = { ...record, badges, lastPaid: deal.id };
        saveGlobalConfig(config);
    });
    if (!saved)
        return { saved, cleared, cardsHome: home, news: '', reward: '' };
    clearDeal();
    return { saved, cleared, cardsHome: home, news: news.join(' | '), reward };
}
