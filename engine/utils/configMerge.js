/**
 * Three-way merge for buddy-config.json.
 *
 * The daemon and the terminal arcade both hold the save in memory. When one
 * of them writes, the other's changes must survive, so every save is merged:
 *   base = the version this process last synced with
 *   mine = this process's in-memory version
 *   disk = what is on disk now
 * Whatever only one side changed is kept. Counters changed by both add up.
 */
/** Numbers where both sides' changes add up (points, totals, care stats). */
const ADDITIVE = /^(total[A-Z]|globalPoints$|lifetimePoints$|bondXP$|hunger$|happiness$|health$|poopCount$|positiveInteractions$|playdatesShared$|dmExchanges$|enrichment[AB]$|lifetimeEarnings$|wins$|races$)/;
/** Additive stats that live on a 0-100 scale. */
const PERCENT = /^(hunger|happiness|health)$/;
/** Clocks and levels: the furthest along wins. */
const LATEST = /(At|Until|Update|Level|Tier|Milestone|Ms|Count)$|^bestBetWinStreak$/;
export function isPlainObject(v) {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
}
export function clone(v) {
    return v === undefined ? v : JSON.parse(JSON.stringify(v));
}
export function deepEqual(a, b) {
    if (a === b)
        return true;
    if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
    }
    if (isPlainObject(a) && isPlainObject(b)) {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const k of keys)
            if (!deepEqual(a[k], b[k]))
                return false;
        return true;
    }
    return false;
}
/** Stable identity of an array item: pets, eggs, races (id), friendships (ids), bets. */
function itemKey(item) {
    if (!isPlainObject(item))
        return null;
    if (typeof item.id === 'string')
        return `id:${item.id}`;
    if (Array.isArray(item.ids))
        return `ids:${item.ids.join('|')}`;
    if (typeof item.raceId === 'string')
        return `bet:${item.raceId}|${item.wormId}|${item.wager}|${item.time ?? ''}`;
    return null;
}
/** Key per element, or null when the array has no usable identities. */
function keyList(arr) {
    const seen = new Map();
    const keys = [];
    for (const item of arr) {
        const k = itemKey(item);
        if (k === null)
            return null;
        const n = seen.get(k) ?? 0;
        seen.set(k, n + 1);
        keys.push(n === 0 ? k : `${k}#${n}`);
    }
    return keys;
}
function mergeNumber(key, parentKey, base, mine, disk) {
    if (parentKey === 'highScores')
        return Math.max(mine, disk);
    if (parentKey === 'highScoreTimes')
        return Math.min(mine, disk);
    if (ADDITIVE.test(key)) {
        const sum = disk + (mine - (base ?? 0));
        if (PERCENT.test(key))
            return Math.max(0, Math.min(100, sum));
        return key === 'lifetimeEarnings' ? sum : Math.max(0, sum);
    }
    if (LATEST.test(key))
        return Math.max(mine, disk);
    return mine;
}
function mergePrimitiveArray(base, mine, disk) {
    const count = (arr) => {
        const m = new Map();
        for (const v of arr)
            m.set(v, (m.get(v) ?? 0) + 1);
        return m;
    };
    const inBase = count(base);
    const inMine = count(mine);
    const out = [];
    const removeLeft = new Map();
    for (const [v, n] of inBase)
        removeLeft.set(v, Math.max(0, n - (inMine.get(v) ?? 0)));
    for (const v of disk) {
        const left = removeLeft.get(v) ?? 0;
        if (left > 0)
            removeLeft.set(v, left - 1);
        else
            out.push(v);
    }
    const have = new Set(out);
    const baseLeft = new Map(inBase);
    for (const v of mine) {
        const left = baseLeft.get(v) ?? 0;
        if (left > 0) {
            baseLeft.set(v, left - 1);
            continue;
        }
        // Unlock lists are sets of names; numbers (digestion timers) may repeat.
        if (typeof v === 'string' && have.has(v))
            continue;
        out.push(v);
        have.add(v);
    }
    return out;
}
function mergeArray(key, base, mine, disk) {
    const primitive = (arr) => arr.every((v) => typeof v !== 'object' || v === null);
    if (primitive(base) && primitive(mine) && primitive(disk)) {
        if (deepEqual(mine, disk))
            return clone(disk);
        return mergePrimitiveArray(base, mine, disk);
    }
    const bk = keyList(base);
    const mk = keyList(mine);
    const dk = keyList(disk);
    if (!bk || !mk || !dk)
        return clone(mine);
    const baseBy = new Map(bk.map((k, i) => [k, base[i]]));
    const mineBy = new Map(mk.map((k, i) => [k, mine[i]]));
    const diskKeys = new Set(dk);
    const out = [];
    dk.forEach((k, i) => {
        if (mineBy.has(k))
            out.push(mergeValue(key, '', baseBy.get(k), mineBy.get(k), disk[i]));
        else if (!baseBy.has(k))
            out.push(clone(disk[i])); // added by the other side
        // else: removed here
    });
    mk.forEach((k, i) => {
        if (!diskKeys.has(k) && !baseBy.has(k))
            out.push(clone(mine[i])); // added here
    });
    return out;
}
/** All XP since hatching: level n takes n * 100 XP to leave. */
function totalXP(pet) {
    const level = pet.bondLevel ?? 1;
    return 50 * level * (level - 1) + (pet.bondXP ?? 0);
}
function mergeValue(key, parentKey, base, mine, disk) {
    if (deepEqual(mine, base))
        return clone(disk);
    if (deepEqual(disk, base))
        return clone(mine);
    // Equal results do not mean one change: two sides may both have added 1 point.
    if (base === undefined && deepEqual(mine, disk))
        return clone(disk);
    if (typeof mine === 'number' && typeof disk === 'number') {
        return mergeNumber(key, parentKey, typeof base === 'number' ? base : undefined, mine, disk);
    }
    if (Array.isArray(mine) && Array.isArray(disk)) {
        // Both sides created it from nothing (e.g. generated content): keep the saved one.
        if (!Array.isArray(base))
            return clone(disk);
        return mergeArray(key, base, mine, disk);
    }
    if (isPlainObject(mine) && isPlainObject(disk)) {
        if (!isPlainObject(base))
            return clone(disk);
        const out = {};
        for (const k of new Set([...Object.keys(disk), ...Object.keys(mine)])) {
            const v = mergeValue(k, key, base[k], mine[k], disk[k]);
            if (v !== undefined)
                out[k] = v;
        }
        if (typeof mine.bondLevel === 'number' && typeof disk.bondLevel === 'number') {
            // XP starts over at each level, so it only adds up as a total. Whatever is
            // past the next level stays in bondXP, and the level-up pays its reward.
            out.bondLevel = Math.max(mine.bondLevel, disk.bondLevel);
            out.bondXP = Math.max(0, totalXP(disk) + totalXP(mine) - totalXP(base) - totalXP({ bondLevel: out.bondLevel }));
        }
        return out;
    }
    return clone(mine);
}
/** Both sides add up, except what happens once: two devices that both noticed it are paid once. */
function mergePoints(out, base, mine, disk) {
    let twice = 0;
    let earnedTwice = 0;
    for (const key of Object.keys(mine.paidOnce ?? {})) {
        if (base.paidOnce?.[key] !== undefined || disk.paidOnce?.[key] === undefined)
            continue;
        // The two can differ, such as a longer login streak on one: the larger one stays
        const [one, other] = [mine.paidOnce[key], disk.paidOnce[key]];
        const points = Math.abs(one) < Math.abs(other) ? one : other;
        twice += points;
        if (points > 0)
            earnedTwice += points;
    }
    if (!twice && !earnedTwice)
        return;
    const sum = (key) => (disk[key] ?? 0) + (mine[key] ?? 0) - (base[key] ?? 0);
    out.globalPoints = Math.max(0, sum('globalPoints') - twice);
    out.lifetimePoints = Math.max(0, sum('lifetimePoints') - earnedTwice);
}
export function mergeConfig(base, mine, disk) {
    const out = mergeValue('', '', base, mine, disk);
    mergePoints(out, base, mine, disk);
    // An index into a merged roster must still point at a pet.
    const pets = Array.isArray(out.companions) ? out.companions.length : 0;
    if (typeof out.activeCompanionIndex === 'number' && (out.activeCompanionIndex < 0 || out.activeCompanionIndex >= pets)) {
        out.activeCompanionIndex = Math.max(0, Math.min(out.activeCompanionIndex, pets - 1));
    }
    return out;
}
/**
 * Make `target` equal to `source` while keeping object identity, so code that
 * holds a reference to the config or to a pet keeps seeing live data.
 */
export function applyInPlace(target, source) {
    if (Array.isArray(target) && Array.isArray(source)) {
        const keys = keyList(target);
        const existing = new Map();
        if (keys)
            keys.forEach((k, i) => existing.set(k, target[i]));
        const srcKeys = keyList(source);
        const next = source.map((item, i) => {
            const old = srcKeys ? existing.get(srcKeys[i]) : undefined;
            if (old !== undefined) {
                applyInPlace(old, item);
                return old;
            }
            return item;
        });
        target.length = 0;
        for (const v of next)
            target.push(v);
        return;
    }
    for (const k of Object.keys(target))
        if (!(k in source))
            delete target[k];
    for (const k of Object.keys(source)) {
        const a = target[k];
        const b = source[k];
        if ((isPlainObject(a) && isPlainObject(b)) || (Array.isArray(a) && Array.isArray(b)))
            applyInPlace(a, b);
        else
            target[k] = b;
    }
}
