/** The rules of 2048. */
export const SIZE = 4;
function empty() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}
/** Two tiles to start with. */
export const newBoard = () => addRandom(addRandom(empty()));
export function addRandom(b) {
    const empties = [];
    for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
            if (b[r][c] === 0)
                empties.push([r, c]);
    if (empties.length === 0)
        return b;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    const next = b.map(row => [...row]);
    next[r][c] = Math.random() < 0.9 ? 2 : 4;
    return next;
}
function slideRow(row) {
    const vals = row.filter(v => v !== 0);
    let score = 0;
    const merged = [];
    let i = 0;
    while (i < vals.length) {
        if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
            const v = vals[i] * 2;
            merged.push(v);
            score += v;
            i += 2;
        }
        else {
            merged.push(vals[i]);
            i++;
        }
    }
    while (merged.length < SIZE)
        merged.push(0);
    return { result: merged, score };
}
export function move(b, dir) {
    let totalScore = 0;
    let moved = false;
    let result = b.map(row => [...row]);
    const rotateRight = (m) => Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_, c) => m[SIZE - 1 - c][r]));
    const rotateLeft = (m) => Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_, c) => m[c][SIZE - 1 - r]));
    if (dir === 'right')
        result = rotateRight(rotateRight(result));
    if (dir === 'up')
        result = rotateLeft(result);
    if (dir === 'down')
        result = rotateRight(result);
    result = result.map(row => {
        const { result: slid, score } = slideRow(row);
        totalScore += score;
        if (slid.join() !== row.join())
            moved = true;
        return slid;
    });
    if (dir === 'right')
        result = rotateLeft(rotateLeft(result));
    if (dir === 'up')
        result = rotateRight(result);
    if (dir === 'down')
        result = rotateLeft(result);
    return { board: result, score: totalScore, moved };
}
export function hasValidMove(b) {
    for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++) {
            if (b[r][c] === 0)
                return true;
            if (c + 1 < SIZE && b[r][c] === b[r][c + 1])
                return true;
            if (r + 1 < SIZE && b[r][c] === b[r + 1][c])
                return true;
        }
    return false;
}
export function bestTile(b) {
    return Math.max(...b.flat());
}
