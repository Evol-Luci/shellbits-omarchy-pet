import fs from 'fs';
import os from 'os';
import path from 'path';
import { getAppDir, getDataDir } from './paths.js';
import { PRIVATE_DIR, PRIVATE_FILE } from './atomicWrite.js';
/** What ShellBits keeps in its data folder. Anything else there is not ours to change. */
const OWN_FILE = /^(buddy-config|bitcipher-|wordle-|race-data|sector-crawl-run|solitaire-game|omarchy-plugin-prefs)/;
const OWN_FOLDERS = { 'pet-data': /^(context|memories)-/, backups: /^buddy-config-/ };
const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK, O_DIRECTORY } = fs.constants;
/** Takes away access for other users. Works on what was opened, so nothing can be swapped in between. */
function tighten(target, mode, flags) {
    let fd;
    try {
        fd = fs.openSync(target, O_RDONLY | O_NONBLOCK | flags);
    }
    catch {
        return;
    }
    try {
        const stat = fs.fstatSync(fd);
        if (mode === PRIVATE_FILE && !stat.isFile())
            return;
        if (stat.uid === process.getuid?.() && stat.mode & 0o077)
            fs.fchmodSync(fd, mode);
    }
    catch { /* a file system without permissions */ }
    finally {
        fs.closeSync(fd);
    }
}
/** Saves are read through a linked folder too, but what it leads to may be shared, so only our files in it change. */
function tightenFolder(folder, own) {
    let real;
    let names;
    let linked;
    try {
        linked = fs.lstatSync(folder).isSymbolicLink();
        real = fs.realpathSync(folder);
        names = fs.readdirSync(real);
    }
    catch {
        return;
    }
    // A data folder set by hand could be shared with other things
    if (!linked && real !== os.homedir() && real !== path.resolve(getAppDir()))
        tighten(real, PRIVATE_DIR, O_DIRECTORY | O_NOFOLLOW);
    for (const name of names)
        if (own.test(name))
            tighten(path.join(real, name), PRIVATE_FILE, O_NOFOLLOW);
}
/**
 * Makes everything this process writes private, and also what older versions
 * left readable for other users. Called once when the daemon or arcade starts.
 */
export function protectDataDir() {
    process.umask(0o077);
    const dir = getDataDir();
    fs.mkdirSync(dir, { recursive: true, mode: PRIVATE_DIR });
    tightenFolder(dir, OWN_FILE);
    for (const [name, own] of Object.entries(OWN_FOLDERS))
        tightenFolder(path.join(dir, name), own);
}
