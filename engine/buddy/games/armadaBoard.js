/** The rules of Packet Armada. */
export const GRID = 7;
export const SHIPS_DEF = [
    { size: 3, name: 'Frigate' },
    { size: 2, name: 'Patrol' },
    { size: 2, name: 'Scout' },
];
function emptyBoard() {
    return Array.from({ length: GRID }, () => Array(GRID).fill('empty'));
}
function placeShipsRandom(board) {
    const ships = [];
    for (const def of SHIPS_DEF) {
        let placed = false;
        let tries = 0;
        while (!placed && tries < 200) {
            tries++;
            const horiz = Math.random() < 0.5;
            const r = Math.floor(Math.random() * GRID);
            const c = Math.floor(Math.random() * GRID);
            const cells = [];
            let ok = true;
            for (let i = 0; i < def.size; i++) {
                const nr = horiz ? r : r + i;
                const nc = horiz ? c + i : c;
                if (nr >= GRID || nc >= GRID) {
                    ok = false;
                    break;
                }
                if (board[nr][nc] !== 'empty') {
                    ok = false;
                    break;
                }
                cells.push(`${nr},${nc}`);
            }
            if (ok) {
                for (const cell of cells) {
                    const [nr, nc] = cell.split(',').map(Number);
                    board[nr][nc] = 'ship';
                }
                ships.push({ cells, hits: 0, size: def.size, name: def.name });
                placed = true;
            }
        }
    }
    return ships;
}
export const TOTAL_SHIPS = SHIPS_DEF.reduce((s, d) => s + d.size, 0);
export function newFleet() {
    const board = emptyBoard();
    return { board, ships: placeShipsRandom(board), hits: 0 };
}
export const isBeaten = (fleet) => fleet.hits >= TOTAL_SHIPS;
/** One shot. Null when that tile was shot at before. `sunk` is the name of the ship that went down. */
export function shootAt(fleet, r, c) {
    const cell = fleet.board[r]?.[c];
    if (cell !== 'empty' && cell !== 'ship')
        return null;
    if (cell === 'empty') {
        fleet.board[r][c] = 'miss';
        return { hit: false, sunk: '' };
    }
    fleet.board[r][c] = 'hit';
    fleet.hits++;
    const ship = fleet.ships.find(({ cells }) => cells.includes(`${r},${c}`));
    ship.hits++;
    if (ship.hits < ship.size)
        return { hit: true, sunk: '' };
    for (const k of ship.cells) {
        const [sr, sc] = k.split(',').map(Number);
        fleet.board[sr][sc] = 'sunk';
    }
    return { hit: true, sunk: ship.name };
}
/** The other side fires at a random tile that is still free. */
export function shootBack(fleet) {
    const free = fleet.board.flatMap((row, r) => row.flatMap((cell, c) => (cell === 'empty' || cell === 'ship' ? [[r, c]] : [])));
    if (!free.length)
        return null;
    const [r, c] = free[Math.floor(Math.random() * free.length)];
    return shootAt(fleet, r, c);
}
/** Counts a ship that the player sank. Returns the news about the hat for 100 of them. */
export function countSunkShip(config) {
    config.totalShipsSunk = (config.totalShipsSunk || 0) + 1;
    if (config.totalShipsSunk < 100 || config.unlockedHats?.includes('paperboat'))
        return '';
    config.unlockedHats = [...(config.unlockedHats ?? ['none']), 'paperboat'];
    return '🚢 Paper Boat hat unlocked!';
}
