import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { PetPanel } from '../components/PetPanel.js';
const GRID = 7;
// Each cell renders 3 columns wide (` · ` or `[·]`), plus border and padding.
const BOARD_BOX_WIDTH = GRID * 3 + 6;
const SHIPS_DEF = [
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
const TOTAL_SHIPS = SHIPS_DEF.reduce((s, d) => s + d.size, 0);
/** Your hits are good news, your misses are not news, losing the fleet is bad. */
function messageColor(msg) {
    if (msg.startsWith('Your fleet'))
        return 'red';
    return msg.startsWith('Miss') ? 'gray' : 'green';
}
export function PacketArmadaGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const makeGame = () => {
        const eBoard = emptyBoard();
        const eShips = placeShipsRandom(eBoard);
        const pBoard = emptyBoard();
        const pShips = placeShipsRandom(pBoard);
        return {
            enemyBoard: eBoard,
            enemyShips: eShips,
            playerBoard: pBoard,
            playerShips: pShips,
            cursor: { r: Math.floor(GRID / 2), c: Math.floor(GRID / 2) },
            playerHits: 0,
            enemyHits: 0,
            phase: 'battle',
            aiTurn: false,
            gamesWon: getGlobalConfig().highScores?.battleship || 0,
            sessionWins: 0,
            gameOver: false,
            newHighScore: false,
            lastMsg: '',
        };
    };
    const gameState = useRef(makeGame());
    const aiTimerRef = useRef(null);
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    useEffect(() => {
        return () => {
            if (aiTimerRef.current)
                clearTimeout(aiTimerRef.current);
        };
    }, []);
    const aiMove = () => {
        const s = gameState.current;
        s.aiTurn = false;
        if (s.phase !== 'battle' || s.gameOver)
            return;
        const candidates = [];
        for (let r = 0; r < GRID; r++)
            for (let c = 0; c < GRID; c++)
                if (s.playerBoard[r][c] === 'empty' || s.playerBoard[r][c] === 'ship')
                    candidates.push([r, c]);
        if (candidates.length === 0)
            return;
        const [r, c] = candidates[Math.floor(Math.random() * candidates.length)];
        const cell = s.playerBoard[r][c];
        if (cell === 'ship') {
            s.playerBoard[r][c] = 'hit';
            s.enemyHits++;
            for (const ship of s.playerShips) {
                if (ship.cells.includes(`${r},${c}`)) {
                    ship.hits++;
                    if (ship.hits >= ship.size) {
                        ship.cells.forEach(k => {
                            const [sr, sc] = k.split(',').map(Number);
                            s.playerBoard[sr][sc] = 'sunk';
                        });
                    }
                }
            }
        }
        else {
            s.playerBoard[r][c] = 'miss';
        }
        if (s.enemyHits >= TOTAL_SHIPS) {
            s.phase = 'lost';
            s.lastMsg = 'Your fleet has been sunk!';
        }
    };
    useInput((input, key) => {
        const s = gameState.current;
        if (s.gameOver) {
            if (key.escape || key.return || input === ' ') {
                if (aiTimerRef.current)
                    clearTimeout(aiTimerRef.current);
                onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins);
            }
            return;
        }
        if (key.escape) {
            s.gameOver = true;
            if (aiTimerRef.current)
                clearTimeout(aiTimerRef.current);
            if (s.sessionWins > 0) {
                const hs = updateHighScore('battleship', s.gamesWon);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
            }
            onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins);
            return;
        }
        if (s.phase === 'won' || s.phase === 'lost') {
            if ((key.return || input === ' ') && !key.isRepeat) {
                if (aiTimerRef.current)
                    clearTimeout(aiTimerRef.current);
                const fresh = makeGame();
                fresh.gamesWon = s.gamesWon;
                fresh.sessionWins = s.sessionWins;
                fresh.gameOver = s.gameOver;
                fresh.newHighScore = s.newHighScore;
                gameState.current = fresh;
                tick();
            }
            return;
        }
        // Cursor movement stays responsive even during the brief AI volley
        const lower = input.toLowerCase();
        if (key.upArrow || lower === 'w') {
            s.cursor.r = Math.max(0, s.cursor.r - 1);
            tick();
            return;
        }
        if (key.downArrow || lower === 's') {
            s.cursor.r = Math.min(GRID - 1, s.cursor.r + 1);
            tick();
            return;
        }
        if (key.leftArrow || lower === 'a') {
            s.cursor.c = Math.max(0, s.cursor.c - 1);
            tick();
            return;
        }
        if (key.rightArrow || lower === 'd') {
            s.cursor.c = Math.min(GRID - 1, s.cursor.c + 1);
            tick();
            return;
        }
        if ((key.return || input === ' ') && !key.isRepeat) {
            if (s.aiTurn)
                return;
            const { r, c } = s.cursor;
            const cell = s.enemyBoard[r][c];
            if (cell === 'hit' || cell === 'miss' || cell === 'sunk') {
                tick();
                return;
            }
            if (cell === 'ship') {
                s.enemyBoard[r][c] = 'hit';
                s.playerHits++;
                for (const ship of s.enemyShips) {
                    if (ship.cells.includes(`${r},${c}`)) {
                        ship.hits++;
                        if (ship.hits >= ship.size) {
                            ship.cells.forEach(k => {
                                const [sr, sc] = k.split(',').map(Number);
                                s.enemyBoard[sr][sc] = 'sunk';
                            });
                            s.lastMsg = `Sunk the ${ship.name}!`;
                            const cfg = getGlobalConfig();
                            cfg.totalShipsSunk = (cfg.totalShipsSunk || 0) + 1;
                            if (cfg.totalShipsSunk >= 100 && !cfg.unlockedHats?.includes('paperboat')) {
                                if (!cfg.unlockedHats)
                                    cfg.unlockedHats = ['none'];
                                cfg.unlockedHats.push('paperboat');
                                s.lastMsg += ' 🚢 Paper Boat hat unlocked!';
                            }
                            saveGlobalConfig(cfg);
                        }
                        else {
                            s.lastMsg = 'Hit!';
                        }
                    }
                }
            }
            else {
                s.enemyBoard[r][c] = 'miss';
                s.lastMsg = 'Miss!';
            }
            if (s.playerHits >= TOTAL_SHIPS) {
                s.phase = 'won';
                s.gamesWon++;
                s.sessionWins++;
                const hs = updateHighScore('battleship', s.gamesWon);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
                s.lastMsg = '🎉 Enemy fleet destroyed!';
                tick();
                return;
            }
            // Lock firing briefly while AI returns fire (cursor remains free to pre-aim)
            s.aiTurn = true;
            tick();
            aiTimerRef.current = setTimeout(() => { aiMove(); tick(); }, 260);
        }
    });
    const s = gameState.current;
    const bestScore = getGlobalConfig().highScores?.battleship || 0;
    const renderBoard = (board, showShips, showCursor) => (React.createElement(Box, { flexDirection: "column" },
        React.createElement(Text, { dimColor: true }, '  ' + Array.from({ length: GRID }, (_, c) => ` ${c + 1} `).join('')),
        board.map((row, r) => (React.createElement(Box, { key: r, flexDirection: "row" },
            React.createElement(Text, { dimColor: true },
                String.fromCharCode(65 + r),
                " "),
            row.map((cell, c) => {
                const isCursor = showCursor && r === s.cursor.r && c === s.cursor.c;
                let ch = '·';
                let color = 'gray';
                if (cell === 'ship' && showShips) {
                    ch = '□';
                    color = 'cyan';
                }
                if (cell === 'hit') {
                    ch = '✕';
                    color = 'red';
                }
                if (cell === 'miss') {
                    ch = '○';
                    color = 'white';
                }
                if (cell === 'sunk') {
                    ch = '✕';
                    color = 'magenta';
                }
                return React.createElement(Text, { key: c, bold: isCursor, color: isCursor ? 'yellow' : color },
                    isCursor ? '[' : ' ',
                    ch,
                    isCursor ? ']' : ' ');
            }))))));
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "PACKET_ARMADA", width: 86, borderColor: "cyan", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", width: BOARD_BOX_WIDTH * 2 + 2, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "row", gap: 2 },
                        React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "red", paddingX: 1, width: BOARD_BOX_WIDTH, flexShrink: 0 },
                            React.createElement(Text, { bold: true, color: "red" }, "ENEMY WATERS"),
                            renderBoard(s.enemyBoard, false, true)),
                        React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "cyan", paddingX: 1, width: BOARD_BOX_WIDTH, flexShrink: 0 },
                            React.createElement(Text, { bold: true, color: "cyan" }, "YOUR FLEET"),
                            renderBoard(s.playerBoard, true, false))),
                    s.lastMsg !== '' && (React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { color: messageColor(s.lastMsg) }, s.lastMsg))),
                    (s.phase === 'won' || s.phase === 'lost') && (React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { color: s.phase === 'won' ? 'green' : 'red' },
                            s.phase === 'won' ? '🏆 Victory!' : '💀 Defeat!',
                            " Enter/Space = New battle"))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "\u2191\u2193\u2190\u2192/WASD Aim | Space/Enter Fire | Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 2, width: 24, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "cyan", score: s.playerHits, lives: TOTAL_SHIPS - s.enemyHits, danger: TOTAL_SHIPS - s.enemyHits <= 2, phase: s.phase === 'won' || s.phase === 'lost' ? s.phase : 'playing' }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "cyan", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "cyan" }, "\uD83D\uDEA2 PACKET ARMADA"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "GAMES WON"),
                            React.createElement(Text, { color: "yellow" }, s.gamesWon),
                            bestScore > 0 && React.createElement(Text, { dimColor: true },
                                "Best: ",
                                bestScore)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "YOUR HITS"),
                            React.createElement(Text, { color: "red" },
                                s.playerHits,
                                " / ",
                                TOTAL_SHIPS),
                            React.createElement(Text, { bold: true, dimColor: true }, "THEIR HITS"),
                            React.createElement(Text, { color: "cyan" },
                                s.enemyHits,
                                " / ",
                                TOTAL_SHIPS)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "LEGEND"),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "red" }, "\u2715"),
                                React.createElement(Text, { dimColor: true }, " Hit   "),
                                React.createElement(Text, { color: "white" }, "\u25CB"),
                                React.createElement(Text, { dimColor: true }, " Miss")),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "magenta" }, "\u2715"),
                                React.createElement(Text, { dimColor: true }, " Sunk  "),
                                React.createElement(Text, { color: "cyan" }, "\u25A1"),
                                React.createElement(Text, { dimColor: true }, " Ship"))))))),
        React.createElement(Box, { flexGrow: 1 })));
}
