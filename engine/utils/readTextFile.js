import fs from 'fs';
/** No save comes near this; something this big is not one of ours. */
const MAX_SAVE_BYTES = 16 * 1024 * 1024;
/**
 * Reads a small local file. Refuses anything that is not a plain file (a pipe
 * would block for ever) or is over the limit, instead of loading it.
 */
export function readTextFile(file, maxBytes = MAX_SAVE_BYTES) {
    const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
    try {
        const stat = fs.fstatSync(fd);
        if (!stat.isFile())
            throw Object.assign(new Error(`${file} is not a plain file`), { code: 'ENOTFILE' });
        const tooBig = () => Object.assign(new Error(`${file} is over ${maxBytes} bytes`), { code: 'EFBIG' });
        if (stat.size > maxBytes)
            throw tooBig();
        // To the end, as the file may have grown since
        const parts = [];
        let length = 0;
        for (;;) {
            const part = Buffer.alloc(Math.max(4096, stat.size - length + 1));
            const got = fs.readSync(fd, part, 0, part.length, null);
            if (got === 0)
                return Buffer.concat(parts, length).toString('utf8');
            parts.push(part.subarray(0, got));
            length += got;
            if (length > maxBytes)
                throw tooBig();
        }
    }
    finally {
        fs.closeSync(fd);
    }
}
