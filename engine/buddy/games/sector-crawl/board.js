import { deepDamage, derive, isBossFloor } from './balance.js';
import { isSolid, key, tileAt } from './generation.js';
/** Reading the board: who sees what, what is about to be hit, what can be used. Nothing here changes a run. */
export const DIRS = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
export const same = (a, b) => a.x === b.x && a.y === b.y;
export const steps = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const reach = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const me = (run) => derive(run.pet, run.mutators);
/** Whether a straight look from a to b passes no wall. */
export function canSee(run, a, b) {
    let { x, y } = a;
    const dx = Math.abs(b.x - x);
    const dy = Math.abs(b.y - y);
    const sx = x < b.x ? 1 : -1;
    const sy = y < b.y ? 1 : -1;
    let err = dx - dy;
    while (x !== b.x || y !== b.y) {
        if (!(x === a.x && y === a.y)) {
            const t = tileAt(run.floor, x, y);
            if (t === '#' || t === '%')
                return false;
        }
        const e2 = 2 * err;
        if (e2 > -dy) {
            err -= dy;
            x += sx;
        }
        if (e2 < dx) {
            err += dx;
            y += sy;
        }
    }
    return true;
}
export function inView(run, at) {
    const r = me(run).vision + 0.5;
    const dx = at.x - run.player.x;
    const dy = at.y - run.player.y;
    return dx * dx + dy * dy <= r * r && canSee(run, run.player, at);
}
/** The damage an enemy's next hit would do. */
export function strength(run, e) {
    const extra = (run.mutators.includes('glass') ? 2 : 0) + (run.mutators.includes('bountiful') ? 1 : 0) + deepDamage(run.floor.number);
    const less = (e.rattled > 0 ? me(run).rattle.atk : 0) + (isRanged(e) && run.modules.includes('grounding') ? 2 : 0);
    return Math.max(1, e.atk + extra - less);
}
/** Shots, marks and beams, which a Grounding Wire softens. */
export const isRanged = (e) => e.kind === 'packet' || e.kind === 'cursor' || e.kind === 'turret' || e.kind === 'sentinel' || e.kind === 'unallocated';
/** Every tile an enemy has committed to hit this turn, by "x,y", with the damage. */
export function threatened(run) {
    const out = new Map();
    for (const e of run.floor.enemies) {
        if (e.intent.kind !== 'strike' && e.intent.kind !== 'dash')
            continue;
        for (const t of e.intent.tiles) {
            if (isSolid(tileAt(run.floor, t.x, t.y)))
                continue;
            const k = key(t.x, t.y);
            out.set(k, (out.get(k) ?? 0) + strength(run, e));
        }
    }
    return out;
}
export const enemyAt = (run, at) => run.floor.enemies.find(e => same(e, at));
/** Awake enemies near enough to matter: a held key stops walking when there are any. */
export function inDanger(run) {
    return run.floor.enemies.some(e => e.awake);
}
/** The exits of a boss floor stay shut until its boss is down. */
export const exitReady = (run) => !isBossFloor(run.floor.number) || !run.floor.enemies.some(e => e.kind === run.floor.boss);
/** The exit underfoot, or something next to the player that E would use. */
export function interactable(run) {
    const here = tileAt(run.floor, run.player.x, run.player.y);
    if ((here === '>' || here === '^') && exitReady(run))
        return { at: run.player, tile: here };
    const around = DIRS.map(d => ({ x: run.player.x + d.x, y: run.player.y + d.y }));
    for (const at of around) {
        const tile = tileAt(run.floor, at.x, at.y);
        if (tile === 'T' || tile === '?' || tile === 'R')
            return { at, tile };
    }
    const trap = run.floor.traps.find(t => t.known && around.some(a => same(a, t)));
    return trap ? { at: { x: trap.x, y: trap.y }, tile: 'trap' } : null;
}
/** The straight direction from `from` to the player, when nothing is in the way. */
export function lane(run, from) {
    const { player } = run;
    if ((from.x !== player.x) === (from.y !== player.y))
        return null;
    return canSee(run, from, player) ? { x: Math.sign(player.x - from.x), y: Math.sign(player.y - from.y) } : null;
}
