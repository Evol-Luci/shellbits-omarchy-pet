import fs from 'fs';
import { writeFileAtomic } from './atomicWrite.js';
import { withFileLock } from './fileLock.js';
import { readTextFile } from './readTextFile.js';
/** Files that are there but could not be read. Writing would destroy what is in them. */
const blocked = new Set();
/**
 * The JSON in a data file, or undefined when there is none. A damaged file is
 * put aside, never deleted. One that cannot be read right now stays as it is,
 * and `writeStore` leaves it alone until it can be read again.
 */
export function readStore(file, maxBytes) {
    const text = readUnlessBlocked(file, maxBytes);
    if (text === undefined)
        return undefined;
    try {
        return JSON.parse(text);
    }
    catch {
        // The daemon and the arcade can find the damage at the same moment. Look
        // again when it is our turn, so a fresh file is not the one put aside.
        return withFileLock(`${file}.lock`, () => {
            const again = readUnlessBlocked(file, maxBytes);
            if (again === undefined)
                return undefined;
            try {
                return JSON.parse(again);
            }
            catch {
                const aside = `${file.replace(/\.json$/, '')}.damaged-${Date.now()}.json`;
                console.error(`[Data] ${file} is damaged and kept as ${aside}`);
                try {
                    fs.renameSync(file, aside);
                }
                catch {
                    blocked.add(file);
                }
                return undefined;
            }
        });
    }
}
/** Whether the file was out of reach when it was last read. */
export const isBlocked = (file) => blocked.has(file);
function readUnlessBlocked(file, maxBytes) {
    try {
        const text = readTextFile(file, maxBytes);
        blocked.delete(file);
        return text;
    }
    catch (err) {
        if (err?.code === 'ENOENT')
            blocked.delete(file);
        else if (!blocked.has(file)) {
            blocked.add(file);
            console.error(`[Data] Cannot read ${file}, so it will not be changed:`, err);
        }
        return undefined;
    }
}
/** Returns false when the file was left alone because it could not be read. */
export function writeStore(file, data, indent) {
    if (blocked.has(file))
        return false;
    writeFileAtomic(file, JSON.stringify(data, null, indent));
    return true;
}
