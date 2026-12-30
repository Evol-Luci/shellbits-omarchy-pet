/**
 * Joins what the games remember on a phone and on the PC. The merge of the
 * save (utils/configMerge.ts) keeps the higher of two scores, which is wrong
 * for wins that were counted on both, and it cannot join lists without ids.
 */
import { checkBytestackProgress, checkWormBetCounts, updateHighScore } from '../buddy/achievements.js';
import { sectorCrawlRecord } from '../buddy/sectorCrawlRecord.js';
import { solitaireRecord } from '../buddy/solitaireRecord.js';
import { solvedPuzzles } from '../buddy/sokobanRecord.js';
const KEEP_RECEIPTS = 60;
const KEEP_JOURNAL = 12;
const KEEP_DAILIES = 30;
/** High scores that count wins, of games that can be played on both sides. */
const WIN_COUNTS = ['mastermind', 'hangman', 'bitcipher', 'blackjack', 'slots', 'battleship'];
const winsOf = (save, game) => Math.max(save.winCounts?.[game] ?? 0, save.highScores?.[game] ?? 0);
/** Both sides' changes to a count. */
const added = (base = 0, phone = 0, pc = 0) => Math.max(0, pc + phone - base);
const union = (...lists) => [...new Set(lists.flat())];
/** The day each badge was first earned. */
function badges(a, b) {
    const out = { ...a, ...b };
    for (const key of Object.keys(out))
        out[key] = Math.min(a[key] ?? Infinity, b[key] ?? Infinity);
    return out;
}
function mergeCrawl(base, phone, pc) {
    const arcs = { ...pc.arcs };
    for (const [id, mine] of Object.entries(phone.arcs)) {
        const [was, there] = [base.arcs[id]?.met ?? 0, pc.arcs[id]];
        arcs[id] = { met: added(was, mine.met, there?.met), choice: there && mine.met === was ? there.choice : mine.choice };
    }
    const pets = {};
    const none = { pages: 0, firsts: [], journal: [] };
    for (const id of union(Object.keys(pc.pets), Object.keys(phone.pets))) {
        const [b, m, d] = [base.pets[id] ?? none, phone.pets[id] ?? none, pc.pets[id] ?? none];
        const journal = new Map([...d.journal, ...m.journal].map((j) => [`${j.at} ${j.line}`, j]));
        pets[id] = {
            pages: added(b.pages, m.pages, d.pages),
            firsts: union(d.firsts, m.firsts),
            journal: [...journal.values()].sort((x, y) => x.at - y.at).slice(-KEEP_JOURNAL),
        };
    }
    const days = new Map();
    for (const { date, score } of [...pc.dailies, ...phone.dailies])
        days.set(date, Math.max(score, days.get(date) ?? 0));
    const paid = [pc.dailyPaid ?? '', phone.dailyPaid ?? ''].sort()[1];
    return {
        ...pc,
        settled: union(pc.settled, phone.settled).slice(-KEEP_RECEIPTS),
        runs: added(base.runs, phone.runs, pc.runs),
        lore: union(pc.lore, phone.lore),
        arcs,
        badges: badges(pc.badges, phone.badges),
        pets,
        dailies: [...days].map(([date, score]) => ({ date, score })).sort((a, b) => a.date.localeCompare(b.date)).slice(-KEEP_DAILIES),
        ...(paid && { dailyPaid: paid }),
        deepest: Math.max(pc.deepest, phone.deepest),
    };
}
/** Before the merge: a list of puzzles that began on both sides needs one to compare with. */
export function openPuzzleLists(...saves) {
    if (saves.some((save) => save.sokobanBest))
        for (const save of saves)
            solvedPuzzles(save);
}
/** After the merge. Changes only `out`. */
export function mergeGameRecords(out, base, phone, pc) {
    if (phone.solitaire || pc.solitaire) {
        const [b, m, d] = [base, phone, pc].map((save) => solitaireRecord(save));
        out.solitaire = { ...m, ...d, totalClears: added(b.totalClears, m.totalClears, d.totalClears), badges: badges(d.badges, m.badges) };
    }
    if (phone.sectorCrawl || pc.sectorCrawl) {
        out.sectorCrawl = mergeCrawl(sectorCrawlRecord(base), sectorCrawlRecord(phone), sectorCrawlRecord(pc));
    }
    // The high score itself follows in settleCounts, which pays the awards on the way there
    for (const game of WIN_COUNTS) {
        const [b, m, d] = [base, phone, pc].map((save) => winsOf(save, game));
        if (m !== b && d !== b)
            out.winCounts = { ...out.winCounts, [game]: added(b, m, d) };
    }
    // 0 moves means solved before moves were kept, so any number is better
    for (const [level, moves] of Object.entries(out.sokobanBest ?? {})) {
        const known = [moves, phone.sokobanBest?.[level], pc.sokobanBest?.[level]].filter((n) => !!n);
        out.sokobanBest[level] = known.length ? Math.min(...known) : 0;
    }
}
/** Awards for counts that both devices reached only together. Saves, so only for the save in use. */
export function settleCounts(save) {
    return [
        updateHighScore('sokoban', save.sokobanBest ? Object.keys(save.sokobanBest).length : 0),
        updateHighScore('solitaire', solitaireRecord(save).totalClears),
        ...WIN_COUNTS.map((game) => updateHighScore(game, winsOf(save, game))),
    ].map((result) => result.milestoneMsg).join('') + checkBytestackProgress() + checkWormBetCounts(save);
}
