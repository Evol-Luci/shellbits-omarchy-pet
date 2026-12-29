import { getDataDir } from './paths.js';
import { writeFileAtomic } from './atomicWrite.js';
import { readTextFile } from './readTextFile.js';
import { withFileLock } from './fileLock.js';
import { applyInPlace, clone, deepEqual, mergeConfig } from './configMerge.js';
import { listBackups, parseSave, readBackup, setAsideCorruptSave, writeRollingBackup, } from './configBackup.js';
/**
 * buddy-config.json is shared by two processes: the daemon and the terminal
 * arcade. This module keeps them from overwriting each other:
 *   - getGlobalConfig() picks up changes another process saved.
 *   - saveGlobalConfig() merges with what is on disk, under a lock.
 *   - `config` keeps its object identity, so held references stay live.
 */
let config = null;
/** Deep copy of the save as this process last read or wrote it. */
let base = null;
/** Path and stat signature of the file `base` came from. */
let syncedPath = '';
let syncedSig = '';
/** Damaged file already copied aside, so the save that replaces it does not copy it again. */
let setAsideSig = '';
let lastSelfWriteAt = 0;
/** Counts changes picked up from another process. */
let externalRevision = 0;
let saveError = '';
/** Set when the save exists but could not be read; saving would destroy it. */
let readBlocked = false;
const isRenderer = typeof process !== 'undefined' && process.type === 'renderer';
// Use dynamic imports for Node modules
let nodeFs = null;
let nodePath = null;
export async function initConfig() {
    if (!isRenderer && !nodeFs) {
        try {
            nodeFs = await import('node:fs');
            nodePath = await import('node:path');
        }
        catch (e) {
            console.error('[Config] Failed to load Node modules:', e);
        }
    }
}
export function getLastSelfWriteAt() {
    return lastSelfWriteAt;
}
export function getExternalRevision() {
    return externalRevision;
}
/** Message for the player when the last save failed, or ''. */
export function getSaveError() {
    return saveError;
}
export function setGlobalConfig(newConfig) {
    config = newConfig;
    if (!isRenderer && nodeFs && nodePath && syncedPath !== configFile()) {
        // Nothing read from this location yet: keep the given config, merge on save.
        syncedPath = configFile();
        syncedSig = '';
        base = {};
        readBlocked = false;
    }
}
function defaultConfig() {
    return migrateConfig({ userID: 'default-user', companions: [], globalPoints: 0 });
}
function configFile() {
    return nodePath.join(getDataDir(), 'buddy-config.json');
}
function fileSig(file) {
    const st = nodeFs.statSync(file);
    return `${st.ino}:${st.size}:${st.mtimeMs}`;
}
/** First read of a save in this process, with recovery when it is damaged. */
function loadFromDisk(file) {
    readBlocked = false;
    syncedPath = file;
    syncedSig = '';
    base = {};
    let text;
    try {
        syncedSig = fileSig(file);
        text = readTextFile(file);
    }
    catch (err) {
        config = defaultConfig();
        base = clone(config);
        if (err?.code !== 'ENOENT') {
            readBlocked = true;
            saveError = `Save file could not be read (${err?.code ?? 'unknown error'}). Progress is not being saved.`;
            console.error('[Config] Cannot read save, refusing to overwrite it:', err);
        }
        return;
    }
    try {
        const parsed = parseSave(text);
        config = migrateConfig(parsed);
        base = clone(config);
        return;
    }
    catch (err) {
        console.error('[Config] Save file is damaged:', err);
    }
    // Damaged save: keep the bad file, then fall back to the newest good backup.
    const corruptFile = setAsideCorruptSave(file);
    setAsideSig = syncedSig;
    let restored = null;
    for (const info of listBackups()) {
        const data = readBackup(info.id);
        if (data) {
            restored = { data, info };
            break;
        }
    }
    config = restored ? migrateConfig(restored.data) : defaultConfig();
    config.lastRecovery = {
        at: Date.now(),
        backup: restored?.info.id ?? null,
        backupTime: restored?.info.time ?? null,
        corruptFile,
        announced: false,
    };
    console.error(restored
        ? `[Config] Restored backup ${restored.info.id}; damaged file kept as ${corruptFile}`
        : `[Config] No usable backup; damaged file kept as ${corruptFile}`);
    saveGlobalConfig(config);
}
/** Merge in whatever another process saved. Unsaved local changes are kept. */
function pullFromDisk(trustSignature = true) {
    const file = syncedPath;
    try {
        const sig = fileSig(file);
        if (trustSignature && sig === syncedSig)
            return 'same';
        const disk = migrateConfig(parseSave(readTextFile(file)));
        syncedSig = sig;
        if (deepEqual(disk, base))
            return 'same';
        applyInPlace(config, mergeConfig(base, config, disk));
        base = disk;
        externalRevision++;
        return 'changed';
    }
    catch (err) {
        if (err?.code === 'ENOENT')
            return 'missing';
        return err instanceof SyntaxError ? 'damaged' : 'unreadable';
    }
}
export function getGlobalConfig() {
    if (isRenderer) {
        return config ?? { userID: 'default-user', companions: [], globalPoints: 0 };
    }
    if (!nodeFs || !nodePath) {
        return config ?? defaultConfig();
    }
    const file = configFile();
    if (!config || file !== syncedPath || readBlocked)
        loadFromDisk(file);
    else
        pullFromDisk();
    return config;
}
/** Re-read the save. Unlike getGlobalConfig, a deleted file means a fresh start. */
export function reloadGlobalConfig() {
    if (isRenderer || !nodeFs || !nodePath) {
        return getGlobalConfig();
    }
    const cfg = getGlobalConfig();
    if (pullFromDisk() === 'missing') {
        applyInPlace(cfg, defaultConfig());
        base = clone(cfg);
        syncedSig = '';
    }
    return cfg;
}
/** Run a read-change-save step without another process saving in between. */
export function withConfigLock(fn) {
    if (isRenderer || !nodeFs || !nodePath)
        return fn();
    return withFileLock(`${configFile()}.lock`, fn);
}
function migrateConfig(cfg) {
    if (!cfg)
        cfg = {};
    if (!cfg.userID)
        cfg.userID = 'default-user';
    if (!cfg.companions)
        cfg.companions = [];
    if (cfg.activeCompanionIndex === undefined)
        cfg.activeCompanionIndex = 0;
    if (cfg.companions.length > 0 && (cfg.activeCompanionIndex < 0 || cfg.activeCompanionIndex >= cfg.companions.length)) {
        cfg.activeCompanionIndex = 0;
    }
    if (!cfg.unlockedTitles)
        cfg.unlockedTitles = [];
    if (!cfg.unlockedHats)
        cfg.unlockedHats = ['none'];
    if (!cfg.unlockedGames)
        cfg.unlockedGames = ['snack', 'typing', 'dance', 'breakout', 'wormtrack'];
    if (!cfg.unlockedShopItems)
        cfg.unlockedShopItems = [];
    if (!cfg.seenShinySpecies)
        cfg.seenShinySpecies = [];
    if (!cfg.traitsDiscovered)
        cfg.traitsDiscovered = [];
    if (!cfg.interestsDiscovered)
        cfg.interestsDiscovered = [];
    if (!cfg.specialtiesDiscovered)
        cfg.specialtiesDiscovered = [];
    if (!cfg.seenSpeciesSpecialtyCombos)
        cfg.seenSpeciesSpecialtyCombos = [];
    if (!cfg.eventStamps)
        cfg.eventStamps = [];
    if (!cfg.highScores)
        cfg.highScores = {};
    // Migrate legacy 'wordle' game key to 'bitcipher'
    if (Array.isArray(cfg.unlockedGames) && cfg.unlockedGames.includes('wordle')) {
        cfg.unlockedGames = Array.from(new Set(cfg.unlockedGames.map((g) => (g === 'wordle' ? 'bitcipher' : g))));
    }
    if (cfg.highScores.wordle !== undefined) {
        cfg.highScores.bitcipher = Math.max(cfg.highScores.bitcipher || 0, cfg.highScores.wordle);
        delete cfg.highScores.wordle;
    }
    if (!cfg.friendships)
        cfg.friendships = [];
    if (!Array.isArray(cfg.pendingEggs))
        cfg.pendingEggs = [];
    if (!Array.isArray(cfg.meadowPets))
        cfg.meadowPets = [];
    if (cfg.globalPoints === undefined)
        cfg.globalPoints = 0;
    if (cfg.lifetimePoints === undefined)
        cfg.lifetimePoints = cfg.globalPoints || 0;
    if (cfg.tamagotchiMode === undefined)
        cfg.tamagotchiMode = true;
    if (cfg.favoritesOnly === undefined)
        cfg.favoritesOnly = false;
    if (cfg.minimalMode === undefined)
        cfg.minimalMode = false;
    if (cfg.loginStreak === undefined)
        cfg.loginStreak = 0;
    if (cfg.lastLoginDate === undefined)
        cfg.lastLoginDate = '';
    if (cfg.totalBetsPlaced === undefined)
        cfg.totalBetsPlaced = 0;
    if (cfg.totalFeeds === undefined)
        cfg.totalFeeds = 0;
    if (cfg.totalCleans === undefined)
        cfg.totalCleans = 0;
    if (cfg.totalPets === undefined)
        cfg.totalPets = 0;
    if (cfg.totalHeals === undefined)
        cfg.totalHeals = 0;
    if (cfg.totalRaceWins === undefined)
        cfg.totalRaceWins = 0;
    if (cfg.totalAnomalyDismissals === undefined)
        cfg.totalAnomalyDismissals = 0;
    if (cfg.totalCompanionsEverHatched === undefined)
        cfg.totalCompanionsEverHatched = cfg.companions.length;
    if (cfg.totalShiniesEver === undefined)
        cfg.totalShiniesEver = cfg.companions.filter((c) => c.shiny).length;
    if (cfg.totalPlaydates === undefined)
        cfg.totalPlaydates = 0;
    if (cfg.totalPlaydateFights === undefined)
        cfg.totalPlaydateFights = 0;
    if (cfg.totalDMExchanges === undefined)
        cfg.totalDMExchanges = 0;
    // Lifetime Game Stats
    if (cfg.totalBlackjackWagered === undefined)
        cfg.totalBlackjackWagered = 0;
    if (cfg.totalBlackjackWon === undefined)
        cfg.totalBlackjackWon = 0;
    if (cfg.totalSlotsWagered === undefined)
        cfg.totalSlotsWagered = 0;
    if (cfg.totalSlotsWon === undefined)
        cfg.totalSlotsWon = 0;
    if (cfg.totalWormTrackWagered === undefined)
        cfg.totalWormTrackWagered = cfg.totalBetsPlaced * 500 || 0; // retroactive approx
    // Migrate individual companions
    cfg.companions.forEach((c) => {
        if (!c.perks)
            c.perks = [];
        if (c.bondLevel === undefined)
            c.bondLevel = 1;
        if (c.bondXP === undefined)
            c.bondXP = 0;
        if (c.hunger === undefined)
            c.hunger = 0;
        if (c.happiness === undefined)
            c.happiness = 100;
        if (c.health === undefined)
            c.health = 100;
        // deepSleepCount counts falls; a pet still asleep has not come back yet.
        if (c.recoveryCount === undefined)
            c.recoveryCount = Math.max(0, (c.deepSleepCount || 0) - (c.isDeepSleep ? 1 : 0));
    });
    return cfg;
}
let saveDepth = 0;
/**
 * Runs several changes as one save: all of them reach the disk, or none do.
 * Saves made inside `fn` wait for the end. When the save fails, or `fn` throws,
 * the config in memory goes back to what it was, so a retry starts clean.
 */
export function saveTogether(fn) {
    return withConfigLock(() => {
        const cfg = getGlobalConfig();
        const before = clone(cfg);
        let value;
        saveDepth++;
        try {
            value = fn();
        }
        catch (err) {
            applyInPlace(cfg, before);
            throw err;
        }
        finally {
            saveDepth--;
        }
        if (saveDepth > 0)
            return { saved: true, value };
        saveGlobalConfig(cfg);
        if (!saveError)
            return { saved: true, value };
        applyInPlace(cfg, before);
        return { saved: false };
    });
}
export function saveGlobalConfig(newConfig) {
    if (saveDepth > 0) {
        config = newConfig;
        return;
    }
    if (isRenderer || !nodeFs || !nodePath) {
        config = newConfig;
        return;
    }
    const file = configFile();
    if (file !== syncedPath) {
        // Nothing read from this location yet: sync with it before writing.
        syncedPath = file;
        syncedSig = '';
        base = {};
        readBlocked = false;
    }
    config = newConfig;
    if (readBlocked)
        return;
    try {
        withConfigLock(() => {
            // Two quick saves can share inode, size and mtime, so compare contents.
            const state = pullFromDisk(false);
            // It may be fine and only out of reach for now, so it is not replaced
            if (state === 'unreadable')
                throw Object.assign(new Error('The save file cannot be read'), { code: 'unreadable' });
            if (state === 'damaged') {
                // Damaged while we were running: our copy is good, keep theirs aside.
                if (fileSig(file) !== setAsideSig)
                    setAsideCorruptSave(file);
            }
            else if (state !== 'missing') {
                writeRollingBackup(base);
            }
            const text = JSON.stringify(config, null, 2);
            lastSelfWriteAt = Date.now();
            writeFileAtomic(file, text);
            lastSelfWriteAt = Date.now();
            syncedSig = fileSig(file);
            base = JSON.parse(text);
            saveError = '';
        });
    }
    catch (e) {
        saveError = `Could not save progress (${e?.code ?? 'unknown error'}).`;
        console.error('[Config] Failed to save config:', e);
    }
}
/** Replace the whole save with a backup. The current save is backed up first. */
export function restoreBackup(id) {
    if (isRenderer || !nodeFs || !nodePath)
        return false;
    getGlobalConfig();
    const data = readBackup(id);
    if (!data)
        return false;
    return withConfigLock(() => {
        // Nothing changes, in memory either, while the present save is out of reach
        if (readBlocked || pullFromDisk() === 'unreadable') {
            saveError = 'The save file cannot be read, so no backup was restored.';
            return false;
        }
        const before = clone(config);
        writeRollingBackup(base, true);
        applyInPlace(config, migrateConfig(data));
        saveGlobalConfig(config);
        if (saveError === '')
            return true;
        applyInPlace(config, before);
        return false;
    });
}
