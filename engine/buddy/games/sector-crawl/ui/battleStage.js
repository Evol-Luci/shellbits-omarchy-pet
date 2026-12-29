import { headAnchor, renderSprite, spriteFrameCount } from '../../../sprites.js';
import { RARITY_COLORS } from '../../../types.js';
import { ENEMIES } from '../balance.js';
import { MAX_CHARGE } from '../battle.js';
import { FOE_ART } from './foeArt.js';
import { bar } from './parts.js';
/**
 * Draws a battle as a grid of coloured characters: the pet in front on the left,
 * the enemies further back on the right. A picture depends only on the step being
 * played and how far along it is, so it can be drawn, skipped and tested at will.
 */
export const STAGE_WIDTH = 90;
export const STAGE_HEIGHT = 15;
export const FRAME_MS = 70;
class Canvas {
    cells = Array.from({ length: STAGE_HEIGHT }, () => Array.from({ length: STAGE_WIDTH }, () => ({ ch: ' ' })));
    put(x, y, text, ink = {}, blank = false) {
        [...text].forEach((ch, i) => {
            const cell = this.cells[Math.round(y)]?.[Math.round(x) + i];
            if (cell && (blank || ch !== ' '))
                Object.assign(cell, { color: undefined, bold: undefined, dim: undefined }, ink, { ch });
        });
    }
    /** A drawing. The space inside its outline is solid, so nothing behind it shows through. */
    sprite(x, y, rows, ink, keep = () => true) {
        rows.forEach((row, r) => {
            const from = row.search(/\S/);
            if (from < 0)
                return;
            [...row.trimEnd()].forEach((ch, c) => { if (c >= from && keep(c, r))
                this.put(x + c, y + r, ch, ink, true); });
        });
    }
    rows() {
        return this.cells.map(row => {
            const out = [];
            for (const { ch, ...ink } of row) {
                const last = out[out.length - 1];
                if (last && last.color === ink.color && last.bold === ink.bold && last.dim === ink.dim)
                    last.text += ch;
                else
                    out.push({ text: ch, ...ink });
            }
            return out;
        });
    }
}
/** How many pictures each step takes. */
export const LENGTH = { open: 11, hit: 12, skill: 13, guard: 7, heal: 9, rest: 7, away: 9, won: 11 };
/** The picture in which a hit lands. */
export const IMPACT = 4;
const PET_X = 11;
const PET_FLOOR = STAGE_HEIGHT - 1;
const FOE_FLOOR = 10;
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const width = (rows) => Math.max(0, ...rows.map(r => r.length));
const FLIP = { '(': ')', ')': '(', '<': '>', '>': '<', '/': '\\', '\\': '/', '[': ']', ']': '[', '{': '}', '}': '{', '`': '´', '´': '`' };
const mirrored = (rows) => rows.map(r => [...r.padEnd(12)].reverse().map(c => FLIP[c] ?? c).join(''));
export function foeRows(kind, tick, pet) {
    if (kind === 'echo')
        return mirrored(pet ? renderSprite(pet, 0, tick % 8 < 4 ? '×' : 'x') : ['   .--.   ', '  ( ?? )  ', '   `--´   ']);
    return FOE_ART[kind].frames[tick % 10 < 5 ? 0 : 1];
}
/** Where each enemy stands: alone a little off centre, two side by side. */
function foeSpots(kinds, pet) {
    const wide = kinds.map(k => width(foeRows(k, 0, pet)));
    if (wide.length < 2)
        return [Math.round(64 - (wide[0] ?? 0) / 2)];
    const start = STAGE_WIDTH - 2 - wide[0] - wide[1] - 3;
    return [start, start + wide[0] + 3];
}
function backdrop(c, act) {
    const ink = { color: 'gray', dim: true };
    for (let y = 0; y < FOE_FLOOR; y++) {
        for (let x = 36; x < STAGE_WIDTH; x++) {
            const n = noise(x, y);
            if (act === 1 && n > 0.975)
                c.put(x, y, '.', ink);
            if (act === 2 && (x - 36) % 9 === 0)
                c.put(x, y, '│', ink);
            if (act === 2 && y % 4 === 3 && (x - 36) % 9 !== 0)
                c.put(x, y, '─', ink);
            if (act >= 3 && n > 0.965)
                c.put(x, y, n > 0.985 ? '+' : '·', ink);
        }
    }
}
/** Something flying, buzzing or lighting up between the two sides. */
function effect(c, beat, t, from, to, color) {
    const at = (p) => ({ x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p });
    if (beat.fx === 'shot' && t <= IMPACT) {
        const p = at(t / IMPACT);
        c.put(p.x, p.y, '◆', { color, bold: true });
        const tail = at(Math.max(0, t / IMPACT - 0.12));
        c.put(tail.x, tail.y, '·', { color });
    }
    if (beat.fx === 'beam' && t >= 2 && t <= IMPACT + 1) {
        for (let i = 0; i <= 40; i++) {
            const p = at(i / 40);
            c.put(p.x, p.y, t % 2 ? '═' : '─', { color, bold: true });
        }
    }
    if (beat.fx === 'wave' && t <= IMPACT + 1) {
        const mark = to.x > from.x ? ')' : '(';
        for (let i = 0; i < 3; i++) {
            const p = at(Math.max(0, Math.min(1, t / IMPACT - i * 0.15)));
            for (let dy = -1; dy <= 1; dy++)
                c.put(p.x - Math.abs(dy) * Math.sign(to.x - from.x), p.y + dy, mark, { color, bold: true });
        }
    }
}
function impact(c, t, x, y) {
    const step = t - IMPACT;
    if (step === 0)
        c.put(x - 1, y, '\\|/', { color: 'white', bold: true }, true);
    if (step === 0 || step === 1) {
        c.put(x - 3, y, '--', { color: 'white', bold: true });
        c.put(x + 2, y, '--', { color: 'white', bold: true });
    }
    if (step === 1) {
        c.put(x - 2, y - 1, '\\', { color: 'yellow', bold: true });
        c.put(x + 2, y - 1, '/', { color: 'yellow', bold: true });
        c.put(x - 2, y + 1, '/', { color: 'yellow', bold: true });
        c.put(x + 2, y + 1, '\\', { color: 'yellow', bold: true });
    }
}
const amount = (n) => (n > 0 ? `+${n}` : `${-n}`);
/** One picture. Without a beat it is the quiet moment in which you choose. */
export function drawStage({ stage, beat, t = 0, tick = 0, pet, petName, act, target, weak }) {
    const c = new Canvas();
    backdrop(c, act);
    const landed = !beat || t >= IMPACT;
    const now = beat ? (landed ? beat.after : beat.before) : stage;
    // Whoever just fell stays in the picture until it has come apart.
    const shown = beat ? [...beat.before.foes, ...beat.after.foes.filter(f => !beat.before.foes.some(o => o.id === f.id))] : stage.foes;
    const spots = foeSpots(shown.map(f => f.kind), pet);
    const petActs = beat?.actor === 'pet';
    const striking = beat?.kind === 'hit' || beat?.kind === 'skill';
    const lunge = striking && beat.fx === 'lunge' ? [0, 3, 8, 12, 12, 7, 3, 0][t] ?? 0 : 0;
    // ── the enemies ──
    c.put(38, FOE_FLOOR, '▁'.repeat(50), { color: 'gray', dim: true });
    const middles = new Map();
    // Whoever moves is drawn last, in front of the other.
    const order = shown.map((f, i) => ({ f, i })).sort((a, b) => Number(a.f.id === beat?.actor) - Number(b.f.id === beat?.actor));
    order.forEach(({ f, i }) => {
        const rows = foeRows(f.kind, tick + i * 3, pet);
        const top = FOE_FLOOR - rows.length;
        const live = now.foes.find(o => o.id === f.id);
        const change = beat?.deltas[f.id] ?? 0;
        const hurt = striking && change < 0 && t >= IMPACT && t < IMPACT + 4;
        const acting = beat?.actor === f.id;
        let x = spots[i];
        if (beat?.kind === 'open')
            x += Math.max(0, 7 - t) * 5;
        if (hurt)
            x += t % 2 ? 1 : -1;
        if (acting)
            x -= lunge * 1.5;
        middles.set(f.id, { x: spots[i] + width(rows) / 2, y: top + rows.length / 2 });
        const gone = !beat?.after.foes.some(o => o.id === f.id) && Boolean(beat) && beat.kind !== 'away';
        const fade = gone && landed ? (t - IMPACT) / (LENGTH[beat.kind] - IMPACT - 1) : 0;
        const color = hurt ? 'white' : f.stunned && !gone ? 'gray' : FOE_ART[f.kind].color;
        c.sprite(x, top, rows, { color, bold: true }, (cx, cy) => noise(cx + 5, cy + 3) >= fade);
        if (live?.shielded)
            rows.forEach((_, r) => c.put(x - 2, top + r, r === 0 ? '/' : r === rows.length - 1 ? '\\' : '|', { color: 'blue', bold: true }));
        if (live?.stunned)
            c.put(x + width(rows) / 2 - 2, Math.max(0, top - 1), tick % 4 < 2 ? '* + *' : '+ * +', { color: 'yellow' });
        if (acting && beat?.kind === 'rest' && !f.stunned)
            c.put(x + width(rows) / 2 - 1, Math.max(0, top - 1), '...', { color: 'gray' });
        if (!beat && target === f.id && shown.length > 1)
            c.put(spots[i] + width(rows) / 2, Math.max(0, top - 1), '▼', { color: 'cyan', bold: true });
    });
    // ── the pet ──
    const eye = beat?.kind === 'won' ? '^' : !petActs && striking && t >= IMPACT && t < IMPACT + 4 && (beat?.deltas.pet ?? 0) < 0 ? '×' : undefined;
    const sprite = pet ? renderSprite(pet, beat ? 0 : Math.floor(tick / 8) % spriteFrameCount(pet.species), eye) : ['  .--.', ' ( oo )', '  `--´'];
    const top = PET_FLOOR - sprite.length;
    const petHurt = !petActs && striking && t >= IMPACT && t < IMPACT + 4 && (beat?.deltas.pet ?? 0) < 0;
    let petX = PET_X;
    if (petActs && striking)
        petX += lunge;
    if (petHurt)
        petX += t % 2 ? -1 : 1;
    if (beat?.kind === 'away')
        petX -= t * 3;
    if (beat?.kind === 'open')
        petX -= Math.max(0, 7 - t) * 3;
    const hop = beat?.kind === 'won' && t % 4 < 2 ? 1 : 0;
    c.put(PET_X - 7, PET_FLOOR, '▀'.repeat(28), { color: 'gray' });
    c.sprite(petX, top - hop, sprite, { color: petHurt ? 'red' : pet?.shiny ? 'yellow' : pet ? RARITY_COLORS[pet.rarity] : 'cyan', bold: true });
    const petMid = { x: PET_X + (pet ? headAnchor(pet.species) : 4), y: PET_FLOOR - 3 };
    const braced = now.guarding || (petActs && beat?.kind === 'guard' && beat.after.guarding);
    if (braced)
        sprite.forEach((_, r) => c.put(petX + 14, top + r, r === 0 ? '\\' : r === sprite.length - 1 ? '/' : '|', { color: 'cyan', bold: true }));
    // ── what flies between them ──
    if (beat && striking) {
        const foeMid = middles.get(petActs ? beat.target ?? shown[0]?.id ?? -1 : beat.actor) ?? { x: 64, y: 5 };
        if (petActs)
            effect(c, beat, t, { x: petMid.x + 8, y: petMid.y }, foeMid, 'cyan');
        else
            effect(c, beat, t, { x: foeMid.x - 6, y: foeMid.y }, { x: petMid.x + 6, y: petMid.y }, 'red');
        const hits = petActs ? shown.filter(f => beat.deltas[f.id]).map(f => middles.get(f.id)) : beat.deltas.pet ? [petMid] : [];
        for (const m of hits)
            impact(c, t, m.x, m.y);
    }
    if (beat && landed) {
        const rise = Math.min(3, Math.floor((t - IMPACT) / 2));
        for (const [id, m] of [['pet', petMid], ...middles]) {
            const change = beat.deltas[id];
            if (change)
                c.put(m.x - 2, Math.max(0, m.y - 1 - rise), ` ${amount(change)} `, { color: change > 0 ? 'green' : 'white', bold: true }, true);
        }
    }
    // Nothing changed, so say why the blow did nothing.
    if (beat?.kind === 'hit' && landed && !Object.keys(beat.deltas).length) {
        const m = petActs ? middles.get(beat.target ?? -1) : petMid;
        if (m)
            c.put(m.x - 3, Math.max(0, m.y - 2), petActs || beat.after.shields < beat.before.shields ? ' BLOCK ' : ' MISS ', { color: 'white', bold: true }, true);
    }
    if (beat?.kind === 'heal')
        for (let i = 0; i < 5; i++)
            c.put(PET_X - 1 + i * 3, PET_FLOOR - 1 - ((t + i * 2) % 7), '+', { color: 'green', bold: true });
    // ── who is who ──
    const slide = (id, hp) => {
        if (!beat || !beat.deltas[id])
            return hp(now);
        const p = Math.max(0, Math.min(1, (t - IMPACT + 1) / 5));
        return Math.round(hp(beat.before) + (hp(beat.after) - hp(beat.before)) * p);
    };
    shown.forEach((f, i) => {
        const y = i * 4;
        const live = now.foes.find(o => o.id === f.id) ?? f;
        const hp = slide(f.id, s => s.foes.find(o => o.id === f.id)?.hp ?? (beat?.before === s ? f.hp : 0));
        c.put(1, y, ENEMIES[f.kind].name, { bold: true, color: !beat && target === f.id ? 'cyan' : undefined });
        if (weak?.[f.kind])
            c.put(2 + ENEMIES[f.kind].name.length, y, `weak: ${weak[f.kind]}`, { color: 'gray' });
        c.put(1, y + 1, `HP ${bar(hp, f.maxHp, 16)} ${hp}/${f.maxHp}`, { color: hp <= f.maxHp * 0.35 ? 'red' : 'green' });
        // The warning is the heart of the fight: capitals and red for the big ones.
        const big = live.next === live.next.toUpperCase();
        if (!beat)
            c.put(1, y + 2, `${big ? '!! ' : ''}Next: ${live.next}${live.shielded ? ' (shield up)' : live.open ? ' (open!)' : ''}`, { color: big ? 'red' : live.open ? 'green' : live.shielded ? 'blue' : 'yellow', bold: big || live.open });
    });
    const hp = slide('pet', s => s.hp);
    const low = hp <= now.maxHp * 0.35;
    c.put(56, 11, petName, { bold: true });
    if (now.shields)
        c.put(58 + petName.length, 11, `shield ${now.shields}`, { color: 'blue' });
    c.put(56, 12, `HP ${bar(hp, now.maxHp, 20)} ${hp}/${now.maxHp}`, { color: low ? 'red' : 'green', bold: true });
    c.put(56, 13, `Charge ${'●'.repeat(now.charge)}${'○'.repeat(MAX_CHARGE - now.charge)}`, { color: 'cyan' });
    // A quick wipe from the map into the fight.
    if (beat?.kind === 'open' && t < 5) {
        for (let y = 0; y < STAGE_HEIGHT; y++) {
            const edge = Math.round((t / 5) * STAGE_WIDTH);
            for (let x = 0; x < STAGE_WIDTH; x++)
                if ((y % 2 ? x : STAGE_WIDTH - 1 - x) >= edge)
                    c.put(x, y, '█', { color: t % 2 ? 'cyan' : 'white' });
        }
    }
    return c.rows();
}
