import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import stringWidth from '../../vendor/string-width.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { PAIRS, dealFaces } from './memoryBoard.js';
import { useGameRoom } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
const FACE_WIDTH = 7;
function centred(text, width) {
    const space = Math.max(0, width - stringWidth(text));
    const left = Math.floor(space / 2);
    return ' '.repeat(left) + text + ' '.repeat(space - left);
}
function makeBoard() {
    return dealFaces().map(face => ({ symbol: face.text, color: face.color, revealed: false, matched: false }));
}
const COLS = 4;
const ROWS = 4;
export function MemoryMatch({ onEnd, onMilestone }) {
    const big = useGameRoom().rows >= 29;
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const gameState = useRef({
        board: makeBoard(),
        cursor: 0,
        flipped: [],
        pendingMismatch: false,
        boardTransition: false,
        pairs: 0,
        totalPairs: 0,
        gameOver: false,
        newHighScore: false,
        msg: '',
    });
    const mismatchTimerRef = useRef(null);
    const matchTimerRef = useRef(null);
    const nextBoardTimerRef = useRef(null);
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    const clearTimers = () => {
        if (mismatchTimerRef.current) {
            clearTimeout(mismatchTimerRef.current);
            mismatchTimerRef.current = null;
        }
        if (matchTimerRef.current) {
            clearTimeout(matchTimerRef.current);
            matchTimerRef.current = null;
        }
        if (nextBoardTimerRef.current) {
            clearTimeout(nextBoardTimerRef.current);
            nextBoardTimerRef.current = null;
        }
    };
    useEffect(() => {
        return () => clearTimers();
    }, []);
    const hidePendingMismatch = () => {
        const s = gameState.current;
        if (!s.pendingMismatch)
            return;
        if (mismatchTimerRef.current) {
            clearTimeout(mismatchTimerRef.current);
            mismatchTimerRef.current = null;
        }
        for (const idx of s.flipped) {
            const tile = s.board[idx];
            if (tile && !tile.matched)
                tile.revealed = false;
        }
        s.flipped = [];
        s.pendingMismatch = false;
    };
    useInput((input, key) => {
        const s = gameState.current;
        if (s.gameOver) {
            if (key.escape || key.return || input === ' ') {
                clearTimers();
                onEndRef.current(s.totalPairs >= 8, s.newHighScore, undefined, s.totalPairs);
            }
            return;
        }
        if (key.escape) {
            s.gameOver = true;
            clearTimers();
            const hs = updateHighScore('memory', s.totalPairs);
            if (hs.isNewHighScore)
                s.newHighScore = true;
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
            onEndRef.current(s.totalPairs >= 8, s.newHighScore, undefined, s.totalPairs);
            return;
        }
        // Cursor navigation is NEVER blocked during tile reveal animations
        const row = Math.floor(s.cursor / COLS);
        const col = s.cursor % COLS;
        const lower = input.toLowerCase();
        if (key.leftArrow || lower === 'a') {
            s.cursor = row * COLS + ((col - 1 + COLS) % COLS);
            tick();
            return;
        }
        if (key.rightArrow || lower === 'd') {
            s.cursor = row * COLS + ((col + 1) % COLS);
            tick();
            return;
        }
        if (key.upArrow || lower === 'w') {
            s.cursor = ((row - 1 + ROWS) % ROWS) * COLS + col;
            tick();
            return;
        }
        if (key.downArrow || lower === 's') {
            s.cursor = ((row + 1) % ROWS) * COLS + col;
            tick();
            return;
        }
        if ((key.return || input === ' ') && !key.isRepeat) {
            if (s.boardTransition)
                return;
            // Fast-play: flipping a new tile while a mismatch is showing immediately hides the old pair
            if (s.pendingMismatch) {
                hidePendingMismatch();
            }
            if (s.flipped.length >= 2)
                return;
            const tile = s.board[s.cursor];
            if (!tile || tile.revealed || tile.matched) {
                tick();
                return;
            }
            if (s.flipped.includes(s.cursor)) {
                tick();
                return;
            }
            tile.revealed = true;
            s.flipped.push(s.cursor);
            if (s.flipped.length === 2) {
                const [a, b] = s.flipped;
                const tileA = s.board[a];
                const tileB = s.board[b];
                if (tileA.symbol === tileB.symbol) {
                    matchTimerRef.current = setTimeout(() => {
                        if (s.gameOver)
                            return;
                        tileA.matched = true;
                        tileB.matched = true;
                        tileA.revealed = false;
                        tileB.revealed = false;
                        s.flipped = [];
                        s.pairs++;
                        s.totalPairs++;
                        const hs = updateHighScore('memory', s.totalPairs);
                        if (hs.isNewHighScore)
                            s.newHighScore = true;
                        if (hs.milestoneMsg)
                            onMilestoneRef.current?.(hs.milestoneMsg);
                        if (s.pairs >= PAIRS) {
                            s.boardTransition = true;
                            s.msg = '✓ Board cleared! New round!';
                            nextBoardTimerRef.current = setTimeout(() => {
                                if (s.gameOver)
                                    return;
                                s.board = makeBoard();
                                s.pairs = 0;
                                s.msg = '';
                                s.boardTransition = false;
                                tick();
                            }, 900);
                        }
                        tick();
                    }, 350);
                }
                else {
                    s.pendingMismatch = true;
                    mismatchTimerRef.current = setTimeout(() => {
                        if (s.gameOver)
                            return;
                        hidePendingMismatch();
                        tick();
                    }, 850);
                }
            }
            tick();
        }
    });
    const s = gameState.current;
    const bestScore = getGlobalConfig().highScores?.memory || 0;
    const grid = [];
    for (let i = 0; i < ROWS; i++) {
        const row = [];
        for (let j = 0; j < COLS; j++) {
            const idx = i * COLS + j;
            const tile = s.board[idx];
            const isCursor = idx === s.cursor;
            const isFlipped = s.flipped.includes(idx);
            const show = tile.revealed || tile.matched;
            row.push(React.createElement(Box, { key: j, borderStyle: isCursor ? 'round' : 'single', borderColor: tile.matched ? 'green' : isCursor ? 'cyan' : isFlipped ? 'yellow' : 'gray', paddingY: big ? 1 : 0 },
                React.createElement(Text, { bold: show, color: show ? tile.color : 'gray' }, show ? centred(tile.symbol, FACE_WIDTH) : centred(isCursor ? '?' : '·', FACE_WIDTH))));
        }
        grid.push(React.createElement(Box, { key: i, flexDirection: "row" }, row));
    }
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "MEMORY_MATCH", width: 86, borderColor: "cyan", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 42 },
                    React.createElement(Box, { flexDirection: "column", alignItems: "center", borderStyle: "round", borderColor: "cyan", paddingX: 1, width: 42, flexShrink: 0 },
                        React.createElement(Text, { bold: true, color: "cyan" }, "MEMORY MATCH \uD83E\uDDE9"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" }, grid),
                        s.msg !== '' && React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { color: "green" }, s.msg)),
                        React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { dimColor: true }, "Pairs found: "),
                            React.createElement(Text, { color: "cyan" },
                                s.pairs,
                                "/",
                                PAIRS))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "\u2191\u2193\u2190\u2192/WASD | Space Flip | Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 2, width: 38, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "cyan", score: s.totalPairs }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "cyan", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "cyan" }, "MEMORY MATCH"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "TOTAL PAIRS"),
                            React.createElement(Text, { color: "yellow" }, s.totalPairs),
                            bestScore > 0 && React.createElement(Text, { dimColor: true },
                                "Best: ",
                                bestScore)))))),
        React.createElement(Box, { flexGrow: 1 })));
}
