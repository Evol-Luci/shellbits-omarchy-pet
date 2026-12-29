import { drawable, safeHome } from './hints.js';
import { COLUMNS, copyTable, dealTable, fits, goesHome, isCleared, play, rankOf } from './rules.js';
const STEPS = 20_000;
const TRIES = 60;
/** Deals known to work, in case none is found (tests/solitaire.test.mjs checks them). */
export const SPARE_SEEDS = { 1: 1012, 3: 1012 };
const columns = [...Array(COLUMNS).keys()];
function steps(table) {
    const out = [];
    for (const from of columns) {
        const { down, up } = table.columns[from];
        const card = up.at(-1);
        if (!goesHome(table, card))
            continue;
        const step = { worth: up.length === 1 && down.length ? 60 : 30, moves: [['home', from]] };
        if (safeHome(table, card))
            return [step];
        out.push(step);
    }
    for (const { card, draws } of drawable(table)) {
        const drawing = Array.from({ length: draws }, () => ['draw']);
        if (goesHome(table, card)) {
            const step = { worth: 40 - draws * 0.3, moves: [...drawing, ['home', 'w']] };
            // Drawing three moves the other cards out of reach, so only Draw 1 may skip the alternatives.
            if (table.draw === 1 && safeHome(table, card))
                return [step];
            out.push(step);
        }
        for (const to of targets(table, card)) {
            out.push({ worth: 20 - draws * 0.3 + (rankOf(card) === 12 ? 5 : 0), moves: [...drawing, ['put', 'w', to, 1]] });
        }
    }
    for (const from of columns) {
        const { down, up } = table.columns[from];
        for (let count = 1; count <= up.length; count++) {
            const card = up[up.length - count];
            const whole = count === up.length;
            if (whole && !down.length && rankOf(card) === 12)
                continue;
            const worth = whole ? (down.length ? 50 + down.length : 15) : goesHome(table, up[up.length - count - 1]) ? 35 : 2;
            for (const to of targets(table, card, from))
                out.push({ worth, moves: [['put', from, to, count]] });
        }
    }
    for (const suit of [0, 1, 2, 3]) {
        if (table.home[suit] <= 2)
            continue;
        for (const to of columns) {
            if (table.columns[to].up.length && fits(table, suit * 13 + table.home[suit] - 1, to))
                out.push({ worth: 1, moves: [['back', suit, to]] });
        }
    }
    return out.sort((a, b) => b.worth - a.worth);
}
/** Columns that take the card. Empty ones are all the same, so one is enough. */
function targets(table, card, from = -1) {
    let empty = false;
    return columns.filter(to => {
        if (to === from || !fits(table, card, to))
            return false;
        if (table.columns[to].up.length)
            return true;
        if (empty)
            return false;
        empty = true;
        return true;
    });
}
/** Positions that play the same get the same key: the order of the columns does not matter. */
function keyOf(table) {
    const piles = table.columns.map(c => `${c.down.length}:${c.up.join('.')}`).sort().join('|');
    return `${piles}#${table.home.join('.')}#${table.draw === 1 ? '' : table.waste.length}#${table.stock.length + table.waste.length}`;
}
/**
 * Looks for a way to clear the table, knowing every card. Null means it found
 * none in time, not that there is none.
 */
export function solve(start, limitMs = Infinity) {
    const until = performance.now() + limitMs;
    const seen = new Set([keyOf(start)]);
    const path = [];
    const stack = [{ table: start, steps: steps(start), next: 0 }];
    for (let used = 0; stack.length && used < STEPS;) {
        const here = stack.at(-1);
        if (isCleared(here.table))
            return path.flat();
        const step = here.steps[here.next++];
        if (!step) {
            stack.pop();
            path.pop();
            continue;
        }
        used++;
        if (used % 64 === 0 && performance.now() > until)
            return null;
        const table = copyTable(here.table);
        if (!step.moves.every(move => play(table, move)))
            continue;
        const key = keyOf(table);
        if (seen.has(key))
            continue;
        seen.add(key);
        path.push(step.moves);
        stack.push({ table, steps: steps(table), next: 0 });
    }
    return null;
}
/** A new deal that can be won. */
export function findDeal(draw, random = Math.random) {
    for (let i = 0; i < TRIES; i++) {
        const seed = Math.floor(random() * 0x7fffffff);
        if (solve(dealTable(seed, draw)))
            return seed;
    }
    return SPARE_SEEDS[draw];
}
