/** Formats a solve time in ms as `m:ss.t` (e.g. 83400 -> "1:23.4"). Dependency-free. */
export function formatSolveTime(ms) {
    const safe = Math.max(0, Math.floor(Number.isFinite(ms) ? ms : 0));
    const tenths = Math.floor(safe / 100);
    const minutes = Math.floor(tenths / 600);
    const seconds = Math.floor((tenths % 600) / 10);
    return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}
