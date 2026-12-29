import fs from 'fs';
/** Whether another arcade window is running under this pid. After a restart the number may belong to something else. */
export function isOtherArcade(pid) {
    if (!pid || pid === process.pid)
        return false;
    try {
        process.kill(pid, 0);
    }
    catch {
        return false;
    }
    try {
        return fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('arcade');
    }
    catch {
        return true;
    }
}
