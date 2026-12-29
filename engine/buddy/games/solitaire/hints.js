import { COLUMNS, cardsOf, copyTable, fits, goesHome, nameOf, play, rankOf, suitOf, topOf, } from './rules.js';
const KING = 12;
const columns = [...Array(COLUMNS).keys()];
/** Home for good: no card that is still out could want to be placed on it. */
export function safeHome(table, card) {
    const others = [0, 1, 2, 3].filter(suit => suit % 2 !== suitOf(card) % 2);
    return rankOf(card) <= 1 || others.every(suit => table.home[suit] >= rankOf(card));
}
/** Waste cards that come up by drawing on, each with the draws it takes. The first pass and the next are both covered. */
export function drawable(table) {
    const ahead = copyTable(table);
    const found = [];
    const seen = new Set();
    for (let draws = 0; !seen.has(ahead.waste.length); draws++) {
        // Drawing never changes the order of the cards, so the size of the waste says where we are.
        seen.add(ahead.waste.length);
        const card = ahead.waste.at(-1);
        if (card !== undefined && !found.some(f => f.card === card))
            found.push({ card, draws });
        if (!play(ahead, ['draw']))
            break;
    }
    return found;
}
/** The next sensible move, or null when none of the rules has one. That does not mean the deal is lost. */
export function easyMove(table) {
    const waste = table.waste.at(-1);
    const top = (column) => topOf(table, column);
    for (const c of columns)
        if (goesHome(table, top(c)) && safeHome(table, top(c)))
            return ['home', c];
    if (goesHome(table, waste) && safeHome(table, waste))
        return ['home', 'w'];
    // Uncover a card, the fullest column first. Empty a column only for a King that has none to go to.
    const kingWaits = table.columns.every(c => c.up.length > 0) && ((waste !== undefined && rankOf(waste) === KING)
        || table.columns.some(c => c.down.length > 0 && rankOf(c.up[0]) === KING));
    const fullest = [...columns].sort((a, b) => table.columns[b].down.length - table.columns[a].down.length);
    for (const from of fullest) {
        const { down, up } = table.columns[from];
        if (!up.length || (!down.length && (!kingWaits || rankOf(up[0]) === KING)))
            continue;
        for (const to of columns)
            if (to !== from && fits(table, up[0], to))
                return ['put', from, to, up.length];
    }
    for (const c of fullest)
        if (goesHome(table, top(c)))
            return ['home', c];
    if (waste !== undefined) {
        if (goesHome(table, waste))
            return ['home', 'w'];
        for (const to of columns)
            if (fits(table, waste, to))
                return ['put', 'w', to, 1];
    }
    for (const from of columns) {
        const { up } = table.columns[from];
        for (let count = 1; count < up.length; count++) {
            if (!goesHome(table, up[up.length - count - 1]))
                continue;
            for (const to of columns)
                if (to !== from && fits(table, up[up.length - count], to))
                    return ['put', from, to, count];
        }
    }
    const later = drawable(table).some(({ card, draws }) => draws > 0 && (goesHome(table, card) || columns.some(to => fits(table, card, to))));
    return later ? ['draw'] : null;
}
/** Says a move in words, as the player would do it. */
export function describeMove(table, move) {
    switch (move[0]) {
        case 'draw': return table.stock.length ? 'draw' : 'turn the waste over';
        case 'home': return `send ${nameOf(topOf(table, move[1]))} home`;
        case 'back': return `take ${nameOf(cardsOf(table, { kind: 'home', suit: move[1] })[0])} back to column ${move[2] + 1}`;
        case 'put': {
            const [, from, to, count] = move;
            const card = from === 'w' ? topOf(table, 'w') : table.columns[from].up.at(-count);
            const target = topOf(table, to);
            return `move ${nameOf(card)} ${target === undefined ? `to column ${to + 1}` : `onto ${nameOf(target)}`}`;
        }
    }
}
