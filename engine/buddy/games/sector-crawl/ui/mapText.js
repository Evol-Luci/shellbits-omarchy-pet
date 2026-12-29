import { ENEMIES, LAST_FLOOR, isBoss } from '../balance.js';
import { enemyAt, exitReady, inView, interactable, me, same } from '../board.js';
import { ITEM_NAMES } from '../content.js';
import { key as tileKey, tileAt } from '../generation.js';
const TILE_GLYPHS = {
    '#': { text: '██', color: 'gray' },
    '%': { text: '▒▒', color: 'yellow' },
    '.': { text: '· ', color: 'gray', dim: true },
    '~': { text: '~~', color: 'blue' },
    T: { text: 'T ', color: 'cyan', bold: true },
    R: { text: 'R ', color: 'cyan', bold: true },
    '?': { text: '? ', color: 'magenta', bold: true },
    '>': { text: '> ', color: 'green', bold: true },
    '^': { text: '^ ', color: 'green', bold: true },
};
const ITEM_GLYPHS = { patch: '+ ', emp: 'e ', blink: 'b ' };
/** What the player should know about each enemy, shown when looking at it. */
const TIPS = {
    glitchbug: 'Two bites, then a BIG one. Guard against the big one.',
    packet: 'It shoots down straight lines, then has to reload. That is your moment.',
    mimic: 'Its lid is the worst part. After that it gets tired and sulks.',
    elite: 'A Glitchbug with too much coffee. It overheats.',
    hound: 'Let it charge past you or into a cracked wall first, and it starts the fight stunned. Guard when it charges.',
    worm: 'It rushes in without looking, so static hurts it. In a fight it digs in, then erupts.',
    cursor: 'It takes aim one turn and double-clicks the next. Guard, or stun it in between.',
    leech: 'It heals by drinking your signal. Hit hard while it digests.',
    turret: 'It cannot move, and on the map it hits its friends too.',
    sentinel: 'Hack a relay (R) first and it starts stunned. Its shield goes up while the beam charges, and guarding beats the beam.',
    stalker: '"::" is where it will step out. In a fight it fades, stabs, then has to turn solid again.',
    wraith: 'Shielded on even turns. Save your charge for the odd ones.',
    echo: 'It does what you did last turn. Guard, then hit it while it poses.',
    unallocated: 'Nothing touches it while the Echo is there. Guard when it erases everything, then strike.',
};
/** Tiles where something is about to appear, by "x,y". */
export const arrivals = (run) => new Set(run.floor.enemies.flatMap(e => (e.intent.kind === 'phase' ? [tileKey(e.intent.to.x, e.intent.to.y)] : [])));
export function enemyColor(e) {
    if (e.exposed > 0)
        return 'green';
    if (e.shielded)
        return 'blue';
    return ['glitchbug', 'packet', 'worm', 'cursor', 'leech'].includes(e.kind) ? 'yellow' : 'red';
}
/** What one map cell looks like. A second column of `!` marks a tile about to be hit. */
export function cellGlyph(run, at, threats, arriving) {
    const k = tileKey(at.x, at.y);
    const danger = threats.has(k);
    const mark = (g) => (danger ? `${g}!` : `${g} `);
    if (same(at, run.player))
        return { text: mark('@'), color: danger ? 'red' : 'cyan', bold: true };
    const visible = inView(run, at);
    const enemy = enemyAt(run, at);
    if (enemy && !enemy.hidden && (visible || enemy.awake))
        return { text: mark(ENEMIES[enemy.kind].glyph), color: enemyColor(enemy), bold: true };
    // A committed strike is always shown, even where it is too dark to see the floor.
    if (danger)
        return { text: '!!', color: 'red', bold: true };
    if (arriving.has(k))
        return { text: '::', color: 'magenta', bold: true };
    if (!run.floor.seen.has(k))
        return { text: '  ', color: 'gray' };
    if (enemy?.hidden || run.floor.caches.some(c => same(c, at)))
        return { text: '$ ', color: 'yellow', bold: true };
    const item = run.floor.items.find(i => same(i, at));
    if (item)
        return { text: ITEM_GLYPHS[item.kind], color: 'green', bold: true };
    if (run.floor.traps.some(t => t.known && same(t, at)))
        return { text: 'x ', color: 'red' };
    const tile = tileAt(run.floor, at.x, at.y);
    const glyph = TILE_GLYPHS[tile];
    if ((tile === '^' || tile === '>') && !exitReady(run))
        return { ...glyph, color: 'gray', bold: false };
    return visible ? glyph : { ...glyph, dim: true, bold: false };
}
export function intentText(run, e) {
    if (e.exposed > 0)
        return 'stunned, go!';
    switch (e.intent.kind) {
        case 'strike': return 'about to pounce';
        case 'dash': return 'about to charge';
        case 'phase': return 'fading out';
        case 'move': return e.shielded ? 'shielded' : 'closing in';
        default: return e.shielded ? 'shielded' : 'waiting';
    }
}
export const CAUGHT = 'It is about to catch you! Step away, or walk into it to strike first.';
/** What the use key would do where the player stands, or '' when there is nothing. */
export function useHere(run) {
    const chance = Math.round(me(run).hackChance * 100);
    switch (interactable(run)?.tile) {
        case '>': return 'Go deeper. Half your loose shards become safe.';
        case '^': return run.floor.number === LAST_FLOOR ? 'Go home.' : `Leave now with all ${run.banked + run.atRisk} shards and a bonus.`;
        case 'T': return `Hack the terminal (${chance}%, one try).`;
        case 'R': return `Cut the shield relay (${Math.min(100, chance + 10)}%, only while the shield is up).`;
        case 'trap': return `Disarm the trap (${Math.min(100, chance + 20)}%).`;
        case '?': return 'Take a closer look.';
        default: return '';
    }
}
/** The enemies the player knows about, bosses first and then the closest. */
export function nearby(run) {
    const far = (e) => (isBoss(e.kind) ? 0 : Math.hypot(e.x - run.player.x, e.y - run.player.y));
    return run.floor.enemies.filter(e => !e.hidden && (e.awake || inView(run, e))).sort((a, b) => far(a) - far(b));
}
export function describeTile(run, at, use = 'press E') {
    const k = tileKey(at.x, at.y);
    if (same(at, run.player))
        return { line: `${run.pet.name}. Doing great.` };
    const enemy = enemyAt(run, at);
    if (enemy && !enemy.hidden && (enemy.awake || inView(run, at))) {
        return { line: `${ENEMIES[enemy.kind].name}: ${enemy.hp}/${enemy.maxHp} HP, ${enemy.awake ? intentText(run, enemy) : 'asleep'}.`, tip: TIPS[enemy.kind] };
    }
    if (!run.floor.seen.has(k))
        return { line: 'Unread memory.' };
    // The label is the tell for a Mimic Cache.
    if (enemy?.hidden)
        return { line: 'A cache. Its label reads "0 bytes".' };
    const cache = run.floor.caches.find(c => same(c, at));
    if (cache)
        return { line: `A cache. Its label reads "${cache.shards} shards".` };
    const item = run.floor.items.find(i => same(i, at));
    if (item)
        return { line: `${ITEM_NAMES[item.kind]}. Walk over it to pick it up.` };
    if (run.floor.traps.some(t => t.known && same(t, at)))
        return { line: `A trap. Walk around it, or stand next to it and ${use}.` };
    return { line: tileLine(run, at) };
}
function tileLine(run, at) {
    const chance = Math.round(me(run).hackChance * 100);
    switch (tileAt(run.floor, at.x, at.y)) {
        case '#': return 'A wall.';
        case '%': return 'A cracked wall. Walk into it to break it.';
        case '~': return 'Static. It hurts to stand in, and most processes avoid it.';
        case 'T': return `A terminal. ${chance}% to unlock, one try.`;
        case 'R': return `A shield relay. ${Math.min(100, chance + 10)}% to cut while the shield is up.`;
        case '?': return 'Something out of place.';
        case '>': return exitReady(run) ? 'Stairs to the next sector.' : 'Stairs, locked while the boss is running.';
        case '^': return exitReady(run) ? 'An extraction beacon. Leaves with every shard.' : 'A dead beacon. The boss is draining it.';
        default: return 'Empty floor.';
    }
}
