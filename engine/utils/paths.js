import os from 'os';
import path from 'path';
/**
 * Stable data-directory helpers.
 *
 * Resolution order for getDataDir():
 *   1. BUDDY_DATA_DIR environment variable (explicit override / tests / Electron packaged)
 *   2. ~/.config/buddy-desktop-widget when SHELLBITS_USE_USER_DATA === '1' (daemon / arcade)
 *   3. process.cwd() fallback (dev / legacy Electron)
 *
 * All user data (config, pet-data, race-data, bitcipher-used, bitcipher-extra-words, omarchy-plugin-prefs)
 * reads/writes must go through getDataDir(). Static bundled assets (bitcipher-words,
 * sokoban-levels) must go through getAppDir().
 */
export function getDataDir() {
    if (process.env.BUDDY_DATA_DIR) {
        return process.env.BUDDY_DATA_DIR;
    }
    if (process.env.SHELLBITS_USE_USER_DATA === '1') {
        return path.join(os.homedir(), '.config', 'buddy-desktop-widget');
    }
    return process.cwd();
}
export function getAppDir() {
    return process.env.BUDDY_APP_DIR || process.cwd();
}
