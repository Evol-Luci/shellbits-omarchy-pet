import fs from 'fs';
import path from 'path';
import { getDataDir } from './paths.js';
import { writeFileAtomic } from './atomicWrite.js';
function dataFile() { return path.join(getDataDir(), 'race-data.json'); }
function read() {
    try {
        if (fs.existsSync(dataFile())) {
            const parsed = JSON.parse(fs.readFileSync(dataFile(), 'utf-8'));
            return { races: {}, ...parsed };
        }
    }
    catch { }
    return { races: {} };
}
function write(data) {
    writeFileAtomic(dataFile(), JSON.stringify(data));
}
export function saveRacePlayback(raceId, playback) {
    const data = read();
    data.races[raceId] = playback;
    write(data);
}
export function getRacePlayback(raceId) {
    return read().races[raceId] ?? null;
}
/** Remove playback data for any race IDs not in the keep list (called on season rollover). */
export function pruneRaceData(keepIds) {
    const data = read();
    const keep = new Set(keepIds);
    for (const id of Object.keys(data.races)) {
        if (!keep.has(id))
            delete data.races[id];
    }
    write(data);
}
