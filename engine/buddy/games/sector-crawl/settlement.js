import { getGlobalConfig, saveTogether } from '../../../utils/config.js';
import { addPositiveInteraction, checkFriendshipMilestones } from '../../../utils/friendship.js';
import { saveMemory } from '../../../utils/important-memories.js';
import { getPetContext, savePetContext } from '../../../utils/pet-context.js';
import { awardSocialMilestones, updateHighScore } from '../../achievements.js';
import { collectedPets } from '../../meadow.js';
import { playBuddy } from '../../rewards.js';
import { getCompanion } from '../../roster.js';
import { BADGE_IDS, sectorCrawlRecord } from '../../sectorCrawlRecord.js';
import { ENEMIES, expeditionScore, finalHaul } from './balance.js';
import { arcsMet, hex } from './engine.js';
/**
 * Pays a finished run once. Everything it earns is written in one save together
 * with a receipt, so a crash, a retry or a second window can never pay it again,
 * and a failed save leaves nothing half done.
 */
const KEEP_RECEIPTS = 60;
const KEEP_JOURNAL = 12;
const KEEP_DAILIES = 30;
const DAILY_BONUS = 25;
export const today = () => new Date().toISOString().slice(0, 10);
/** What a run sends home: its Overflow Deep part is for the record only. */
const receipt = (run) => `${run.id}:${run.mode === 'endless' ? 'deep' : 'story'}`;
/** Badges this run adds. `record` has this run's stories in it, `pages` is what its pet has found in all. */
export function earnedBadges(run, record, pages) {
    const out = run.outcome === 'cleared' || run.outcome === 'extracted';
    const earned = {
        archivist: pages >= 3,
        ghost: run.tally.hacks >= 3 && run.tally.failedHacks === 0,
        sentinel: run.bosses.includes('sentinel'),
        witness: run.bosses.includes('unallocated'),
        stumble: run.tally.stumbles >= 8,
        lastbyte: out && run.hp <= 3,
        pacifist: run.outcome === 'extracted' && run.kills === 0,
        nobackup: run.outcome === 'cleared' && !run.saves.rescue && !run.saves.reboot,
        baremetal: run.bosses.length > 0 && run.tally.bareBoss,
        static: run.tally.staticKills >= 3,
        firstgen: (record.arcs.prototype?.met ?? 0) >= 4,
        perfect: run.tally.cleanActs > 0,
    };
    return BADGE_IDS.filter(id => earned[id] && !record.badges[id]);
}
export function outcomeLine(run) {
    const haul = finalHaul(run.outcome, run.banked, run.atRisk).toLocaleString('en-US');
    const { name } = run.pet;
    switch (run.outcome) {
        case 'cleared': return `${name} reached the bottom of the Kernel and came home with ${haul} shards.`;
        case 'extracted': return run.mode === 'endless' ? `${name} climbed out of Overflow Deep from sector ${hex(run.floor.number)}.` : `${name} got out of sector ${hex(run.floor.number)} with ${haul} shards.`;
        case 'lost': return run.mode === 'endless' ? `Overflow Deep closed over sector ${hex(run.floor.number)}. ${name} is home safe.` : `Signal lost in sector ${hex(run.floor.number)}. ${haul} shards were safe.`;
        default: return `${name} came home early from sector ${hex(run.floor.number)} with ${haul} shards.`;
    }
}
/** The one moment of a run worth keeping, biggest first. First times are kept for good. */
function keepsake(run, firsts, deepest) {
    const isNew = (kind) => !firsts.includes(kind);
    const { name } = run.pet;
    if (run.outcome === 'cleared' && isNew('clear')) {
        return { kind: 'clear', first: 'clear', type: 'milestone', title: 'The bottom of the Kernel', summary: `${name} beat THE_UNALLOCATED, found out what it was, and came home.` };
    }
    const friend = run.saves.rescuer;
    if (friend && isNew('rescue')) {
        return {
            kind: 'rescue', first: 'rescue', type: 'milestone', title: `${friend.name} jumped in`,
            summary: `In sector ${hex(run.floor.number)}, ${friend.name} stepped in front of a hit meant for ${name}.`,
            participants: [name, friend.name], participantIds: [run.pet.id, friend.id],
        };
    }
    const boss = [...run.bosses].reverse().find(b => isNew(b));
    if (boss)
        return { kind: boss, first: boss, type: 'milestone', title: `Beat ${ENEMIES[boss].name}`, summary: `${name} beat ${ENEMIES[boss].name} in Sector Crawl for the first time.` };
    if ((run.outcome === 'extracted' || run.outcome === 'cleared') && run.hp <= 3) {
        return { kind: 'close', type: 'expedition', title: 'Out by a whisker', summary: `${name} reached the beacon in sector ${hex(run.floor.number)} with ${run.hp} HP left.` };
    }
    if (deepest) {
        return { kind: 'deepest', type: 'expedition', title: `Sector ${hex(run.floor.number)}`, summary: `${name} went deeper into Overflow Deep than anyone before.` };
    }
    return undefined;
}
export function settleRun(run) {
    const deep = run.mode === 'endless';
    const key = receipt(run);
    const outcome = run.outcome ?? 'left';
    const score = expeditionScore({ ...run, outcome });
    const result = {
        saved: true, repeat: false, score, haul: finalHaul(outcome, run.banked, run.atRisk), best: false, reward: '', milestones: [], badges: [], pages: [],
    };
    let moment;
    const { saved } = saveTogether(() => {
        const cfg = getGlobalConfig();
        const record = sectorCrawlRecord(cfg);
        if (record.settled.includes(key)) {
            result.repeat = true;
            return;
        }
        const pet = collectedPets(cfg).find(c => c.id === run.pet.id) ?? getCompanion();
        const id = pet?.id ?? 'none';
        const mine = record.pets[id] ?? { pages: 0, firsts: [], journal: [] };
        if (deep) {
            result.best = run.floor.number > record.deepest;
            record.deepest = Math.max(record.deepest, run.floor.number);
        }
        else {
            const high = updateHighScore('sectorcrawl', score);
            if (high.milestoneMsg)
                result.milestones.push(high.milestoneMsg.trim());
            result.best = high.isNewHighScore;
            const pay = playBuddy({ game: 'sectorcrawl', score, finished: outcome === 'cleared', newHighScore: high.isNewHighScore }, pet);
            result.reward = pay.msg;
            if (pay.milestone)
                result.milestones.push(pay.milestone);
            record.runs++;
            if (run.daily)
                settleDaily(run, run.daily.date, score, record, cfg, result);
        }
        const pages = run.lore.filter(p => !record.lore.includes(p));
        record.lore = [...record.lore, ...pages];
        for (const arc of arcsMet(run).filter(a => !run.filed?.arcs.includes(a))) {
            record.arcs = { ...record.arcs, [arc]: { met: (record.arcs[arc]?.met ?? 0) + 1, choice: run.choices[arc] } };
        }
        result.pages = pages;
        result.badges = earnedBadges(run, record, mine.pages + pages.length);
        for (const badge of result.badges)
            record.badges = { ...record.badges, [badge]: Date.now() };
        moment = keepsake(run, mine.firsts, deep && result.best);
        // Every boss beaten counts as seen, also the ones that did not make the memory.
        const firsts = [...new Set([...mine.firsts, ...run.bosses, ...(moment?.first ? [moment.first] : []), ...(outcome === 'cleared' ? ['clear'] : [])])];
        record.pets = {
            ...record.pets,
            [id]: { pages: mine.pages + pages.length, firsts, journal: [...mine.journal, { at: Date.now(), line: outcomeLine({ ...run, outcome }) }].slice(-KEEP_JOURNAL) },
        };
        if (run.shared && !deep && pet?.id && run.shared.id !== pet.id && collectedPets(cfg).some(c => c.id === run.shared.id)) {
            const said = checkFriendshipMilestones(addPositiveInteraction(pet.id, run.shared.id, 1));
            if (said)
                result.milestones.push(said);
        }
        const social = awardSocialMilestones();
        if (social)
            result.milestones.push(social);
        record.settled = [...record.settled, key].slice(-KEEP_RECEIPTS);
        cfg.sectorCrawl = record;
    });
    if (!saved)
        return { ...result, saved: false, best: false, reward: '', milestones: [], badges: [], pages: [] };
    if (!result.repeat)
        afterwards(run, key, moment, result);
    return result;
}
function settleDaily(run, date, score, record, cfg, result) {
    const best = Math.max(score, record.dailies.find(d => d.date === date)?.score ?? 0);
    record.dailies = [...record.dailies.filter(d => d.date !== date), { date, score: best }].sort((a, b) => a.date.localeCompare(b.date)).slice(-KEEP_DAILIES);
    const out = run.outcome === 'cleared' || run.outcome === 'extracted';
    // Dates only move forward, so an old paused daily cannot be paid after a newer one.
    if (!out || date <= (record.dailyPaid ?? ''))
        return;
    record.dailyPaid = date;
    cfg.globalPoints = (cfg.globalPoints || 0) + DAILY_BONUS;
    cfg.lifetimePoints = (cfg.lifetimePoints || 0) + DAILY_BONUS;
    result.milestones.push(`First daily run of the day: +${DAILY_BONUS} pts.`);
}
/** The small files next to the save. Losing one costs a memory, never a reward. */
function afterwards(run, key, moment, result) {
    const { id } = run.pet;
    if (!id)
        return;
    try {
        const context = getPetContext(id);
        context.lastPlayed = Date.now();
        context.lastInteraction = Date.now();
        savePetContext(context);
        if (!moment)
            return;
        const { kind, first: _, ...memory } = moment;
        const entry = { ...memory, timestamp: Date.now(), tags: ['sector-crawl'], dedupeKey: `sector-crawl:${key}:${kind}` };
        saveMemory(id, entry);
        if (run.saves.rescuer && kind === 'rescue')
            saveMemory(run.saves.rescuer.id, entry);
        result.memory = moment.title;
    }
    catch (err) {
        console.error('[SectorCrawl] Could not save the memory:', err);
    }
}
