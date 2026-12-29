/** Seeded random numbers, shared by egg rolls and the Sector Crawl floors. */
export function mulberry32(seed) {
    const next = function () {
        next.state = (next.state + 0x6d2b79f5) | 0;
        const a = next.state;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.state = seed | 0;
    return next;
}
export function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}
