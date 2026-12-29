import path from 'path';
import { getDataDir } from './paths.js';
import { isPlainObject } from './configMerge.js';
import { readStore, writeStore } from './jsonStore.js';
function dataFile() { return path.join(getDataDir(), 'race-data.json'); }
function read() {
    const parsed = readStore(dataFile());
    return { races: isPlainObject(parsed) && isPlainObject(parsed.races) ? parsed.races : {} };
}
function write(data) {
    writeStore(dataFile(), data);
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
