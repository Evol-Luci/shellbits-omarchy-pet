import fs from 'fs';
import path from 'path';
/**
 * Write a file so a crash or power loss leaves either the old or the new
 * content, never a half-written file: temp file, fsync, rename.
 */
export function writeFileAtomic(filePath, text) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.tmp.${process.pid}`;
    const fd = fs.openSync(tmpPath, 'w');
    try {
        fs.writeFileSync(fd, text, 'utf8');
        fs.fsyncSync(fd);
    }
    finally {
        fs.closeSync(fd);
    }
    fs.renameSync(tmpPath, filePath);
}
