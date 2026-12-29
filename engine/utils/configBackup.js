import fs from 'fs';
import path from 'path';
import { getDataDir } from './paths.js';
import { PRIVATE_FILE, writeFileAtomic } from './atomicWrite.js';
import { isPlainObject } from './configMerge.js';
import { readTextFile } from './readTextFile.js';
/**
 * Rolling copies of buddy-config.json in <data dir>/backups.
 * At most one per hour; the newest 12 are kept, plus one per day for 14 days.
 */
const BACKUP_INTERVAL_MS = 60 * 60 * 1000;
const KEEP_RECENT = 12;
const KEEP_DAYS = 14;
const KEEP_CORRUPT = 5;
const BACKUP_RE = /^buddy-config-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.json$/;
let lastBackupDir = '';
let lastBackupAt = 0;
function backupDir() {
    return path.join(getDataDir(), 'backups');
}
function stamp(now) {
    return new Date(now).toISOString().replace(/[:.]/g, '-');
}
/** Newest first. */
export function listBackups() {
    let names;
    try {
        names = fs.readdirSync(backupDir());
    }
    catch {
        return [];
    }
    const out = [];
    for (const id of names) {
        const m = BACKUP_RE.exec(id);
        if (m)
            out.push({ id, time: Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`) });
    }
    return out.sort((a, b) => b.time - a.time);
}
/** A save or backup as an object. Throws a SyntaxError when it is damaged. */
export function parseSave(text) {
    const parsed = JSON.parse(text);
    if (!isPlainObject(parsed))
        throw new SyntaxError('save is not a JSON object');
    for (const list of ['companions', 'meadowPets', 'friendships']) {
        if (parsed[list] && !(Array.isArray(parsed[list]) && parsed[list].every(isPlainObject)))
            throw new SyntaxError(`save has a damaged ${list} list`);
    }
    return parsed;
}
/** Parsed backup, or null when the id is unknown or the file is damaged. */
export function readBackup(id) {
    if (!BACKUP_RE.test(id))
        return null;
    try {
        return parseSave(readTextFile(path.join(backupDir(), id)));
    }
    catch {
        return null;
    }
}
export function writeRollingBackup(save, force = false, now = Date.now()) {
    if (!save?.companions?.length)
        return; // nothing worth keeping yet
    const dir = backupDir();
    try {
        if (lastBackupDir !== dir) {
            lastBackupDir = dir;
            lastBackupAt = listBackups()[0]?.time ?? 0;
        }
        if (!force && now >= lastBackupAt && now - lastBackupAt < BACKUP_INTERVAL_MS)
            return;
        // The other process may have written one since we last looked.
        lastBackupAt = listBackups()[0]?.time ?? 0;
        if (!force && now >= lastBackupAt && now - lastBackupAt < BACKUP_INTERVAL_MS)
            return;
        writeFileAtomic(path.join(dir, `buddy-config-${stamp(now)}.json`), JSON.stringify(save, null, 2));
        lastBackupAt = now;
        pruneBackups();
    }
    catch (err) {
        console.error('[Config] Backup failed:', err);
    }
}
function pruneBackups() {
    const all = listBackups();
    const keep = new Set(all.slice(0, KEEP_RECENT).map((b) => b.id));
    const days = new Set();
    for (const b of all) {
        const day = b.id.slice('buddy-config-'.length, 'buddy-config-'.length + 10);
        if (days.has(day))
            continue;
        if (days.size >= KEEP_DAYS)
            break;
        days.add(day);
        keep.add(b.id);
    }
    for (const b of all)
        if (!keep.has(b.id))
            fs.rmSync(path.join(backupDir(), b.id), { force: true });
}
/** Copy a damaged save next to the original. Returns the copy's file name. */
export function setAsideCorruptSave(file, now = Date.now()) {
    const dir = path.dirname(file);
    const name = `buddy-config.corrupt-${stamp(now)}.json`;
    fs.copyFileSync(file, path.join(dir, name), fs.constants.COPYFILE_EXCL);
    fs.chmodSync(path.join(dir, name), PRIVATE_FILE);
    const old = fs.readdirSync(dir).filter((n) => n.startsWith('buddy-config.corrupt-')).sort();
    for (const n of old.slice(0, -KEEP_CORRUPT))
        fs.rmSync(path.join(dir, n), { force: true });
    return name;
}
