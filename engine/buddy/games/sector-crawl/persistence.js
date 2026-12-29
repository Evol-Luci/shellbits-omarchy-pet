import fs from 'fs';
import path from 'path';
import { mulberry32 } from '../../../utils/rng.js';
import { getDataDir } from '../../../utils/paths.js';
import { isOtherArcade } from '../../../utils/arcadeProcess.js';
import { writeFileAtomic } from '../../../utils/atomicWrite.js';
import { readTextFile } from '../../../utils/readTextFile.js';
/**
 * The run in progress, in its own small file. It is written after every action,
 * so closing the window at any moment only pauses the run. There is one slot.
 *
 * Bump VERSION when a saved run from before the change could no longer be played.
 */
const VERSION = 1;
export const runFile = () => path.join(getDataDir(), 'sector-crawl-run.json');
let revision = 0;
export function freeze(run) {
    const rng = Object.fromEntries(Object.entries(run.rng).map(([name, r]) => [name, r.state]));
    return { ...run, beats: undefined, rng, floor: { ...run.floor, seen: [...run.floor.seen] } };
}
export function thaw(saved) {
    const rng = Object.fromEntries(Object.entries(saved.rng).map(([name, state]) => [name, mulberry32(state)]));
    return { ...saved, rng, floor: { ...saved.floor, seen: new Set(saved.floor.seen) } };
}
/** Whether a saved run makes sense, so a damaged file cannot start a broken game. */
function playable(file) {
    const { run } = file;
    if (file.version !== VERSION || !run?.floor || !run.pet?.stats || !run.rng)
        return false;
    const inside = (p) => Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < run.floor.width && p.y < run.floor.height;
    const numbers = [run.hp, run.maxHp, run.banked, run.atRisk, run.floorsCleared, run.turn, ...Object.values(run.belt ?? {}), ...Object.values(run.rng)];
    return run.floor.tiles?.length === run.floor.height
        && inside(run.player)
        && [...run.floor.enemies, ...run.floor.caches, ...run.floor.items, ...run.floor.traps].every(inside)
        && numbers.every(Number.isFinite)
        && Math.min(run.hp, run.banked, run.atRisk, run.floorsCleared) >= 0
        && (run.hp > 0 || run.phase === 'over')
        && (run.phase === 'battle') === Boolean(run.battle?.foes.length);
}
function read() {
    try {
        return JSON.parse(readTextFile(runFile()));
    }
    catch (err) {
        if (err?.code === 'ENOENT')
            return null;
        return { version: -1 };
    }
}
export function loadRun() {
    const file = read();
    if (!file)
        return { status: 'none' };
    let ok = false;
    try {
        ok = playable(file);
    }
    catch { /* fields missing: treated as unreadable */ }
    if (!ok) {
        try {
            fs.renameSync(runFile(), `${runFile().replace(/\.json$/, '')}.unreadable-${Date.now()}.json`);
        }
        catch { /* still there, still not used */ }
        return { status: 'unreadable' };
    }
    // Paused runs carry pid 0; one left behind by a closed window has a dead pid.
    if (isOtherArcade(file.pid))
        return { status: 'busy' };
    revision = file.revision;
    return { status: 'ok', run: thaw(file.run), savedAt: file.savedAt };
}
/** Saves the run. `playing: false` lets another window pick it up. Returns false when it could not be written. */
export function saveRun(run, playing = true) {
    try {
        const now = read();
        // Another window took over since we last wrote: do not overwrite newer play.
        if (now?.version === VERSION && now.run?.id === run.id && now.revision > revision)
            return false;
        const file = { version: VERSION, revision: ++revision, savedAt: Date.now(), pid: playing ? process.pid : 0, run: freeze(run) };
        writeFileAtomic(runFile(), JSON.stringify(file));
        return true;
    }
    catch (err) {
        console.error('[SectorCrawl] Could not save the run:', err);
        return false;
    }
}
export function clearRun() {
    revision = 0;
    fs.rmSync(runFile(), { force: true });
}
