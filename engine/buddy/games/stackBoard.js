/** The rules of ByteStack: the pieces, the board, and what time does to them. */
export const STACK_W = 10;
const W = STACK_W;
export const STACK_H = 20;
const H = STACK_H;
const DAS_MS = 135;
const ARR_MS = 42;
const SOFT_DROP_MS = 45;
const LOCK_DELAY_MS = 350;
const MAX_LOCK_RESETS = 8;
// Standard Tetromino shapes: I, J, L, O, S, T, Z
const TETROMINOS = {
    I: { shape: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], color: 'cyan' },
    J: { shape: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], color: 'blue' },
    L: { shape: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], color: 'yellow' },
    O: { shape: [[1, 1], [1, 1]], color: 'yellow' },
    S: { shape: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], color: 'green' },
    T: { shape: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], color: 'magenta' },
    Z: { shape: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], color: 'red' },
};
const TETROMINO_KEYS = Object.keys(TETROMINOS);
export function createShuffledBag() {
    const keys = [...TETROMINO_KEYS];
    for (let i = keys.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    return keys.map(key => ({ key, shape: TETROMINOS[key].shape.map(r => [...r]), color: TETROMINOS[key].color }));
}
export function createEmptyGrid() {
    return Array.from({ length: H }, () => Array(W).fill(null));
}
export function isValidMove(shape, pos, currentGrid) {
    for (let y = 0; y < shape.length; y++) {
        for (let x = 0; x < shape[y].length; x++) {
            if (shape[y][x]) {
                const newX = pos.x + x;
                const newY = pos.y + y;
                if (newX < 0 || newX >= W || newY >= H || (newY >= 0 && currentGrid[newY][newX])) {
                    return false;
                }
            }
        }
    }
    return true;
}
export function rotateShapeCW(shape) {
    const rows = shape.length;
    const cols = shape[0].length;
    const result = Array.from({ length: cols }, () => Array(rows).fill(0));
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            result[x][rows - 1 - y] = shape[y][x];
        }
    }
    return result;
}
export function rotateShapeCCW(shape) {
    const rows = shape.length;
    const cols = shape[0].length;
    const result = Array.from({ length: cols }, () => Array(rows).fill(0));
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            result[cols - 1 - x][y] = shape[y][x];
        }
    }
    return result;
}
export function computeGhostY(shape, pos, grid) {
    let y = pos.y;
    while (isValidMove(shape, { x: pos.x, y: y + 1 }, grid)) {
        y += 1;
    }
    return y;
}
const WALL_KICK_OFFSETS = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [-2, 0],
    [2, 0],
    [0, -1],
    [-1, -1],
    [1, -1],
];
function spawnPos(shape) {
    return { x: Math.floor(W / 2) - Math.floor(shape[0].length / 2), y: 0 };
}
const drawFromBag = (bag) => {
    if (bag.length < 7)
        bag.push(...createShuffledBag());
    return bag.shift();
};
export function newStackRun() {
    const bag = [...createShuffledBag(), ...createShuffledBag()];
    const first = drawFromBag(bag);
    return {
        bag, grid: createEmptyGrid(), activePiece: { ...first, pos: spawnPos(first.shape) }, nextPiece: drawFromBag(bag), holdPiece: null, canHold: true,
        score: 0, lines: 0, level: 1, full: false, gravityAccumMs: 0, lockAccumMs: 0, lockResets: 0, dasDir: 0, dasMs: 0, arrAccumMs: 0, softDropAccumMs: 0,
    };
}
const isGrounded = (s) => !isValidMove(s.activePiece.shape, { x: s.activePiece.pos.x, y: s.activePiece.pos.y + 1 }, s.grid);
function resetLockIfGrounded(s) {
    if (isGrounded(s) && s.lockResets < MAX_LOCK_RESETS) {
        s.lockAccumMs = 0;
        s.lockResets += 1;
    }
}
function tryMoveX(s, dx) {
    const pos = { x: s.activePiece.pos.x + dx, y: s.activePiece.pos.y };
    if (!isValidMove(s.activePiece.shape, pos, s.grid))
        return false;
    s.activePiece = { ...s.activePiece, pos };
    resetLockIfGrounded(s);
    return true;
}
function sink(s) {
    const pos = { x: s.activePiece.pos.x, y: s.activePiece.pos.y + 1 };
    if (!isValidMove(s.activePiece.shape, pos, s.grid))
        return false;
    s.activePiece = { ...s.activePiece, pos };
    return true;
}
/** The first step of a move to the side. The next ones come from advance() while the key is down. */
export function shift(s, dir) {
    s.dasDir = dir;
    s.dasMs = 0;
    s.arrAccumMs = 0;
    return tryMoveX(s, dir);
}
/** The first step down. */
export function softDrop(s) {
    s.softDropAccumMs = 0;
    if (!sink(s))
        return false;
    s.gravityAccumMs = 0;
    return true;
}
export function rotate(s, ccw = false) {
    const shape = ccw ? rotateShapeCCW(s.activePiece.shape) : rotateShapeCW(s.activePiece.shape);
    for (const [kx, ky] of WALL_KICK_OFFSETS) {
        const pos = { x: s.activePiece.pos.x + kx, y: s.activePiece.pos.y + ky };
        if (isValidMove(shape, pos, s.grid)) {
            s.activePiece = { ...s.activePiece, shape, pos };
            resetLockIfGrounded(s);
            return true;
        }
    }
    return false;
}
/** Drops the piece to where its shadow is. Returns how many lines went. */
export function hardDrop(s) {
    s.activePiece = { ...s.activePiece, pos: { x: s.activePiece.pos.x, y: computeGhostY(s.activePiece.shape, s.activePiece.pos, s.grid) } };
    return lockPiece(s);
}
/** Puts the piece aside, once per piece. */
export function hold(s) {
    if (!s.canHold)
        return false;
    s.canHold = false;
    const { key } = s.activePiece;
    const next = s.holdPiece ?? s.nextPiece;
    if (!s.holdPiece)
        s.nextPiece = drawFromBag(s.bag);
    s.holdPiece = { key, shape: TETROMINOS[key].shape.map(r => [...r]), color: TETROMINOS[key].color };
    s.activePiece = { ...next, pos: spawnPos(next.shape) };
    s.gravityAccumMs = 0;
    s.lockAccumMs = 0;
    s.lockResets = 0;
    return true;
}
const LINE_SCORES = [0, 40, 100, 300, 1200];
function lockPiece(s) {
    const { shape, pos, color } = s.activePiece;
    const grid = s.grid.map(row => [...row]);
    shape.forEach((row, y) => row.forEach((cell, x) => {
        if (cell && pos.y + y >= 0)
            grid[pos.y + y][pos.x + x] = { color };
    }));
    const kept = grid.filter(row => row.some(cell => cell === null));
    const cleared = H - kept.length;
    while (kept.length < H)
        kept.unshift(Array(W).fill(null));
    s.grid = kept;
    s.lines += cleared;
    s.score += LINE_SCORES[cleared] * s.level;
    if (cleared)
        s.level = Math.floor(s.lines / 10) + 1;
    s.canHold = true;
    s.gravityAccumMs = 0;
    s.lockAccumMs = 0;
    s.lockResets = 0;
    const next = s.nextPiece;
    const spawned = { ...next, pos: spawnPos(next.shape) };
    if (!isValidMove(spawned.shape, spawned.pos, s.grid)) {
        s.full = true;
    }
    else {
        s.activePiece = spawned;
        s.nextPiece = drawFromBag(s.bag);
    }
    return cleared;
}
/** Plays on for `dtMs`, with the keys that are down. `lines` are those that went, `changed` asks for a new picture. */
export function advance(s, dtMs, axis, dropping) {
    let changed = false;
    // DAS + ARR horizontal movement when held
    if (axis !== s.dasDir) {
        s.dasDir = axis;
        s.dasMs = 0;
        s.arrAccumMs = 0;
    }
    else if (axis !== 0) {
        s.dasMs += dtMs;
        if (s.dasMs >= DAS_MS) {
            s.arrAccumMs += dtMs;
            while (s.arrAccumMs >= ARR_MS) {
                s.arrAccumMs -= ARR_MS;
                if (!tryMoveX(s, axis))
                    break;
                changed = true;
            }
        }
    }
    if (dropping) {
        s.softDropAccumMs += dtMs;
        while (s.softDropAccumMs >= SOFT_DROP_MS) {
            s.softDropAccumMs -= SOFT_DROP_MS;
            if (!sink(s))
                break;
            s.gravityAccumMs = 0;
            changed = true;
        }
    }
    else {
        s.softDropAccumMs = 0;
    }
    // Gravity & lock delay
    if (isGrounded(s)) {
        s.lockAccumMs += dtMs;
        if (s.lockAccumMs >= LOCK_DELAY_MS)
            return { changed: true, lines: lockPiece(s) };
    }
    else {
        s.lockAccumMs = 0;
        const dropSpeedMs = Math.max(100, 800 - (s.level - 1) * 50);
        s.gravityAccumMs += dtMs;
        if (s.gravityAccumMs >= dropSpeedMs) {
            s.gravityAccumMs -= dropSpeedMs;
            if (sink(s))
                changed = true;
        }
    }
    return { changed, lines: 0 };
}
/** The board with the piece on it, and its shadow where it would land. */
export function stackPicture(s) {
    const out = s.grid.map(row => [...row]);
    const { shape, pos, color } = s.activePiece;
    const paint = (top, cell) => shape.forEach((row, y) => row.forEach((on, x) => {
        if (!on || !out[top + y])
            return;
        if (!cell.ghost || !out[top + y][pos.x + x])
            out[top + y][pos.x + x] = cell;
    }));
    if (!s.full)
        paint(computeGhostY(shape, pos, s.grid), { color, ghost: true });
    paint(pos.y, { color });
    return out;
}
export const stackNearTop = (s) => s.grid.slice(0, 4).some(row => row.some(cell => cell !== null));
