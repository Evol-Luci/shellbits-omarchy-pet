import fs from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
/** Saves and chats are for their owner only. */
export const PRIVATE_FILE = 0o600;
export const PRIVATE_DIR = 0o700;
/**
 * Write a file so a crash or power loss leaves either the old or the new
 * content, never a half-written file: temp file, fsync, rename. The temp file
 * has a name nobody can guess and must not exist yet, so a link planted there
 * cannot send the text elsewhere. Only the owner can read the result.
 */
export function writeFileAtomic(filePath, data) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: PRIVATE_DIR });
    const tmpPath = `${filePath}.tmp.${randomBytes(12).toString('hex')}`;
    const fd = fs.openSync(tmpPath, 'wx', PRIVATE_FILE);
    try {
        try {
            fs.writeFileSync(fd, data);
            fs.fsyncSync(fd);
        }
        finally {
            fs.closeSync(fd);
        }
        fs.renameSync(tmpPath, filePath);
    }
    catch (err) {
        fs.rmSync(tmpPath, { force: true });
        throw err;
    }
}
