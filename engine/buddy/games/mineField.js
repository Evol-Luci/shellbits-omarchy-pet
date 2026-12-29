/** The rules of Minesweeper. */
export const COLS = 20;
export const ROWS = 12;
export const MINES = 30;
/** Every tile without a mine. */
export const SAFE_TILES = COLS * ROWS - MINES;
export function recomputeAdjacency(grid) {
    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (grid[r][c].mine) {
                grid[r][c].adj = 0;
                continue;
            }
            let count = 0;
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc].mine)
                        count++;
                }
            }
            grid[r][c].adj = count;
        }
    }
}
export function makeMineGrid(rows = ROWS, cols = COLS) {
    const mines = new Set();
    while (mines.size < MINES)
        mines.add(Math.floor(Math.random() * cols * rows));
    const grid = [];
    for (let r = 0; r < rows; r++) {
        grid.push([]);
        for (let c = 0; c < cols; c++) {
            grid[r].push({ mine: mines.has(r * cols + c), revealed: false, flagged: false, adj: 0 });
        }
    }
    recomputeAdjacency(grid);
    return grid;
}
/**
 * Ensures the 3x3 zone around the player's first reveal contains zero mines
 * so the opening move always gives a clean, fair start.
 */
export function ensureSafeFirstClick(grid, safeR, safeC) {
    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;
    const inSafeZone = (r, c) => Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1;
    const displaced = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (inSafeZone(r, c) && grid[r][c].mine) {
                grid[r][c].mine = false;
                displaced.push([r, c]);
            }
        }
    }
    if (displaced.length === 0)
        return;
    const candidates = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (!inSafeZone(r, c) && !grid[r][c].mine) {
                candidates.push([r, c]);
            }
        }
    }
    for (let i = 0; i < displaced.length && candidates.length > 0; i++) {
        const idx = Math.floor(Math.random() * candidates.length);
        const [nr, nc] = candidates.splice(idx, 1)[0];
        grid[nr][nc].mine = true;
    }
    recomputeAdjacency(grid);
}
export const newMineField = (rows = ROWS, cols = COLS) => ({ grid: makeMineGrid(rows, cols), revealed: 0, moves: 0, flagged: 0, firstMove: true });
function around(grid, r, c) {
    const out = [];
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if ((dr !== 0 || dc !== 0) && grid[r + dr]?.[c + dc])
                out.push([r + dr, c + dc]);
        }
    }
    return out;
}
function reveal(f, r, c) {
    const cell = f.grid[r][c];
    if (cell.revealed || cell.flagged)
        return;
    cell.revealed = true;
    f.revealed++;
    if (cell.adj === 0 && !cell.mine)
        for (const [nr, nc] of around(f.grid, r, c))
            reveal(f, nr, nc);
}
export function toggleFlag(f, r, c) {
    const cell = f.grid[r][c];
    if (cell.revealed)
        return false;
    cell.flagged = !cell.flagged;
    f.flagged += cell.flagged ? 1 : -1;
    return true;
}
/**
 * Opens a tile. On an open number with all its flags around it, it opens the
 * other tiles around it (chording). A hit shows every mine.
 */
export function openTile(f, r, c) {
    const cell = f.grid[r][c];
    if (cell.flagged)
        return 'nothing';
    let targets = [[r, c]];
    if (cell.revealed) {
        if (cell.adj <= 0)
            return 'nothing';
        const near = around(f.grid, r, c).map(([nr, nc]) => ({ at: [nr, nc], tile: f.grid[nr][nc] }));
        targets = near.filter(({ tile }) => !tile.flagged && !tile.revealed).map(({ at }) => at);
        if (near.filter(({ tile }) => tile.flagged).length !== cell.adj || targets.length === 0)
            return 'nothing';
    }
    else if (f.firstMove) {
        ensureSafeFirstClick(f.grid, r, c);
        f.firstMove = false;
    }
    f.moves++;
    for (const [nr, nc] of targets) {
        if (f.grid[nr][nc].mine) {
            for (const tile of f.grid.flat())
                if (tile.mine)
                    tile.revealed = true;
            return 'lost';
        }
        reveal(f, nr, nc);
    }
    return f.revealed >= SAFE_TILES ? 'won' : 'opened';
}
