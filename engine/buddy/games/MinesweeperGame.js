import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useHeldKeys } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { PetPanel } from '../components/PetPanel.js';
const COLS = 20;
const ROWS = 12;
const MINES = 30;
const TICK_MS = 20;
const DAS_MS = 150;
const ARR_MS = 55;
const UP_KEYS = ['up', 'w'];
const DOWN_KEYS = ['down', 's'];
const LEFT_KEYS = ['left', 'a'];
const RIGHT_KEYS = ['right', 'd'];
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
export function makeMineGrid() {
    const mines = new Set();
    while (mines.size < MINES)
        mines.add(Math.floor(Math.random() * COLS * ROWS));
    const grid = [];
    for (let r = 0; r < ROWS; r++) {
        grid.push([]);
        for (let c = 0; c < COLS; c++) {
            grid[r].push({ mine: mines.has(r * COLS + c), revealed: false, flagged: false, adj: 0 });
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
const ADJ_COLORS = {
    1: 'blue', 2: 'green', 3: 'red', 4: 'magenta', 5: 'yellow', 6: 'cyan', 7: 'white', 8: 'gray',
};
export function MinesweeperGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const gameState = useRef({
        grid: makeMineGrid(),
        cursor: { r: Math.floor(ROWS / 2), c: Math.floor(COLS / 2) },
        revealed: 0,
        moves: 0,
        flagged: 0,
        gameOver: false,
        won: false,
        newHighScore: false,
        firstMove: true,
        dasDirX: 0,
        dasDirY: 0,
        dasMsX: 0,
        dasMsY: 0,
        arrMsX: 0,
        arrMsY: 0,
    });
    const endTimerRef = useRef(null);
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    const reveal = (s, r, c) => {
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS)
            return;
        const cell = s.grid[r][c];
        if (cell.revealed || cell.flagged)
            return;
        cell.revealed = true;
        s.revealed++;
        if (cell.adj === 0 && !cell.mine) {
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr !== 0 || dc !== 0)
                        reveal(s, r + dr, c + dc);
                }
            }
        }
    };
    const triggerLoss = (s) => {
        s.grid.flat().forEach(c => { if (c.mine)
            c.revealed = true; });
        s.gameOver = true;
        const hs = updateHighScore('minesweeper', s.revealed);
        if (hs.isNewHighScore)
            s.newHighScore = true;
        if (hs.milestoneMsg)
            onMilestoneRef.current?.(hs.milestoneMsg);
        tick();
        endTimerRef.current = setTimeout(() => onEndRef.current(false, s.newHighScore, undefined, s.revealed), 1500);
    };
    const checkWin = (s) => {
        if (s.revealed >= COLS * ROWS - MINES) {
            s.won = true;
            s.gameOver = true;
            const hs = updateHighScore('minesweeper', s.revealed);
            if (hs.isNewHighScore)
                s.newHighScore = true;
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
            tick();
            endTimerRef.current = setTimeout(() => onEndRef.current(true, s.newHighScore, undefined, s.revealed), 1200);
            return true;
        }
        return false;
    };
    const activateCell = (s) => {
        const { r, c } = s.cursor;
        const cell = s.grid[r][c];
        if (cell.flagged)
            return;
        // Classic chording: pressing Reveal on a satisfied revealed number clears unflagged neighbors
        if (cell.revealed) {
            if (cell.adj <= 0)
                return;
            let adjFlags = 0;
            const hiddenNeighbors = [];
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0)
                        continue;
                    const nr = r + dr;
                    const nc = c + dc;
                    if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS)
                        continue;
                    const nb = s.grid[nr][nc];
                    if (nb.flagged)
                        adjFlags++;
                    else if (!nb.revealed)
                        hiddenNeighbors.push([nr, nc]);
                }
            }
            if (adjFlags !== cell.adj || hiddenNeighbors.length === 0)
                return;
            s.moves++;
            for (const [nr, nc] of hiddenNeighbors) {
                const nb = s.grid[nr][nc];
                if (nb.mine) {
                    nb.revealed = true;
                    triggerLoss(s);
                    return;
                }
                reveal(s, nr, nc);
            }
            if (!checkWin(s))
                tick();
            return;
        }
        if (s.firstMove) {
            ensureSafeFirstClick(s.grid, r, c);
            s.firstMove = false;
        }
        if (cell.mine) {
            cell.revealed = true;
            triggerLoss(s);
            return;
        }
        s.moves++;
        reveal(s, r, c);
        if (!checkWin(s))
            tick();
    };
    const heldKeysRef = useHeldKeys({
        onPress: (input, key) => {
            const s = gameState.current;
            if (s.gameOver) {
                if (key.escape || key.return || input === ' ') {
                    if (endTimerRef.current)
                        clearTimeout(endTimerRef.current);
                    onEndRef.current(s.won, s.newHighScore, undefined, s.revealed);
                }
                return;
            }
            if (key.escape) {
                s.gameOver = true;
                if (endTimerRef.current)
                    clearTimeout(endTimerRef.current);
                if (s.moves >= 3) {
                    const hs = updateHighScore('minesweeper', s.revealed);
                    if (hs.isNewHighScore)
                        s.newHighScore = true;
                    if (hs.milestoneMsg)
                        onMilestoneRef.current?.(hs.milestoneMsg);
                }
                onEndRef.current(false, s.newHighScore, undefined, s.revealed);
                return;
            }
            const lower = input.toLowerCase();
            if (key.upArrow || lower === 'w') {
                s.cursor.r = Math.max(0, s.cursor.r - 1);
                s.dasDirY = -1;
                s.dasMsY = 0;
                s.arrMsY = 0;
                tick();
            }
            else if (key.downArrow || lower === 's') {
                s.cursor.r = Math.min(ROWS - 1, s.cursor.r + 1);
                s.dasDirY = 1;
                s.dasMsY = 0;
                s.arrMsY = 0;
                tick();
            }
            else if (key.leftArrow || lower === 'a') {
                s.cursor.c = Math.max(0, s.cursor.c - 1);
                s.dasDirX = -1;
                s.dasMsX = 0;
                s.arrMsX = 0;
                tick();
            }
            else if (key.rightArrow || lower === 'd') {
                s.cursor.c = Math.min(COLS - 1, s.cursor.c + 1);
                s.dasDirX = 1;
                s.dasMsX = 0;
                s.arrMsX = 0;
                tick();
            }
            else if (lower === 'f') {
                const cell = s.grid[s.cursor.r][s.cursor.c];
                if (!cell.revealed) {
                    cell.flagged = !cell.flagged;
                    s.flagged += cell.flagged ? 1 : -1;
                    tick();
                }
            }
            else if (key.return || input === ' ') {
                activateCell(s);
            }
        },
    });
    // Smooth DAS/ARR cursor traversal across the 20x12 minefield
    useEffect(() => {
        let lastNow = Date.now();
        const timer = setInterval(() => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            const now = Date.now();
            const dtMs = Math.min(50, Math.max(1, now - lastNow));
            lastNow = now;
            const h = heldKeysRef.current;
            const vx = h.getAxis(LEFT_KEYS, RIGHT_KEYS);
            const vy = h.getAxis(UP_KEYS, DOWN_KEYS);
            let dirty = false;
            if (vx !== 0) {
                if (vx !== s.dasDirX) {
                    s.dasDirX = vx;
                    s.dasMsX = 0;
                    s.arrMsX = 0;
                }
                else {
                    s.dasMsX += dtMs;
                    if (s.dasMsX >= DAS_MS) {
                        s.arrMsX += dtMs;
                        while (s.arrMsX >= ARR_MS) {
                            s.arrMsX -= ARR_MS;
                            const nextC = Math.max(0, Math.min(COLS - 1, s.cursor.c + vx));
                            if (nextC !== s.cursor.c) {
                                s.cursor.c = nextC;
                                dirty = true;
                            }
                            else
                                break;
                        }
                    }
                }
            }
            else {
                s.dasDirX = 0;
                s.dasMsX = 0;
                s.arrMsX = 0;
            }
            if (vy !== 0) {
                if (vy !== s.dasDirY) {
                    s.dasDirY = vy;
                    s.dasMsY = 0;
                    s.arrMsY = 0;
                }
                else {
                    s.dasMsY += dtMs;
                    if (s.dasMsY >= DAS_MS) {
                        s.arrMsY += dtMs;
                        while (s.arrMsY >= ARR_MS) {
                            s.arrMsY -= ARR_MS;
                            const nextR = Math.max(0, Math.min(ROWS - 1, s.cursor.r + vy));
                            if (nextR !== s.cursor.r) {
                                s.cursor.r = nextR;
                                dirty = true;
                            }
                            else
                                break;
                        }
                    }
                }
            }
            else {
                s.dasDirY = 0;
                s.dasMsY = 0;
                s.arrMsY = 0;
            }
            if (dirty)
                tick();
        }, TICK_MS);
        return () => {
            clearInterval(timer);
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
        };
    }, []);
    const s = gameState.current;
    const bestScore = getGlobalConfig().highScores?.minesweeper || 0;
    const rows = [];
    for (let r = 0; r < ROWS; r++) {
        const cells = [];
        for (let c = 0; c < COLS; c++) {
            const cell = s.grid[r][c];
            const isCursor = r === s.cursor.r && c === s.cursor.c;
            let ch = '· ';
            let color = 'gray';
            if (cell.revealed) {
                if (cell.mine) {
                    ch = '💣';
                    color = 'red';
                }
                else if (cell.adj > 0) {
                    ch = String(cell.adj) + ' ';
                    color = ADJ_COLORS[cell.adj] ?? 'white';
                }
                else {
                    ch = '  ';
                    color = 'gray';
                }
            }
            else if (cell.flagged) {
                ch = '🚩';
                color = 'red';
            }
            cells.push(React.createElement(Text, { key: c, color: color, bold: isCursor, backgroundColor: isCursor ? 'gray' : undefined }, ch));
        }
        rows.push(React.createElement(Box, { key: r, flexDirection: "row" }, cells));
    }
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "MINESWEEPER", width: 86, borderColor: "yellow", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 2, paddingY: 1, justifyContent: "center", alignItems: "flex-start" },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 48, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.gameOver && !s.won ? 'red' : s.won ? 'green' : 'yellow', paddingX: 1, width: 46, flexShrink: 0, alignItems: "center" },
                        React.createElement(Box, { justifyContent: "space-between", width: "100%", paddingX: 1 },
                            React.createElement(Text, { bold: true, color: "yellow" }, "\uD83D\uDCA3 MINESWEEPER"),
                            React.createElement(Text, { dimColor: true },
                                "Mines: ",
                                MINES - s.flagged)),
                        React.createElement(Box, { flexDirection: "column", marginX: 1, borderStyle: "single", borderColor: "gray", paddingX: 1 }, rows),
                        s.gameOver && (React.createElement(Box, { paddingX: 1, width: "100%" },
                            React.createElement(Text, { color: s.won ? 'green' : 'red' }, s.won ? '🎉 SEC_CLEARED: No threats detected.' : '💥 ERR_DETONATION: System compromised.')))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "\u2191\u2193\u2190\u2192/WASD | Space/Enter Reveal/Chord | F Flag"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 30, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "yellow", score: s.revealed, phase: s.gameOver ? (s.won ? 'won' : 'lost') : 'playing' }),
                    React.createElement(Box, { borderStyle: "round", borderColor: "yellow", paddingX: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "yellow" }, "TERMINAL_SEC"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "REVEALED"),
                            React.createElement(Text, { color: "yellow" },
                                s.revealed,
                                " / ",
                                COLS * ROWS - MINES),
                            bestScore > 0 && React.createElement(Text, { dimColor: true },
                                "Best: ",
                                bestScore)))))),
        React.createElement(Box, { flexGrow: 1 })));
}
