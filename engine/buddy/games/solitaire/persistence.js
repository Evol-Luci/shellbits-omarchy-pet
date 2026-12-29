import fs from 'fs';
import path from 'path';
import { isOtherArcade } from '../../../utils/arcadeProcess.js';
import { writeFileAtomic } from '../../../utils/atomicWrite.js';
import { readTextFile } from '../../../utils/readTextFile.js';
import { getDataDir } from '../../../utils/paths.js';
import { replay } from './rules.js';
/** Raise this whenever old moves would no longer replay into the same game. */
const VERSION = 1;
export const dealFile = () => path.join(getDataDir(), 'solitaire-game.json');
export function newDeal(seed, draw) {
    return { id: `${Date.now().toString(36)}-${seed.toString(36)}`, seed, draw, moves: [], elapsedMs: 0, undos: 0, hints: 0, restarts: 0 };
}
function read() {
    try {
        return JSON.parse(readTextFile(dealFile())) ?? {};
    }
    catch (err) {
        return err?.code === 'ENOENT' ? null : {};
    }
}
function tableOf(file) {
    const { version, id, seed, draw, moves, elapsedMs, undos, hints, restarts } = file;
    if (version !== VERSION || typeof id !== 'string' || !Number.isInteger(seed) || (draw !== 1 && draw !== 3) || !Array.isArray(moves))
        return null;
    if (![elapsedMs, undos, hints, restarts].every(n => Number.isFinite(n) && n >= 0))
        return null;
    try {
        return replay(seed, draw, moves);
    }
    catch {
        return null;
    }
}
/** `lastPaid`: the deal that was already paid. If it is still here, it is cleared away. */
export function loadDeal(lastPaid) {
    const file = read();
    if (!file)
        return { status: 'none' };
    if (file.pid && isOtherArcade(file.pid))
        return { status: 'busy' };
    if (file.id && file.id === lastPaid) {
        clearDeal();
        return { status: 'none' };
    }
    const table = tableOf(file);
    if (!table) {
        try {
            fs.renameSync(dealFile(), `${dealFile().replace(/\.json$/, '')}.unreadable-${Date.now()}.json`);
        }
        catch { /* still there, still not used */ }
        return { status: 'unreadable' };
    }
    const { version: _version, pid: _pid, ...deal } = file;
    return { status: 'ok', deal, table };
}
/** `playing: false` lets another window pick the deal up. Returns false when it could not be written. */
export function saveDeal(deal, playing = true) {
    try {
        // Another window took over: do not overwrite what is played there.
        const now = read();
        if (now?.pid && isOtherArcade(now.pid))
            return false;
        const file = { version: VERSION, pid: playing ? process.pid : 0, ...deal };
        writeFileAtomic(dealFile(), JSON.stringify(file));
        return true;
    }
    catch (err) {
        console.error('[Solitaire] Could not save the deal:', err);
        return false;
    }
}
/** A file that stays behind is harmless: `loadDeal` knows it was paid. */
export function clearDeal() {
    try {
        fs.rmSync(dealFile(), { force: true });
    }
    catch (err) {
        console.error('[Solitaire] Could not remove the finished deal:', err);
    }
}
