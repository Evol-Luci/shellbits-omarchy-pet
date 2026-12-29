import { getGlobalConfig, saveGlobalConfig, withConfigLock } from './config.js';
import { getSeasonalEvent } from './events.js';
import { saveRacePlayback, pruneRaceData } from './race-data.js';
import { checkWormBetMilestones } from '../buddy/achievements.js';
/** What the average bet gives back per point staked, before title bonuses. */
export const TARGET_RETURN = 0.9;
const PRICE_RUNS = 400;
const MIN_ODDS = 1.05;
const MAX_ODDS = 50;
/** Small seeded generator, so the arcade and the daemon always price a field the same. */
function seededRandom(seed) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++)
        h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    return () => {
        h = (h + 0x6d2b79f5) | 0;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const fieldKey = (field) => field.map(w => `${w.id}:${w.speed}:${w.stamina}:${w.luck}:${w.rider}`).join('|');
const chanceCache = new Map();
/** Chance of each worm finishing 1st, 2nd and 3rd, from running the real race many times. */
export function finishChances(competitors, runs = PRICE_RUNS) {
    const field = [...competitors].sort((a, b) => (a.id < b.id ? -1 : 1));
    const key = `${runs}#${fieldKey(field)}`;
    const cached = chanceCache.get(key);
    if (cached)
        return cached;
    const random = seededRandom(key);
    const counts = new Map(field.map(w => [w.id, [0, 0, 0]]));
    for (let i = 0; i < runs; i++) {
        const { results } = simulateRace(field, random, false);
        results.slice(0, 3).forEach((id, rank) => { counts.get(id)[rank] += 1; });
    }
    for (const c of counts.values())
        for (let r = 0; r < 3; r++)
            c[r] /= runs;
    if (chanceCache.size > 60)
        chanceCache.clear();
    chanceCache.set(key, counts);
    return counts;
}
/** Win multiplier for a worm: 1st pays these odds, 2nd returns the stake, 3rd half of it. */
export function calculateOdds(worm, competitors) {
    const [first, second, third] = finishChances(competitors).get(worm.id) ?? [0, 0, 0];
    // Half a run is added so a worm that never won a trial still gets finite odds.
    const odds = (TARGET_RETURN - second - third / 2) / Math.max(first, 0.5 / PRICE_RUNS);
    return Number(Math.max(MIN_ODDS, Math.min(MAX_ODDS, odds)).toFixed(2));
}
/** Of a few random fields, takes the most open one, so races are not foregone. */
function pickField(worms) {
    let best = [];
    let bestTop = Infinity;
    for (let i = 0; i < 6; i++) {
        const field = [...worms].sort(() => Math.random() - 0.5).slice(0, 5);
        const top = Math.max(...[...finishChances(field, 80).values()].map(c => c[0]));
        if (top < bestTop) {
            best = field;
            bestTop = top;
        }
    }
    return best;
}
const WORM_NAMES = ["Slimy Pete", "Dirt Dasher", "The Flea's Knees", "Wiggle Warrior", "Earthshaker", "Mud Glider", "Squirmy Sam", "Fast Noodles", "String Bean", "Lightning Bug", "Gravel Gobbler"];
// Single-char geometric symbols — predictable 1-cell terminal width, no emoji variation selectors
// ▲▼ = speed bonus, ●■ = stamina bonus, ◆★ = mixed bonus, ◉ = neutral
const RIDERS = ["▲", "▼", "●", "■", "◆", "★", "◉"];
const FINISH = 100;
const FORM_SPREAD = 0.8; // up to 40% faster or slower on the day
const MAX_FRAMES = 3000; // safety cap against infinite loops
/**
 * Deterministic frame-by-frame physics simulation.
 * Returns full playback frames and the finish order.
 *
 * Step per tick:  (speed * 0.01) + (luck * rand * 0.01)
 * Fatigue:        stamina reduces the step by up to 30% in the second half (pos > 50).
 *                 Low stamina worms fade; high stamina worms hold their pace.
 * Form:           each worm has a good or a bad day, so the best stats win often, not always.
 */
export function simulateRace(competitors, random = Math.random, keepFrames = true) {
    const positions = competitors.map(() => 0);
    const form = competitors.map(() => 1 + (random() - 0.5) * FORM_SPREAD);
    const finishedOrder = [];
    const finishedSet = new Set();
    const frames = [];
    let tick = 0;
    while (finishedOrder.length < competitors.length && tick < MAX_FRAMES) {
        competitors.forEach((worm, i) => {
            if (finishedSet.has(i))
                return;
            let speedBonus = 0;
            let staminaBonus = 0;
            if (worm.rider === '▲' || worm.rider === '▼')
                speedBonus = 5;
            if (worm.rider === '●' || worm.rider === '■')
                staminaBonus = 5;
            if (worm.rider === '◆' || worm.rider === '★')
                staminaBonus = 2; // mixed
            const effectiveStamina = worm.stamina + staminaBonus;
            const effectiveSpeed = worm.speed + speedBonus;
            const fatigue = positions[i] > 50 ? 0.5 + effectiveStamina / 200 : 1.0;
            let step = (effectiveSpeed * 0.01 + worm.luck * random() * 0.01) * fatigue * form[i];
            // Dynamic variance
            const variance = random();
            if (variance < 0.02)
                step = 0; // stumble (2% chance)
            else if (variance > 0.98)
                step *= 2; // burst (2% chance)
            positions[i] = Math.min(FINISH, positions[i] + step);
            if (positions[i] >= FINISH) {
                finishedSet.add(i);
                finishedOrder.push(worm.id);
            }
        });
        if (keepFrames)
            frames.push([...positions]);
        tick++;
    }
    return { frames, results: finishedOrder };
}
function generateWorm(nameOverride) {
    return {
        id: 'w_' + Math.random().toString(36).substr(2, 9),
        name: nameOverride || (WORM_NAMES[Math.floor(Math.random() * WORM_NAMES.length)] + " " + Math.floor(Math.random() * 100)),
        speed: 40 + Math.floor(Math.random() * 50),
        stamina: 40 + Math.floor(Math.random() * 50),
        luck: 10 + Math.floor(Math.random() * 80),
        wins: 0,
        races: 0,
        rider: RIDERS[Math.floor(Math.random() * RIDERS.length)],
    };
}
function generateSeason(currentSeason) {
    const worms = Array.from({ length: 8 }, (_, i) => generateWorm(`#${i + 1} ` + WORM_NAMES[Math.floor(Math.random() * WORM_NAMES.length)]));
    return { seasonId: currentSeason, worms, schedule: [], activeBets: [], lifetimeEarnings: 0, recentBetResults: [], hallOfFame: [] };
}
export function initRacingConfig(config) {
    const currentSeason = getSeasonalEvent()?.name || 'standard';
    if (!config.wormRacing) {
        config.wormRacing = generateSeason(currentSeason);
    }
    else {
        // Ensure existing worms have numbers
        config.wormRacing.worms.forEach((w, i) => {
            if (!/^#\d+/.test(w.name)) {
                w.name = `#${i + 1} ` + w.name;
            }
        });
    }
}
let isRollingOver = false;
export async function autoResolveRaces() {
    const config = getGlobalConfig();
    if (!config.wormRacing)
        return;
    const rc = config.wormRacing;
    const currentSeason = getSeasonalEvent()?.name || 'standard';
    // 1. Season rollover
    if (rc.seasonId !== currentSeason && !isRollingOver) {
        isRollingOver = true;
        try {
            const sortedWorms = [...rc.worms].sort((a, b) => b.wins - a.wins);
            const topWorms = sortedWorms.slice(0, 3);
            const retiredWorms = sortedWorms.slice(3).filter(w => w.wins > 0);
            const existingNames = topWorms.map(w => w.name.replace(/^#\d+\s+/, ''));
            let newNames = [];
            try {
                const { generateWormNames } = await import('../ai/ollama.js');
                newNames = await generateWormNames(5, existingNames);
            }
            catch (e) {
                newNames = Array.from({ length: 5 }, () => WORM_NAMES[Math.floor(Math.random() * WORM_NAMES.length)]);
            }
            // The arcade or daemon may have rolled the season over while we waited.
            getGlobalConfig();
            if (rc.seasonId === currentSeason)
                return;
            rc.hallOfFame = [...(rc.hallOfFame || []), ...retiredWorms].slice(-20); // Keep max 20
            const newWorms = newNames.map((name, i) => generateWorm(`#${i + 4} ${name}`));
            topWorms.forEach((w, i) => { w.name = `#${i + 1} ` + w.name.replace(/^#\d+\s+/, ''); });
            pruneRaceData([]);
            rc.seasonId = currentSeason;
            rc.worms = [...topWorms, ...newWorms];
            rc.schedule = [];
            rc.activeBets = [];
            saveGlobalConfig(config);
        }
        finally {
            isRollingOver = false;
        }
        return;
    }
    if (isRollingOver)
        return;
    // Locked so the daemon and the arcade can never both pay the same bet.
    withConfigLock(resolveDueRaces);
}
function resolveDueRaces() {
    const config = getGlobalConfig();
    const rc = config.wormRacing;
    let modified = false;
    const now = Date.now();
    // 2. Generate schedule if all races are completed
    const pendingRaces = rc.schedule.filter(r => r.status === 'pending');
    if (pendingRaces.length === 0) {
        let baseTime = now + 1000 * 60 * 5; // first race in 5 minutes
        for (let i = 0; i < 3; i++) {
            const competitors = pickField(rc.worms).map(w => w.id);
            rc.schedule.push({
                id: 'r_' + Math.floor(Math.random() * 1000000),
                time: baseTime + i * 1000 * 60 * 60 * 2,
                wormIds: competitors,
                status: 'pending',
                results: [],
            });
        }
        modified = true;
    }
    // 3. Resolve overdue races with physics simulation
    rc.schedule.forEach(race => {
        if (race.status !== 'pending' || now < race.time)
            return;
        const competitors = rc.worms.filter(w => race.wormIds.includes(w.id));
        competitors.forEach(c => c.races++);
        const { frames, results } = simulateRace(competitors);
        race.results = results;
        race.status = 'completed';
        const winner = rc.worms.find(w => w.id === results[0]);
        if (winner)
            winner.wins++;
        // Persist playback to race-data.json (not buddy-config.json)
        // wormIds must match competitors order (rc.worms filter order), NOT race.wormIds
        // (race.wormIds is randomly shuffled at schedule time; frames[tick][i] = competitors[i] position)
        saveRacePlayback(race.id, {
            wormIds: competitors.map(c => c.id),
            frames,
            results,
            racedAt: now,
        });
        // Evaluate bets
        rc.activeBets = rc.activeBets.filter(bet => {
            if (bet.raceId !== race.id)
                return true;
            if (!rc.recentBetResults)
                rc.recentBetResults = [];
            rc.lifetimeEarnings = rc.lifetimeEarnings ?? 0;
            const rank = results.indexOf(bet.wormId); // 0 = 1st, 1 = 2nd, 2 = 3rd
            const won = rank === 0;
            const placed = rank === 1;
            const showed = rank === 2;
            // Apply payout bonuses from achievements: Whale +10%, Oracle +15%
            let payout = 0;
            if (won) {
                payout = bet.potentialPayout;
                if (config.unlockedTitles?.includes('Oracle'))
                    payout = Math.round(payout * 1.15);
                else if (config.unlockedTitles?.includes('Whale'))
                    payout = Math.round(payout * 1.10);
            }
            else if (placed) {
                payout = bet.terms === 2 ? bet.wager : Math.floor(bet.potentialPayout / 2);
            }
            else if (showed) {
                payout = bet.terms === 2 ? Math.floor(bet.wager / 2) : bet.wager;
            }
            if (payout > 0) {
                const netProfit = Math.max(0, payout - bet.wager);
                config.globalPoints = (config.globalPoints || 0) + payout;
                config.lifetimePoints = (config.lifetimePoints || 0) + netProfit;
                rc.lifetimeEarnings += payout - bet.wager;
                if (won) {
                    config.totalRaceWins = (config.totalRaceWins || 0) + 1;
                    if ((config.totalRaceWins || 0) >= 50 && !config.unlockedHats?.includes('cowboy')) {
                        if (!config.unlockedHats)
                            config.unlockedHats = ['none'];
                        config.unlockedHats.push('cowboy');
                    }
                }
            }
            else {
                rc.lifetimeEarnings -= bet.wager;
            }
            // Fire bet milestone achievements
            // We count 1st as "won" for streaks, but add any payout to total winnings
            const netPayout = payout - bet.wager;
            checkWormBetMilestones(config, won, payout > 0 ? payout : undefined);
            rc.recentBetResults.push({
                raceId: race.id,
                wormId: bet.wormId,
                wager: bet.wager,
                payout,
                time: now,
                won: payout > 0, // In history, we mark it as 'won' if we got money back
                rank,
            });
            if (rc.recentBetResults.length > 10)
                rc.recentBetResults = rc.recentBetResults.slice(-10);
            return false;
        });
        modified = true;
    });
    if (modified)
        saveGlobalConfig(config);
}
