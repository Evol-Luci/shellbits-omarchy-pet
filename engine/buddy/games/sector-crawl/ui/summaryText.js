import { BADGES } from '../../../sectorCrawlRecord.js';
import { LORE } from '../content.js';
import { count } from './text.js';
export const HEADINGS = { cleared: 'EXPEDITION COMPLETE', extracted: 'SAFE AT HOME', lost: 'SIGNAL LOST', left: 'HOME EARLY' };
/** The points and XP of a pay message, which starts with a line about the pet. */
export const payLine = (reward) => reward.trim().split('\n').at(-1).trim();
/** Everything a finished run brought besides points, the best first. */
export function summaryNews(run, result) {
    const titles = result.pages.map(id => LORE.find(p => p.id === id)?.title).filter(Boolean);
    return [
        ...(result.badges.length ? [`★ ${result.badges.length === 1 ? 'Badge' : 'Badges'}: ${result.badges.map(id => BADGES[id].name).join(', ')}`] : []),
        ...result.milestones,
        ...(result.memory ? [`${run.pet.name} will remember this: ${result.memory}`] : []),
        ...(titles.length ? [`${count(titles.length, 'new Codex page')}: ${titles.join(', ')}`] : []),
    ];
}
