/**
 * Best move count per solved puzzle id. Saves from before the puzzle list only
 * know how many levels were cleared in order, so those count as solved with an
 * unknown move count (0). Ids below 201 belong to the first puzzle set, which is
 * gone: they still count for awards, and every puzzle of today starts unsolved.
 */
export function solvedPuzzles(config) {
    if (!config.sokobanBest) {
        config.sokobanBest = {};
        const cleared = config.highScores?.sokoban || 0;
        for (let id = 1; id <= cleared; id++)
            config.sokobanBest[id] = 0;
    }
    return config.sokobanBest;
}
