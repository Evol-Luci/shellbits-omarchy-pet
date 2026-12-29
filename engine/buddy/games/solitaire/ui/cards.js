import { COLUMNS, cardsOf, isRed, nameOf, suitOf, suitSign } from '../rules.js';
/** Cards as text, 8 cells wide. Black and red differ in their edges and symbols, not only in colour. */
export const CARD_WIDTH = 8;
const BLANK = ' '.repeat(CARD_WIDTH);
/** 6 face-down cards and a run from King to Ace: 18 edges and one whole card. */
export const COLUMN_ROWS = 21;
const inkOf = (card) => (isRed(card) ? 'red' : 'white');
const topEdge = (card) => {
    const name = nameOf(card);
    return isRed(card) ? `╒${name.padEnd(6, '═')}╕` : `┌${name.padEnd(6, '─')}┐`;
};
const bottomEdge = (card) => {
    const name = nameOf(card);
    return isRed(card) ? `╘${name.padStart(6, '═')}╛` : `└${name.padStart(6, '─')}┘`;
};
export const cardRows = (card) => [topEdge(card), `│  ${suitSign(suitOf(card))}   │`, bottomEdge(card)];
const COVERED = '╭░░░░░░╮';
const BACK = [COVERED, '│░░░░░░│', '╰░░░░░░╯'];
const slotRows = (sign) => ['┌ ─  ─ ┐', `   ${sign}    `, '└ ─  ─ ┘'];
/** Rows of the board above the columns: the numbers, the top row and the labels. */
const TOP_ROW = 1;
const COLUMN_ROW = 5;
/** What is at a cell of the board, or null between the piles. Below a column still counts as its last card. */
export function spotAt(table, { x, y }) {
    const at = Math.floor(x / (CARD_WIDTH + 1));
    if (at >= COLUMNS)
        return null;
    if (y >= COLUMN_ROW && y < COLUMN_ROW + COLUMN_ROWS) {
        const { down, up } = table.columns[at];
        return { row: 'column', at, index: Math.max(0, Math.min(up.length - 1, y - COLUMN_ROW - down.length)) };
    }
    // The waste is as wide as two piles.
    return y >= TOP_ROW && y < TOP_ROW + 3 ? { row: 'top', at: at === 2 ? 1 : at } : null;
}
/** What the hint for a move points at. */
export function hintMarks(table, move) {
    switch (move[0]) {
        case 'draw': return { to: 'stock' };
        case 'home': {
            const from = move[1] === 'w' ? { kind: 'waste' } : { kind: 'column', column: move[1], index: table.columns[move[1]].up.length - 1 };
            return { from, to: 'home', suit: suitOf(cardsOf(table, from)[0]) };
        }
        case 'back': return { from: { kind: 'home', suit: move[1] }, to: move[2] };
        case 'put': return {
            from: move[1] === 'w' ? { kind: 'waste' } : { kind: 'column', column: move[1], index: table.columns[move[1]].up.length - move[3] },
            to: move[2],
        };
    }
}
/** The mark in front of a pile in the top row. */
function topMark({ cursor, held, hint }, at) {
    const is = (source) => (source?.kind === 'waste' && at === 1) || (source?.kind === 'home' && at === source.suit + 3);
    if (is(held))
        return '▌';
    if (is(hint?.from))
        return '◆';
    if ((hint?.to === 'stock' && at === 0) || (hint?.to === 'home' && at === (hint.suit ?? 0) + 3))
        return '◇';
    return cursor.row === 'top' && cursor.at === at ? '▸' : ' ';
}
/** The mark in front of a face-up card. `last` also stands for the empty place of an empty column. */
function columnMark({ cursor, held, hint }, column, index, last) {
    const within = (source) => source?.kind === 'column' && source.column === column && index >= source.index;
    if (within(held))
        return '▌';
    if (within(hint?.from))
        return '◆';
    if (hint?.to === column && last)
        return '◇';
    if (cursor.row !== 'column' || cursor.at !== column)
        return ' ';
    return (held ? last : cursor.index === index) ? '▸' : ' ';
}
/** The three rows of stock, waste and home piles. */
export function topRows(table, marks) {
    const stock = table.stock.length ? BACK : slotRows(table.waste.length ? '↻' : '·');
    const fan = table.waste.slice(-table.draw);
    const front = fan.at(-1);
    return [0, 1, 2].map(row => {
        const whole = (at) => { const mark = topMark(marks, at); return row === 0 || mark === '▌' ? mark : ' '; };
        const pieces = [{ mark: whole(0), text: stock[row], ink: 'gray' }];
        // Cards behind the front one show their left half, each in its own colour.
        fan.slice(0, -1).forEach((card, i) => pieces.push({ mark: i === 0 ? whole(1) : '', text: cardRows(card)[row].slice(0, 4), ink: inkOf(card) }));
        pieces.push({ mark: fan.length > 1 ? '' : whole(1), text: front === undefined ? slotRows('·')[row] : cardRows(front)[row], ink: front === undefined ? 'gray' : inkOf(front) });
        const used = Math.max(0, fan.length - 1) * 4 + CARD_WIDTH;
        pieces.push({ mark: '', text: ' '.repeat(2 * CARD_WIDTH - used + 1), ink: 'gray' });
        table.home.forEach((count, suit) => {
            const card = suit * 13 + count - 1;
            pieces.push({ mark: whole(suit + 3), text: count ? cardRows(card)[row] : slotRows(suitSign(suit))[row], ink: count ? inkOf(card) : 'gray' });
        });
        return pieces;
    });
}
/** Every row of the seven columns, always COLUMN_ROWS of them. */
export function columnRows(table, marks) {
    const columns = table.columns.map(({ down, up }, column) => {
        const rows = down.map(() => ({ mark: ' ', text: COVERED, ink: 'gray' }));
        up.forEach((card, index) => {
            const last = index === up.length - 1;
            const mark = columnMark(marks, column, index, last);
            (last ? cardRows(card) : [topEdge(card)]).forEach((text, i) => rows.push({ mark: i === 0 || mark === '▌' ? mark : ' ', text, ink: inkOf(card) }));
        });
        if (!rows.length)
            slotRows('K').forEach((text, i) => rows.push({ mark: i === 0 ? columnMark(marks, column, 0, true) : ' ', text, ink: 'gray' }));
        return rows;
    });
    return Array.from({ length: COLUMN_ROWS }, (_, y) => columns.map(rows => rows[y] ?? { mark: ' ', text: BLANK, ink: 'gray' }));
}
export function clockText(ms) {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
