import { mulberry32 } from '../../../utils/rng.js';
export const COLUMNS = 7;
export const DECK = 52;
const KING = 12;
const SUITS = ['♠', '♡', '♣', '♢'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const suitOf = (card) => Math.floor(card / 13);
export const rankOf = (card) => card % 13;
export const isRed = (card) => suitOf(card) % 2 === 1;
export const suitSign = (suit) => SUITS[suit];
export const nameOf = (card) => RANKS[rankOf(card)] + suitSign(suitOf(card));
const columnNumbers = [...Array(COLUMNS).keys()];
export function dealTable(seed, draw) {
    const random = mulberry32(seed);
    const deck = [...Array(DECK).keys()];
    for (let i = DECK - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const columns = columnNumbers.map(i => {
        const cards = deck.splice(0, i + 1);
        return { down: cards.slice(0, -1), up: cards.slice(-1) };
    });
    return { draw, columns, stock: deck.reverse(), waste: [], home: [0, 0, 0, 0] };
}
export function copyTable(table) {
    return {
        draw: table.draw,
        columns: table.columns.map(c => ({ down: [...c.down], up: [...c.up] })),
        stock: [...table.stock],
        waste: [...table.waste],
        home: [...table.home],
    };
}
export const cardsHome = (table) => table.home.reduce((sum, n) => sum + n, 0);
export const isCleared = (table) => cardsHome(table) === DECK;
export const faceDown = (table) => table.columns.reduce((sum, c) => sum + c.down.length, 0);
export const goesHome = (table, card) => card !== undefined && table.home[suitOf(card)] === rankOf(card);
export const topOf = (table, from) => (from === 'w' ? table.waste : table.columns[from].up).at(-1);
/** Whether `card` may be placed on column `to`. */
export function fits(table, card, to) {
    const target = table.columns[to].up.at(-1);
    if (target === undefined)
        return rankOf(card) === KING;
    return isRed(target) !== isRed(card) && rankOf(target) === rankOf(card) + 1;
}
const isColumn = (n) => Number.isInteger(n) && n >= 0 && n < COLUMNS;
/** Turns over a face-down card that has just been uncovered. */
function uncover(column) {
    if (!column.up.length && column.down.length)
        column.up.push(column.down.pop());
}
/** Plays a move on the table. Returns false, and changes nothing, when it is not allowed. */
export function play(table, move) {
    switch (move[0]) {
        case 'draw':
            if (table.stock.length)
                table.waste.push(...table.stock.splice(-table.draw).reverse());
            else if (table.waste.length) {
                table.stock = table.waste.reverse();
                table.waste = [];
            }
            else
                return false;
            return true;
        case 'home': {
            const from = move[1];
            if (from !== 'w' && !isColumn(from))
                return false;
            const card = topOf(table, from);
            if (!goesHome(table, card))
                return false;
            if (from === 'w')
                table.waste.pop();
            else {
                table.columns[from].up.pop();
                uncover(table.columns[from]);
            }
            table.home[suitOf(card)]++;
            return true;
        }
        case 'put': {
            const [, from, to, count] = move;
            if (!isColumn(to) || (from !== 'w' && !isColumn(from)) || from === to)
                return false;
            const cards = from === 'w' ? table.waste : table.columns[from].up;
            if (!Number.isInteger(count) || count < 1 || count > (from === 'w' ? Math.min(1, cards.length) : cards.length))
                return false;
            if (!fits(table, cards[cards.length - count], to))
                return false;
            table.columns[to].up.push(...cards.splice(-count));
            if (from !== 'w')
                uncover(table.columns[from]);
            return true;
        }
        case 'back': {
            const [, suit, to] = move;
            const count = table.home[suit];
            if (!count || !isColumn(to))
                return false;
            const card = suit * 13 + count - 1;
            if (!fits(table, card, to))
                return false;
            table.home[suit]--;
            table.columns[to].up.push(card);
            return true;
        }
        default:
            return false;
    }
}
/** The position after `moves`, or null when they are not a legal game. */
export function replay(seed, draw, moves) {
    const table = dealTable(seed, draw);
    return moves.every(move => play(table, move)) ? table : null;
}
/** The cards that come along when `source` is picked up. */
export function cardsOf(table, source) {
    if (source.kind === 'waste')
        return table.waste.slice(-1);
    if (source.kind === 'home')
        return table.home[source.suit] ? [source.suit * 13 + table.home[source.suit] - 1] : [];
    return table.columns[source.column].up.slice(source.index);
}
/**
 * The move that puts `source` on column `to`. When the whole run does not fit
 * but a lower part does, that part moves. A run has every rank once, so there is
 * never more than one part that fits.
 */
export function dropMove(table, source, to) {
    if (source.kind === 'column' && source.column === to)
        return null;
    const cards = cardsOf(table, source);
    const at = cards.findIndex(card => fits(table, card, to));
    if (at === -1)
        return null;
    if (source.kind === 'home')
        return ['back', source.suit, to];
    return ['put', source.kind === 'waste' ? 'w' : source.column, to, cards.length - at];
}
/** The move that sends the last card of `source` home, if it is that card's turn. The cards above it stay. */
export function homeMove(table, source) {
    const cards = cardsOf(table, source);
    if (source.kind === 'home' || !goesHome(table, cards.at(-1)))
        return null;
    return ['home', source.kind === 'waste' ? 'w' : source.column];
}
/** The first card that can go home: the waste, then the columns from left to right. */
export function anyHomeMove(table) {
    const from = ['w', ...columnNumbers].find(f => goesHome(table, topOf(table, f)));
    return from === undefined ? null : ['home', from];
}
export function whyNoDrop(table, source, to) {
    const card = cardsOf(table, source)[0];
    if (card === undefined)
        return 'Nothing to move.';
    if (!table.columns[to].up.length)
        return 'Only a King goes in an empty column.';
    if (rankOf(card) === KING)
        return `${nameOf(card)} needs an empty column.`;
    return `${nameOf(card)} needs a ${isRed(card) ? 'black' : 'red'} ${RANKS[rankOf(card) + 1]}.`;
}
export function whyNotHome(table, source) {
    const card = cardsOf(table, source).at(-1);
    if (card === undefined)
        return 'No card to send home.';
    if (source.kind === 'home')
        return 'That card is home already.';
    return `${nameOf(suitOf(card) * 13 + table.home[suitOf(card)])} goes home first.`;
}
/**
 * The moves that end the game without any more thinking: every card is face up,
 * and sending cards home, drawing where needed, is enough. Null when it is not.
 */
export function finishingMoves(table) {
    if (faceDown(table) > 0)
        return null;
    const rest = copyTable(table);
    const moves = [];
    let idle = 0;
    while (!isCleared(rest)) {
        const home = anyHomeMove(rest);
        idle = home ? 0 : idle + 1;
        // Two passes through the stock without a card home: it would go round for ever.
        if (idle > 2 * (rest.stock.length + rest.waste.length) + 4)
            return null;
        const move = home ?? ['draw'];
        if (!play(rest, move))
            return null;
        moves.push(move);
    }
    return moves;
}
