/** Rules and progress, kept apart from the screen so tests can replay solutions. */
import fs from 'fs';
import path from 'path';
import { getAppDir } from '../../utils/paths.js';
export function loadLevels() {
    try {
        return JSON.parse(fs.readFileSync(path.join(getAppDir(), 'sokoban-levels.json'), 'utf-8'));
    }
    catch {
        return [];
    }
}
export function parseLevel(level) {
    const board = { player: { r: 0, c: 0 }, boxes: [], targets: [], walls: new Set(), width: level.width, height: level.height };
    level.map.forEach((row, r) => {
        row.split('').forEach((ch, c) => {
            if (ch === '@' || ch === '+')
                board.player = { r, c };
            if (ch === '$' || ch === '*')
                board.boxes.push({ r, c });
            if (ch === '.' || ch === '+' || ch === '*')
                board.targets.push({ r, c });
            if (ch === '#')
                board.walls.add(`${r},${c}`);
        });
    });
    return board;
}
/** Moves the player one step, pushing a box if there is one. Returns false when blocked. */
export function stepBoard(board, dr, dc) {
    const blocked = (r, c) => r < 0 || c < 0 || r >= board.height || c >= board.width || board.walls.has(`${r},${c}`);
    const r = board.player.r + dr;
    const c = board.player.c + dc;
    if (blocked(r, c))
        return false;
    const boxIdx = board.boxes.findIndex(b => b.r === r && b.c === c);
    if (boxIdx !== -1) {
        const br = r + dr;
        const bc = c + dc;
        if (blocked(br, bc) || board.boxes.some(b => b.r === br && b.c === bc))
            return false;
        board.boxes[boxIdx] = { r: br, c: bc };
    }
    board.player = { r, c };
    return true;
}
export function isSolved(board) {
    return board.targets.every(t => board.boxes.some(b => b.r === t.r && b.c === t.c));
}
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
/** Books a solved puzzle. */
export function recordSolve(config, id, moves) {
    const solved = solvedPuzzles(config);
    const before = solved[id];
    const firstSolve = before === undefined;
    const newBest = !before || moves < before;
    if (newBest)
        solved[id] = moves;
    return { firstSolve, newBest: newBest && !firstSolve && Boolean(before), solvedCount: Object.keys(solved).length };
}
/** The next unsolved puzzle after `from`, wrapping round; -1 when all are solved. */
export function nextUnsolved(levels, solved, from) {
    for (let i = 1; i <= levels.length; i++) {
        const idx = (from + i) % levels.length;
        if (solved[levels[idx].id] === undefined)
            return idx;
    }
    return -1;
}
