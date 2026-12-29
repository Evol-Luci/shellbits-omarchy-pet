import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useHeldKeys } from '../../ink.js';
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { useGameRoom } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
import { isSolved, loadLevels, nextUnsolved, parseLevel, recordSolve, solvedPuzzles, stepBoard } from './sokoban.js';
const TICK_MS = 20;
const DAS_MS = 170;
const ARR_MS = 85;
const LIST_ROWS = 14;
const UP_KEYS = ['up', 'w'];
const DOWN_KEYS = ['down', 's'];
const LEFT_KEYS = ['left', 'a'];
const RIGHT_KEYS = ['right', 'd'];
const SOKO_LOOKS = {
    floor: { color: 'white', art: { small: [' '], wide: ['  '], big: ['    ', '    '] } },
    wall: { color: 'gray', art: { small: ['█'], wide: ['██'], big: ['████', '████'] } },
    player: { color: 'cyan', art: { small: ['@'], wide: ['@@'], big: [' ◉◉ ', ' ┘└ '] } },
    box: { color: 'yellow', art: { small: ['$'], wide: ['[]'], big: ['┌──┐', '└──┘'] } },
    home: { color: 'green', art: { small: ['▣'], wide: ['▣▣'], big: ['┏━━┓', '┗━━┛'] } },
    target: { color: 'red', art: { small: ['·'], wide: ['··'], big: [' ╲╱ ', ' ╱╲ '] } },
};
/** The biggest cell the whole puzzle fits in. */
export function sokobanCell(board, room) {
    const columns = room.columns - 44;
    const rows = room.rows - 8;
    if (board.width * 4 <= columns && board.height * 2 <= rows)
        return { width: 4, height: 2 };
    if (board.width * 2 <= columns)
        return { width: 2, height: 1 };
    return { width: 1, height: 1 };
}
export function SokobanGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const levels = useRef(loadLevels()).current;
    const [, setRender] = useState(0);
    const triggerRender = () => setRender(n => n + 1);
    const openLevel = (s, idx) => {
        s.levelIdx = idx;
        s.board = parseLevel(levels[idx]);
        s.moves = 0;
        s.phase = 'playing';
        s.newBest = false;
        s.history = [];
        s.holdDir = '';
        s.dasMs = 0;
        s.arrAccumMs = 0;
    };
    const gameState = useRef(null);
    if (!gameState.current) {
        const first = Math.max(0, nextUnsolved(levels, solvedPuzzles(getGlobalConfig()), -1));
        gameState.current = {
            levelIdx: first,
            board: { player: { r: 0, c: 0 }, boxes: [], targets: [], walls: new Set(), width: 0, height: 0 },
            moves: 0,
            newSolves: 0,
            phase: 'playing',
            selectIdx: first,
            newBest: false,
            gameOver: false,
            history: [],
            holdDir: '',
            dasMs: 0,
            arrAccumMs: 0,
        };
        if (levels[first])
            openLevel(gameState.current, first);
    }
    const attemptStep = (dr, dc) => {
        const s = gameState.current;
        if (s.phase !== 'playing' || s.gameOver)
            return false;
        const before = { player: { ...s.board.player }, boxes: s.board.boxes.map(b => ({ ...b })), moves: s.moves };
        if (!stepBoard(s.board, dr, dc))
            return false;
        s.history.push(before);
        s.moves++;
        if (isSolved(s.board)) {
            const config = getGlobalConfig();
            const solve = recordSolve(config, levels[s.levelIdx].id, s.moves);
            saveGlobalConfig(config);
            s.newBest = solve.newBest;
            if (solve.firstSolve) {
                s.newSolves++;
                const hs = updateHighScore('sokoban', solve.solvedCount);
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
            }
            s.phase = 'cleared';
            s.holdDir = '';
        }
        return true;
    };
    /** Next unsolved puzzle, or simply the next one once everything is solved. */
    const following = (s) => {
        const next = nextUnsolved(levels, solvedPuzzles(getGlobalConfig()), s.levelIdx);
        return next === -1 ? (s.levelIdx + 1) % levels.length : next;
    };
    const heldKeysRef = useHeldKeys({
        onPress: (input, key) => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            const lower = input.toLowerCase();
            if (key.escape && s.phase === 'select') {
                s.phase = isSolved(s.board) ? 'cleared' : 'playing';
                triggerRender();
                return;
            }
            if (key.escape || levels.length === 0) {
                s.gameOver = true;
                onEndRef.current(s.newSolves > 0, false, undefined, s.newSolves);
                return;
            }
            if (s.phase === 'select') {
                const last = levels.length - 1;
                if (key.upArrow || lower === 'w')
                    s.selectIdx = Math.max(0, s.selectIdx - 1);
                else if (key.downArrow || lower === 's')
                    s.selectIdx = Math.min(last, s.selectIdx + 1);
                else if (key.pageUp || key.leftArrow || lower === 'a')
                    s.selectIdx = Math.max(0, s.selectIdx - 10);
                else if (key.pageDown || key.rightArrow || lower === 'd')
                    s.selectIdx = Math.min(last, s.selectIdx + 10);
                else if (key.return || input === ' ')
                    openLevel(s, s.selectIdx);
                triggerRender();
                return;
            }
            if (lower === 'l') {
                s.phase = 'select';
                s.selectIdx = s.levelIdx;
                triggerRender();
                return;
            }
            if (lower === 'n' || (s.phase === 'cleared' && (key.return || input === ' '))) {
                openLevel(s, following(s));
                triggerRender();
                return;
            }
            if (lower === 'r') {
                openLevel(s, s.levelIdx);
                triggerRender();
                return;
            }
            if (s.phase !== 'playing')
                return;
            if (lower === 'u' || lower === 'z' || key.backspace) {
                const prev = s.history.pop();
                if (prev) {
                    s.board.player = prev.player;
                    s.board.boxes = prev.boxes;
                    s.moves = prev.moves;
                    triggerRender();
                }
                return;
            }
            let dr = 0;
            let dc = 0;
            let dirName = '';
            if (key.upArrow || lower === 'w') {
                dr = -1;
                dirName = 'up';
            }
            else if (key.downArrow || lower === 's') {
                dr = 1;
                dirName = 'down';
            }
            else if (key.leftArrow || lower === 'a') {
                dc = -1;
                dirName = 'left';
            }
            else if (key.rightArrow || lower === 'd') {
                dc = 1;
                dirName = 'right';
            }
            if (dirName) {
                s.holdDir = dirName;
                s.dasMs = 0;
                s.arrAccumMs = 0;
                if (attemptStep(dr, dc))
                    triggerRender();
            }
        },
    });
    // Controlled DAS/ARR walking down hallways when holding a direction
    useEffect(() => {
        let lastNow = Date.now();
        const timer = setInterval(() => {
            const s = gameState.current;
            if (s.gameOver || s.phase !== 'playing')
                return;
            const now = Date.now();
            const dtMs = Math.min(50, Math.max(1, now - lastNow));
            lastNow = now;
            const h = heldKeysRef.current;
            const vx = h.getAxis(LEFT_KEYS, RIGHT_KEYS);
            const vy = h.getAxis(UP_KEYS, DOWN_KEYS);
            let activeDir = '';
            let dr = 0;
            let dc = 0;
            if (vy !== 0 && (s.holdDir === 'up' || s.holdDir === 'down' || vx === 0)) {
                dr = vy;
                activeDir = vy < 0 ? 'up' : 'down';
            }
            else if (vx !== 0) {
                dc = vx;
                activeDir = vx < 0 ? 'left' : 'right';
            }
            if (!activeDir) {
                s.holdDir = '';
                s.dasMs = 0;
                s.arrAccumMs = 0;
                return;
            }
            if (activeDir !== s.holdDir) {
                s.holdDir = activeDir;
                s.dasMs = 0;
                s.arrAccumMs = 0;
            }
            else {
                s.dasMs += dtMs;
                if (s.dasMs >= DAS_MS) {
                    s.arrAccumMs += dtMs;
                    if (s.arrAccumMs >= ARR_MS) {
                        s.arrAccumMs -= ARR_MS;
                        if (attemptStep(dr, dc))
                            triggerRender();
                    }
                }
            }
        }, TICK_MS);
        return () => clearInterval(timer);
    }, []);
    const room = useGameRoom();
    const boxWidth = Math.max(44, Math.min(68, room.columns - 40));
    const s = gameState.current;
    const lvl = levels[s.levelIdx];
    const solved = solvedPuzzles(getGlobalConfig());
    const solvedCount = levels.filter(l => solved[l.id] !== undefined).length;
    const best = lvl ? solved[lvl.id] : undefined;
    const boxSet = new Set(s.board.boxes.map(b => `${b.r},${b.c}`));
    const targetSet = new Set(s.board.targets.map(t => `${t.r},${t.c}`));
    const boxesHome = s.board.boxes.filter(b => targetSet.has(`${b.r},${b.c}`)).length;
    const cell = sokobanCell(s.board, room);
    const gridRows = [];
    for (let r = 0; r < s.board.height; r++) {
        const cells = [];
        for (let c = 0; c < s.board.width; c++) {
            const key = `${r},${c}`;
            const isPlayer = s.board.player.r === r && s.board.player.c === c;
            const isBox = boxSet.has(key);
            const isTarget = targetSet.has(key);
            let look = SOKO_LOOKS.floor;
            if (s.board.walls.has(key))
                look = SOKO_LOOKS.wall;
            else if (isPlayer)
                look = SOKO_LOOKS.player;
            else if (isBox && isTarget)
                look = SOKO_LOOKS.home;
            else if (isBox)
                look = SOKO_LOOKS.box;
            else if (isTarget)
                look = SOKO_LOOKS.target;
            cells.push(React.createElement(Box, { key: c, flexDirection: "column", width: cell.width, flexShrink: 0 }, look.art[cell.height === 2 ? 'big' : cell.width === 2 ? 'wide' : 'small'].map((line, i) => (React.createElement(Text, { key: i, bold: isPlayer || isBox, color: look.color }, line)))));
        }
        gridRows.push(React.createElement(Box, { key: r, flexDirection: "row", flexShrink: 0 }, cells));
    }
    const listStart = Math.max(0, Math.min(s.selectIdx - Math.floor(LIST_ROWS / 2), levels.length - LIST_ROWS));
    const listRows = levels.slice(listStart, listStart + LIST_ROWS).map((l, i) => {
        const idx = listStart + i;
        const isSel = idx === s.selectIdx;
        const moves = solved[l.id];
        return (React.createElement(Box, { key: l.id, width: "100%", justifyContent: "space-between" },
            React.createElement(Text, { color: isSel ? 'yellow' : moves !== undefined ? 'green' : 'white', bold: isSel, wrap: "truncate-end" },
                isSel ? '▶' : ' ',
                moves !== undefined ? '✓' : ' ',
                " ",
                String(idx + 1).padStart(2),
                " ",
                l.title),
            React.createElement(Text, { dimColor: true }, moves ? ` ${moves}` : '')));
    });
    const selecting = s.phase === 'select';
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "CARGO_KERNEL", width: Math.max(86, boxWidth + 40), borderColor: "yellow", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1, justifyContent: "center", alignItems: "flex-start" },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: boxWidth, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.phase === 'cleared' ? 'green' : 'yellow', paddingX: 1, width: boxWidth, flexShrink: 0, alignItems: "center" },
                        React.createElement(Box, { justifyContent: "space-between", width: "100%" },
                            React.createElement(Text, { bold: true, color: "yellow", wrap: "truncate-end" }, selecting ? 'PUZZLES' : lvl?.title ?? 'No puzzles found'),
                            React.createElement(Text, { dimColor: true }, selecting ? 'best' : ` ${s.levelIdx + 1}/${levels.length}`)),
                        selecting ? (React.createElement(Box, { marginTop: 1, flexDirection: "column", width: "100%" }, listRows)) : (React.createElement(Box, { marginTop: 1, flexDirection: "column" }, gridRows)),
                        React.createElement(Box, { marginTop: 1, width: "100%", justifyContent: "center" },
                            s.phase === 'cleared' && (React.createElement(Text, { color: "green" },
                                "\u2713 Solved in ",
                                s.moves,
                                " moves",
                                s.newBest ? ', a new best!' : '',
                                "  Enter Next")),
                            s.phase === 'playing' && React.createElement(Text, { dimColor: true },
                                "Moves: ",
                                s.moves,
                                best ? `  Best: ${best}` : ''),
                            selecting && React.createElement(Text, { dimColor: true }, "\u2191\u2193\u2190\u2192 Pick  Enter Open  Esc Back"))),
                    !selecting && React.createElement(Text, { dimColor: true }, "U Undo  R Restart  N Skip  L Puzzles")),
                React.createElement(Box, { flexDirection: "column", marginLeft: 2, width: 34, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "yellow", score: boxesHome, phase: s.phase === 'cleared' ? 'won' : 'playing' }),
                    React.createElement(Box, { borderStyle: "round", borderColor: "yellow", paddingX: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "yellow" }, "CARGO_STATS"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "PUZZLES SOLVED"),
                            React.createElement(Text, { color: "yellow" },
                                solvedCount,
                                " / ",
                                levels.length),
                            s.newSolves > 0 && React.createElement(Text, { color: "green" },
                                "+",
                                s.newSolves,
                                " this session"))),
                    React.createElement(Box, { borderStyle: "round", borderColor: "gray", paddingX: 1, marginTop: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "white" }, "LEGEND"),
                        React.createElement(Box, { flexDirection: "row" },
                            React.createElement(Text, { color: SOKO_LOOKS.player.color }, SOKO_LOOKS.player.art.wide[0]),
                            React.createElement(Text, { dimColor: true }, "  You")),
                        React.createElement(Box, { flexDirection: "row" },
                            React.createElement(Text, { color: SOKO_LOOKS.box.color }, SOKO_LOOKS.box.art.wide[0]),
                            React.createElement(Text, { dimColor: true }, "  Box")),
                        React.createElement(Box, { flexDirection: "row" },
                            React.createElement(Text, { color: SOKO_LOOKS.target.color }, SOKO_LOOKS.target.art.wide[0]),
                            React.createElement(Text, { dimColor: true }, "  Target")),
                        React.createElement(Box, { flexDirection: "row" },
                            React.createElement(Text, { color: SOKO_LOOKS.home.color }, SOKO_LOOKS.home.art.wide[0]),
                            React.createElement(Text, { dimColor: true }, "  On Target")))))),
        React.createElement(Box, { flexGrow: 1 })));
}
