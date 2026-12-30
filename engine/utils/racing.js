import { getGlobalConfig, saveGlobalConfig, withConfigLock } from './config.js';
import { saveRacePlayback, pruneRaceData } from './race-data.js';
import { finishRace, newSeason, randomWormName, rollSeason, scheduleRaces, seasonNow, settleBets, simulateRace } from './raceRules.js';
export * from './raceRules.js';
export function initRacingConfig(config) {
    const currentSeason = seasonNow();
    if (!config.wormRacing) {
        config.wormRacing = newSeason(currentSeason);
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
    const currentSeason = seasonNow();
    // 1. Season rollover
    if (rc.seasonId !== currentSeason && !isRollingOver) {
        isRollingOver = true;
        try {
            const existingNames = [...rc.worms].sort((a, b) => b.wins - a.wins).slice(0, 3).map(w => w.name.replace(/^#\d+\s+/, ''));
            let newNames = [];
            try {
                const { generateWormNames } = await import('../ai/ollama.js');
                newNames = await generateWormNames(5, existingNames);
            }
            catch (e) {
                newNames = Array.from({ length: 5 }, randomWormName);
            }
            // Locked, because a bet must not go back twice
            withConfigLock(() => {
                // The arcade or daemon may have rolled the season over while we waited.
                const latest = getGlobalConfig();
                const track = latest.wormRacing;
                if (track.seasonId === currentSeason)
                    return;
                pruneRaceData([]);
                // A bet on a race that is never run goes back
                for (const bet of rollSeason(track, currentSeason, newNames))
                    latest.globalPoints = (latest.globalPoints || 0) + bet.wager;
                saveGlobalConfig(latest);
            });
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
    const now = Date.now();
    let modified = scheduleRaces(rc, now);
    rc.schedule.forEach(race => {
        if (race.status !== 'pending' || now < race.time)
            return;
        const competitors = rc.worms.filter(w => race.wormIds.includes(w.id));
        const { frames, results } = simulateRace(competitors);
        finishRace(rc, race, competitors, results);
        // Persist playback to race-data.json (not buddy-config.json)
        // wormIds must match competitors order (rc.worms filter order), NOT race.wormIds
        // (race.wormIds is randomly shuffled at schedule time; frames[tick][i] = competitors[i] position)
        saveRacePlayback(race.id, { wormIds: competitors.map(c => c.id), frames, results, racedAt: now });
        settleBets(config, rc, race, now, (amount) => { config.globalPoints = (config.globalPoints || 0) + amount; });
        modified = true;
    });
    if (modified)
        saveGlobalConfig(config);
}
