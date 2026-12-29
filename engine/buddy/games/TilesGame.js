import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { useGameRoom } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
const SIZE = 4;
function empty() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}
function addRandom(b) {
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
function move(b, dir) {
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
function hasValidMove(b) {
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
function bestTile(b) {
    return Math.max(...b.flat());
}
const TILE_COLORS = {
    2: 'white', 4: 'white', 8: 'yellow', 16: 'yellow', 32: 'green',
    64: 'green', 128: 'cyan', 256: 'cyan', 512: 'magenta', 1024: 'magenta',
    2048: 'red',
};
/** Tile size that fits the window. */
export function tileSize(room) {
    return room.columns >= 90 && room.rows >= 25 ? { width: 10, height: 5 } : { width: 7, height: 3 };
}
/** A filled block with its number in the middle; empty cells are a dotted slot. */
function NumberTile({ value, width, height }) {
    const inner = width - 1; // one column of space between tiles
    const label = value ? String(value) : '·';
    const left = Math.floor((inner - label.length) / 2);
    const middle = ' '.repeat(left) + label + ' '.repeat(inner - left - label.length);
    const lines = Array.from({ length: height - (height > 3 ? 1 : 0) }, (_, i) => i);
    const textRow = Math.floor((lines.length - 1) / 2);
    const color = value ? TILE_COLORS[value] ?? 'red' : 'gray';
    return (React.createElement(Box, { flexDirection: "column", width: width, height: height }, lines.map(i => (React.createElement(Text, { key: i, bold: value > 0, inverse: value > 0, color: color, dimColor: value === 2 }, i === textRow ? middle : ' '.repeat(inner))))));
}
export function TilesGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const tile = tileSize(useGameRoom());
    const boardWidth = tile.width * 4 + 5;
    const gameState = useRef(null);
    if (!gameState.current) {
        const initialBoard = addRandom(addRandom(empty()));
        gameState.current = {
            board: initialBoard,
            score: 0,
            best: bestTile(initialBoard),
            gameOver: false,
            won: false,
            newHighScore: false,
        };
    }
    const endTimerRef = useRef(null);
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    useEffect(() => {
        return () => {
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
        };
    }, []);
    useInput((input, key) => {
        const s = gameState.current;
        if (s.gameOver) {
            if (key.escape || key.return || input === ' ') {
                if (endTimerRef.current)
                    clearTimeout(endTimerRef.current);
                onEndRef.current(s.won, s.newHighScore, undefined, s.score);
            }
            return;
        }
        if (key.escape) {
            s.gameOver = true;
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
            const bt = bestTile(s.board);
            const hs = updateHighScore('tiles', bt);
            if (hs.isNewHighScore)
                s.newHighScore = true;
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
            onEndRef.current(s.won, s.newHighScore, undefined, s.score);
            return;
        }
        const lower = input.toLowerCase();
        let dir = null;
        if (key.upArrow || lower === 'w')
            dir = 'up';
        if (key.downArrow || lower === 's')
            dir = 'down';
        if (key.leftArrow || lower === 'a')
            dir = 'left';
        if (key.rightArrow || lower === 'd')
            dir = 'right';
        if (!dir)
            return;
        const { board, score, moved } = move(s.board, dir);
        if (!moved) {
            tick();
            return;
        }
        s.score += score;
        s.board = addRandom(board);
        const bt = bestTile(s.board);
        s.best = bt;
        const hs = updateHighScore('tiles', bt);
        if (hs.isNewHighScore)
            s.newHighScore = true;
        if (hs.milestoneMsg)
            onMilestoneRef.current?.(hs.milestoneMsg);
        if (bt >= 2048 && !s.won) {
            s.won = true;
        }
        if (!hasValidMove(s.board)) {
            s.gameOver = true;
            tick();
            endTimerRef.current = setTimeout(() => onEndRef.current(s.won, s.newHighScore, undefined, s.score), 1200);
            return;
        }
        tick();
    }, { ignoreRepeats: true });
    const s = gameState.current;
    const configBest = getGlobalConfig().highScores?.tiles || 0;
    const freeCells = s.board.flat().filter(v => v === 0).length;
    const rows = s.board.map((row, r) => (React.createElement(Box, { key: r, flexDirection: "row" }, row.map((val, c) => React.createElement(NumberTile, { key: c, value: val, width: tile.width, height: tile.height })))));
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "2048_TILES", width: Math.max(86, boardWidth + 50), borderColor: "cyan", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: boardWidth + 2, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", alignItems: "center", borderStyle: "round", borderColor: s.gameOver ? (s.won ? 'green' : 'red') : 'cyan', paddingX: 1, width: boardWidth },
                        React.createElement(Box, { justifyContent: "space-between", width: boardWidth - 4 },
                            React.createElement(Text, { bold: true, color: "cyan" }, "2048"),
                            React.createElement(Text, { color: "yellow" },
                                "Score: ",
                                s.score)),
                        React.createElement(Box, { marginTop: tile.height > 3 ? 0 : 1, flexDirection: "column" }, rows),
                        React.createElement(Box, { height: 1 },
                            s.won && !s.gameOver && React.createElement(Text, { color: "green" }, "\uD83C\uDF89 2048 reached! Keep going!"),
                            s.gameOver && React.createElement(Text, { color: s.won ? 'green' : 'red' }, s.won ? '🏆 You win!' : 'No moves left!'))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "\u2191\u2193\u2190\u2192 / WASD Slide | Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 40, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "cyan", score: s.score, danger: freeCells <= 2, phase: s.gameOver ? (s.won ? 'won' : 'lost') : 'playing' }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "cyan", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "cyan" }, "2048"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "BEST TILE"),
                            React.createElement(Text, { color: "cyan" }, s.best),
                            configBest > 0 && React.createElement(Text, { dimColor: true },
                                "Record: ",
                                configBest)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SESSION SCORE"),
                            React.createElement(Text, { color: "yellow" }, s.score)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "MILESTONES"),
                            React.createElement(Text, { dimColor: true }, "256 \u2192 Bronze  512 \u2192 Silver"),
                            React.createElement(Text, { color: "yellow" }, "2048 \u2192 Transcendent!")))))),
        React.createElement(Box, { flexGrow: 1 })));
}
