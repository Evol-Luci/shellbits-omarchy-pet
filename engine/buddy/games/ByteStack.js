import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useHeldKeys } from '../../ink.js';
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { updateHighScore, checkBytestackTetris, checkBytestackProgress, checkBondMilestones } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { usePauseWhenHidden } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
import { getCompanion } from '../roster.js';
const W = 10;
const H = 20;
const TICK_MS = 16;
const DAS_MS = 135;
const ARR_MS = 42;
const SOFT_DROP_MS = 45;
const LOCK_DELAY_MS = 350;
const MAX_LOCK_RESETS = 8;
const LEFT_KEYS = ['left', 'a'];
const RIGHT_KEYS = ['right', 'd'];
const DOWN_KEYS = ['down', 's'];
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
export function ByteStack({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const initialBag = useRef(null);
    if (!initialBag.current) {
        initialBag.current = [...createShuffledBag(), ...createShuffledBag()];
    }
    const drawFromBag = (bag) => {
        if (bag.length < 7) {
            bag.push(...createShuffledBag());
        }
        return bag.shift();
    };
    const gameState = useRef(null);
    if (!gameState.current) {
        const bag = initialBag.current;
        const first = drawFromBag(bag);
        const second = drawFromBag(bag);
        gameState.current = {
            bag,
            grid: createEmptyGrid(),
            activePiece: { ...first, pos: spawnPos(first.shape) },
            nextPiece: second,
            holdPiece: null,
            canHold: true,
            score: 0,
            lines: 0,
            level: 1,
            gameOver: false,
            paused: false,
            newHighScore: false,
            recorded: false,
            gravityAccumMs: 0,
            lockAccumMs: 0,
            lockResets: 0,
            dasDir: 0,
            dasMs: 0,
            arrAccumMs: 0,
            softDropAccumMs: 0,
        };
    }
    const [, setRender] = useState(0);
    const triggerRender = () => setRender(n => n + 1);
    usePauseWhenHidden(() => {
        gameState.current.paused = true;
        triggerRender();
    });
    const isGrounded = (s) => {
        return !isValidMove(s.activePiece.shape, { x: s.activePiece.pos.x, y: s.activePiece.pos.y + 1 }, s.grid);
    };
    const resetLockIfGrounded = (s) => {
        if (isGrounded(s) && s.lockResets < MAX_LOCK_RESETS) {
            s.lockAccumMs = 0;
            s.lockResets += 1;
        }
    };
    const tryMoveX = (s, dx) => {
        const nextPos = { x: s.activePiece.pos.x + dx, y: s.activePiece.pos.y };
        if (!isValidMove(s.activePiece.shape, nextPos, s.grid))
            return false;
        s.activePiece = { ...s.activePiece, pos: nextPos };
        resetLockIfGrounded(s);
        return true;
    };
    const tryRotate = (s, ccw) => {
        const newShape = ccw ? rotateShapeCCW(s.activePiece.shape) : rotateShapeCW(s.activePiece.shape);
        for (const [kx, ky] of WALL_KICK_OFFSETS) {
            const candidate = { x: s.activePiece.pos.x + kx, y: s.activePiece.pos.y + ky };
            if (isValidMove(newShape, candidate, s.grid)) {
                s.activePiece = { ...s.activePiece, shape: newShape, pos: candidate };
                resetLockIfGrounded(s);
                return true;
            }
        }
        return false;
    };
    /** Books the run once, whether the board filled up or the player left. */
    const recordRun = (s) => {
        if (s.recorded)
            return;
        s.recorded = true;
        if (s.lines === 0)
            return;
        const config = getGlobalConfig();
        config.totalLinesCleared = (config.totalLinesCleared || 0) + s.lines;
        config.byteStackGamesPlayed = (config.byteStackGamesPlayed || 0) + 1;
        config.bytestackMaxLevel = Math.max(config.bytestackMaxLevel || 0, s.level);
        saveGlobalConfig(config);
        const hs = updateHighScore('bytestack', s.score);
        if (hs.isNewHighScore)
            s.newHighScore = true;
        const msg = `${hs.milestoneMsg}${checkBytestackProgress()}`.trim();
        if (msg)
            onMilestoneRef.current?.(msg);
    };
    const lockActivePiece = (s) => {
        const currentPiece = s.activePiece;
        let newGrid = s.grid.map(row => [...row]);
        for (let y = 0; y < currentPiece.shape.length; y++) {
            for (let x = 0; x < currentPiece.shape[y].length; x++) {
                if (currentPiece.shape[y][x]) {
                    const gridY = currentPiece.pos.y + y;
                    const gridX = currentPiece.pos.x + x;
                    if (gridY >= 0 && gridY < H && gridX >= 0 && gridX < W) {
                        newGrid[gridY][gridX] = { color: currentPiece.color };
                    }
                }
            }
        }
        // Check for line clears
        let linesCleared = 0;
        newGrid = newGrid.filter(row => {
            if (row.every(cell => cell !== null)) {
                linesCleared++;
                return false;
            }
            return true;
        });
        while (newGrid.length < H) {
            newGrid.unshift(Array(W).fill(null));
        }
        if (linesCleared > 0) {
            const newLines = s.lines + linesCleared;
            s.lines = newLines;
            const scoreMultipliers = [0, 40, 100, 300, 1200];
            s.score += scoreMultipliers[linesCleared] * s.level;
            const newLevel = Math.floor(newLines / 10) + 1;
            if (newLevel > s.level && newLevel >= 10) {
                const cfg = getGlobalConfig();
                cfg.bytestackMaxLevel = Math.max(cfg.bytestackMaxLevel || 0, newLevel);
                saveGlobalConfig(cfg);
            }
            if (newLevel > s.level && newLevel === 15) {
                const config = getGlobalConfig();
                if (!config.unlockedShopItems)
                    config.unlockedShopItems = [];
                if (!config.unlockedShopItems.includes('golden-ram')) {
                    config.unlockedShopItems.push('golden-ram');
                    saveGlobalConfig(config);
                    onMilestoneRef.current?.('Unlocked GOLDEN RAM in Shop!');
                }
            }
            s.level = newLevel;
            // Add companion XP based on lines cleared (proper bondLevel * 100 curve + milestones)
            const xpCfg = getGlobalConfig();
            const companion = getCompanion();
            if (companion) {
                companion.bondXP = (companion.bondXP || 0) + (linesCleared * 2);
                let bondMsg = '';
                while (companion.bondXP >= (companion.bondLevel || 1) * 100) {
                    const xpNeeded = (companion.bondLevel || 1) * 100;
                    companion.bondXP -= xpNeeded;
                    companion.bondLevel = (companion.bondLevel || 1) + 1;
                    bondMsg += checkBondMilestones(companion, xpCfg);
                }
                saveGlobalConfig(xpCfg);
                if (bondMsg.trim())
                    onMilestoneRef.current?.(bondMsg.trim());
            }
            if (linesCleared >= 4) {
                const bufMsg = checkBytestackTetris();
                if (bufMsg)
                    onMilestoneRef.current?.(bufMsg);
            }
        }
        s.grid = newGrid;
        s.canHold = true;
        s.gravityAccumMs = 0;
        s.lockAccumMs = 0;
        s.lockResets = 0;
        // Spawn next piece
        const next = s.nextPiece;
        const newActivePiece = {
            ...next,
            pos: spawnPos(next.shape),
        };
        if (!isValidMove(newActivePiece.shape, newActivePiece.pos, newGrid)) {
            s.gameOver = true;
            recordRun(s);
        }
        else {
            s.activePiece = newActivePiece;
            s.nextPiece = drawFromBag(s.bag);
        }
    };
    const heldKeysRef = useHeldKeys({
        onPress: (input, key) => {
            const s = gameState.current;
            if (s.gameOver) {
                if (key.escape || key.return || input === ' ') {
                    onEndRef.current(s.lines > 0, s.newHighScore, {
                        result: 'bytestack',
                        score: s.score,
                        label: `lines:${s.lines},level:${s.level},reason:board_full`,
                    }, s.score);
                }
                return;
            }
            if (key.escape) {
                s.gameOver = true;
                recordRun(s);
                onEndRef.current(s.lines > 0, s.newHighScore, {
                    result: 'bytestack',
                    score: s.score,
                    label: `lines:${s.lines},level:${s.level},reason:quit`,
                }, s.score);
                return;
            }
            if (key.keyId === 'p') {
                s.paused = !s.paused;
                if (s.paused) {
                    heldKeysRef.current.clearAll();
                    s.dasDir = 0;
                    s.dasMs = 0;
                }
                triggerRender();
                return;
            }
            if (s.paused)
                return;
            if (key.keyId === 'left' || key.keyId === 'a') {
                s.dasDir = -1;
                s.dasMs = 0;
                s.arrAccumMs = 0;
                if (tryMoveX(s, -1))
                    triggerRender();
            }
            else if (key.keyId === 'right' || key.keyId === 'd') {
                s.dasDir = 1;
                s.dasMs = 0;
                s.arrAccumMs = 0;
                if (tryMoveX(s, 1))
                    triggerRender();
            }
            else if (key.keyId === 'down' || key.keyId === 's') {
                s.softDropAccumMs = 0;
                const nextPos = { x: s.activePiece.pos.x, y: s.activePiece.pos.y + 1 };
                if (isValidMove(s.activePiece.shape, nextPos, s.grid)) {
                    s.activePiece = { ...s.activePiece, pos: nextPos };
                    s.gravityAccumMs = 0;
                    triggerRender();
                }
            }
            else if (key.keyId === 'up' || key.keyId === 'w' || key.keyId === 'x') {
                if (tryRotate(s, false))
                    triggerRender();
            }
            else if (key.keyId === 'z') {
                if (tryRotate(s, true))
                    triggerRender();
            }
            else if (input === ' ') {
                // Hard drop to ghost landing position and lock immediately
                const ghostY = computeGhostY(s.activePiece.shape, s.activePiece.pos, s.grid);
                s.activePiece = { ...s.activePiece, pos: { x: s.activePiece.pos.x, y: ghostY } };
                lockActivePiece(s);
                triggerRender();
            }
            else if (key.keyId === 'c') {
                if (!s.canHold)
                    return;
                s.canHold = false;
                const currentHold = s.holdPiece;
                const base = TETROMINOS[s.activePiece.key];
                const toHold = {
                    key: s.activePiece.key,
                    shape: base.shape.map(r => [...r]),
                    color: base.color,
                };
                s.holdPiece = toHold;
                s.gravityAccumMs = 0;
                s.lockAccumMs = 0;
                s.lockResets = 0;
                if (!currentHold) {
                    const next = s.nextPiece;
                    s.activePiece = { ...next, pos: spawnPos(next.shape) };
                    s.nextPiece = drawFromBag(s.bag);
                }
                else {
                    s.activePiece = { ...currentHold, pos: spawnPos(currentHold.shape) };
                }
                triggerRender();
            }
        },
    });
    useEffect(() => {
        let lastNow = Date.now();
        const timer = setInterval(() => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            const now = Date.now();
            const dtMs = Math.min(50, Math.max(1, now - lastNow));
            lastNow = now;
            if (s.paused)
                return;
            let dirty = false;
            // DAS + ARR horizontal movement when held
            const axis = heldKeysRef.current.getAxis(LEFT_KEYS, RIGHT_KEYS);
            if (axis !== 0) {
                if (axis !== s.dasDir) {
                    s.dasDir = axis;
                    s.dasMs = 0;
                    s.arrAccumMs = 0;
                }
                else {
                    s.dasMs += dtMs;
                    if (s.dasMs >= DAS_MS) {
                        s.arrAccumMs += dtMs;
                        while (s.arrAccumMs >= ARR_MS) {
                            s.arrAccumMs -= ARR_MS;
                            if (tryMoveX(s, axis)) {
                                dirty = true;
                            }
                            else {
                                break;
                            }
                        }
                    }
                }
            }
            else {
                s.dasDir = 0;
                s.dasMs = 0;
                s.arrAccumMs = 0;
            }
            // Soft drop while holding Down / S
            const softDropping = heldKeysRef.current.isAnyHeld(DOWN_KEYS);
            if (softDropping) {
                s.softDropAccumMs += dtMs;
                while (s.softDropAccumMs >= SOFT_DROP_MS) {
                    s.softDropAccumMs -= SOFT_DROP_MS;
                    const nextPos = { x: s.activePiece.pos.x, y: s.activePiece.pos.y + 1 };
                    if (isValidMove(s.activePiece.shape, nextPos, s.grid)) {
                        s.activePiece = { ...s.activePiece, pos: nextPos };
                        s.gravityAccumMs = 0;
                        dirty = true;
                    }
                    else {
                        break;
                    }
                }
            }
            else {
                s.softDropAccumMs = 0;
            }
            // Gravity & lock delay
            if (isGrounded(s)) {
                s.lockAccumMs += dtMs;
                if (s.lockAccumMs >= LOCK_DELAY_MS) {
                    lockActivePiece(s);
                    dirty = true;
                }
            }
            else {
                s.lockAccumMs = 0;
                const dropSpeedMs = Math.max(100, 800 - (s.level - 1) * 50);
                s.gravityAccumMs += dtMs;
                if (s.gravityAccumMs >= dropSpeedMs) {
                    s.gravityAccumMs -= dropSpeedMs;
                    const nextPos = { x: s.activePiece.pos.x, y: s.activePiece.pos.y + 1 };
                    if (isValidMove(s.activePiece.shape, nextPos, s.grid)) {
                        s.activePiece = { ...s.activePiece, pos: nextPos };
                        dirty = true;
                    }
                }
            }
            if (dirty)
                triggerRender();
        }, TICK_MS);
        return () => clearInterval(timer);
    }, []);
    const s = gameState.current;
    const ghostY = computeGhostY(s.activePiece.shape, s.activePiece.pos, s.grid);
    // Render board combined with ghost piece and active piece
    const displayGrid = s.grid.map(row => row.map(cell => (cell ? { color: cell.color } : null)));
    // Ghost piece first (underneath active piece)
    if (!s.gameOver && ghostY > s.activePiece.pos.y) {
        for (let y = 0; y < s.activePiece.shape.length; y++) {
            for (let x = 0; x < s.activePiece.shape[y].length; x++) {
                if (s.activePiece.shape[y][x]) {
                    const gy = ghostY + y;
                    const gx = s.activePiece.pos.x + x;
                    if (gy >= 0 && gy < H && gx >= 0 && gx < W && !displayGrid[gy][gx]) {
                        displayGrid[gy][gx] = { color: s.activePiece.color, ghost: true };
                    }
                }
            }
        }
    }
    // Active piece on top
    for (let y = 0; y < s.activePiece.shape.length; y++) {
        for (let x = 0; x < s.activePiece.shape[y].length; x++) {
            if (s.activePiece.shape[y][x]) {
                const gridY = s.activePiece.pos.y + y;
                const gridX = s.activePiece.pos.x + x;
                if (gridY >= 0 && gridY < H && gridX >= 0 && gridX < W) {
                    displayGrid[gridY][gridX] = { color: s.activePiece.color };
                }
            }
        }
    }
    const nearTop = s.grid.slice(0, 4).some(row => row.some(cell => cell !== null));
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center", flexGrow: 1, justifyContent: "center" },
        React.createElement(GachonBox, { title: "BYTESTACK", width: 86, headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 2, paddingY: 1, justifyContent: "center", alignItems: "flex-start" },
                React.createElement(Box, { flexDirection: "column", width: 18, alignItems: "center" },
                    React.createElement(Box, { borderStyle: "round", borderColor: "cyan", paddingX: 1, flexDirection: "column", width: 16, alignItems: "center" },
                        React.createElement(Text, { bold: true, color: "cyan" }, "HOLD"),
                        React.createElement(Box, { height: 4, justifyContent: "center", alignItems: "center" }, s.holdPiece ? (React.createElement(Box, { flexDirection: "column" }, s.holdPiece.shape.map((row, y) => (React.createElement(Box, { key: `hold-row-${y}`, flexDirection: "row" }, row.map((cell, x) => (React.createElement(Text, { key: `hold-cell-${x}-${y}`, color: s.holdPiece.color }, cell ? '██' : '  ')))))))) : (React.createElement(Text, { dimColor: true }, "[EMPTY]")))),
                    React.createElement(Box, { marginTop: 1, flexDirection: "column", width: 16 },
                        React.createElement(Text, { dimColor: true }, "[\u2190\u2192] Move"),
                        React.createElement(Text, { dimColor: true }, "[\u2191/W] Spin"),
                        React.createElement(Text, { dimColor: true }, "[Z] Spin CCW"),
                        React.createElement(Text, { dimColor: true }, "[Space] Drop"),
                        React.createElement(Text, { dimColor: true }, "[C] Hold"),
                        React.createElement(Text, { dimColor: true }, "[P] Pause"),
                        React.createElement(Text, { dimColor: true }, "[Esc] Quit")),
                    React.createElement(PetPanel, { color: "cyan", width: 16, score: s.lines, danger: nearTop, phase: s.gameOver ? 'lost' : s.paused ? 'paused' : 'playing' })),
                React.createElement(Box, { flexDirection: "column", marginX: 4, alignItems: "center" },
                    React.createElement(Box, { borderStyle: "single", flexDirection: "column", borderColor: s.paused ? 'yellow' : nearTop ? 'red' : 'white', paddingX: 0 }, displayGrid.map((row, y) => (React.createElement(Box, { key: `row-${y}`, flexDirection: "row" }, row.map((cell, x) => (React.createElement(Text, { key: `cell-${x}-${y}`, color: cell ? cell.color : 'gray', dimColor: Boolean(cell?.ghost) }, cell ? (cell.ghost ? '░░' : '██') : ' .'))))))),
                    React.createElement(Box, { marginTop: 1 }, s.paused
                        ? React.createElement(Text, { color: "yellow", bold: true }, "PAUSED \u2014 [P] Resume")
                        : React.createElement(Text, { dimColor: true }, "BYTESTACK"))),
                React.createElement(Box, { flexDirection: "column", width: 24 },
                    React.createElement(Box, { borderStyle: "round", borderColor: "magenta", paddingX: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "magenta" }, "STATUS"),
                        React.createElement(Box, { flexDirection: "column", marginTop: 1 },
                            React.createElement(Text, { color: "cyan" },
                                "SCORE: ",
                                s.score.toString().padStart(6, '0')),
                            React.createElement(Text, { color: "magenta" },
                                "LINES: ",
                                s.lines),
                            React.createElement(Text, { color: "yellow" },
                                "LEVEL: ",
                                s.level))),
                    React.createElement(Box, { borderStyle: "round", borderColor: "yellow", paddingX: 1, marginTop: 1, flexDirection: "column", alignItems: "center" },
                        React.createElement(Text, { bold: true, color: "yellow" }, "NEXT"),
                        React.createElement(Box, { height: 4, justifyContent: "center", alignItems: "center", marginTop: 1 },
                            React.createElement(Box, { flexDirection: "column" }, s.nextPiece.shape.map((row, y) => (React.createElement(Box, { key: `next-row-${y}`, flexDirection: "row" }, row.map((cell, x) => (React.createElement(Text, { key: `next-cell-${x}-${y}`, color: s.nextPiece.color }, cell ? '██' : '  '))))))))),
                    nearTop && (React.createElement(Box, { marginTop: 1, borderStyle: "single", borderColor: "red", paddingX: 1 },
                        React.createElement(Text, { color: "red", bold: true }, "WARNING: STACK CRITICAL!"))),
                    s.gameOver && (React.createElement(Box, { marginTop: 1, flexDirection: "column", borderStyle: "double", borderColor: "red", paddingX: 1, alignItems: "center" },
                        React.createElement(Text, { color: "red", bold: true }, "SYSTEM CRASH"),
                        s.newHighScore && React.createElement(Text, { color: "yellow" }, "NEW RECORD!"),
                        React.createElement(Text, { dimColor: true }, "[Enter] to Exit"))))))));
}
