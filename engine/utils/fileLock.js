import fs from 'fs';
import path from 'path';
const STALE_MS = 5_000;
/** Longer than STALE_MS, so a crashed holder is taken over instead of bypassed. */
const WAIT_MS = 8_000;
const STEP_MS = 5;
const sleeper = new Int32Array(new SharedArrayBuffer(4));
const held = new Map();
/**
 * Short cross-process lock around a synchronous step. Re-entrant within a
 * process. A lock left by a crashed process is taken over after STALE_MS. If
 * the lock cannot be had in time the step still runs: saving late beats not
 * saving, and saves are merged anyway.
 */
export function withFileLock(lockPath, fn) {
    const depth = held.get(lockPath) ?? 0;
    let acquired = false;
    if (depth === 0) {
        fs.mkdirSync(path.dirname(lockPath), { recursive: true });
        const deadline = Date.now() + WAIT_MS;
        while (!acquired) {
            try {
                fs.closeSync(fs.openSync(lockPath, 'wx'));
                acquired = true;
            }
            catch (err) {
                if (err?.code !== 'EEXIST')
                    break;
                try {
                    if (Date.now() - fs.statSync(lockPath).mtimeMs > STALE_MS) {
                        fs.unlinkSync(lockPath);
                        continue;
                    }
                }
                catch {
                    continue;
                } // released in between
                if (Date.now() >= deadline)
                    break;
                // Random waits, so one busy process cannot keep winning the lock.
                Atomics.wait(sleeper, 0, 0, 1 + Math.random() * STEP_MS);
            }
        }
    }
    held.set(lockPath, depth + 1);
    try {
        return fn();
    }
    finally {
        if (depth === 0)
            held.delete(lockPath);
        else
            held.set(lockPath, depth);
        if (acquired) {
            try {
                fs.unlinkSync(lockPath);
            }
            catch { /* taken over as stale */ }
        }
    }
}
