import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { useGameRoom, usePauseWhenHidden } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
import { crawl, enqueueSnakeDirection, newSnakeRun, snakeStepMs } from './snakeMoves.js';
/** Field size that fits the window: 22x14 in a small one, up to 32x20. */
export function snakeField(room) {
    return {
        w: Math.max(22, Math.min(32, Math.floor((room.columns - 40) / 2))),
        h: Math.max(14, Math.min(20, room.rows - 7)),
    };
}
export function SnakeGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const { w: W, h: H } = snakeField(useGameRoom());
    const boxWidth = W * 2 + 8;
    const gameState = useRef({
        ...newSnakeRun(),
        paused: false,
        gameOver: false,
        newHighScore: false,
    });
    const endTimerRef = useRef(null);
    const [, setRender] = useState(0);
    useEffect(() => {
        let timer;
        const tick = () => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            if (!s.paused) {
                const step = crawl(s, W, H);
                if (step !== 'moved') {
                    const hs = updateHighScore('snake', s.score);
                    if (hs.isNewHighScore)
                        s.newHighScore = true;
                    if (hs.milestoneMsg)
                        onMilestoneRef.current?.(hs.milestoneMsg);
                }
                if (step === 'crashed') {
                    s.gameOver = true;
                    setRender(n => n + 1);
                    endTimerRef.current = setTimeout(() => onEndRef.current(s.score >= 10, s.newHighScore, undefined, s.score), 1200);
                    return;
                }
                setRender(n => n + 1);
            }
            timer = setTimeout(tick, snakeStepMs(s.score));
        };
        timer = setTimeout(tick, snakeStepMs(0));
        return () => {
            clearTimeout(timer);
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
        };
    }, []);
    useInput((input, key) => {
        const s = gameState.current;
        if (s.gameOver)
            return;
        if (key.escape) {
            s.gameOver = true;
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
            onEndRef.current(s.score >= 10, s.newHighScore, undefined, s.score);
            return;
        }
        const lower = input.toLowerCase();
        if (lower === 'p') {
            s.paused = !s.paused;
            setRender(n => n + 1);
            return;
        }
        if (s.paused)
            return;
        let nextDir = null;
        if (key.upArrow || lower === 'w')
            nextDir = 'up';
        if (key.downArrow || lower === 's')
            nextDir = 'down';
        if (key.leftArrow || lower === 'a')
            nextDir = 'left';
        if (key.rightArrow || lower === 'd')
            nextDir = 'right';
        if (nextDir) {
            s.turns = enqueueSnakeDirection(s.turns, s.dir, nextDir);
        }
    }, { ignoreRepeats: true });
    usePauseWhenHidden(() => {
        gameState.current.paused = true;
        setRender(n => n + 1);
    });
    const s = gameState.current;
    const bestScore = getGlobalConfig().highScores?.snake || 0;
    // Render game field
    const rows = [];
    for (let y = 0; y < H; y++) {
        const cells = [];
        for (let x = 0; x < W; x++) {
            const isHead = s.snake[0].x === x && s.snake[0].y === y;
            const isBody = !isHead && s.snake.some(p => p.x === x && p.y === y);
            const isFood = s.food.x === x && s.food.y === y;
            let ch = '··';
            let color = s.gameOver ? 'red' : 'green';
            if (isHead) {
                ch = 'OO';
                color = s.gameOver ? 'red' : 'cyan';
            }
            else if (isBody) {
                ch = 'oo';
                color = s.gameOver ? 'red' : 'green';
            }
            else if (isFood) {
                ch = '🍎';
            } // 🍎 is double-width
            cells.push(React.createElement(Text, { key: x, color: color }, ch));
        }
        rows.push(React.createElement(Box, { key: y, flexDirection: "row" }, cells));
    }
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "SNAKE", width: Math.max(86, boxWidth + 32), borderColor: "green", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 2, paddingY: 1, justifyContent: "center", alignItems: "flex-start" },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: boxWidth, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.gameOver ? 'red' : s.paused ? 'yellow' : 'green', paddingX: 1, width: boxWidth, alignItems: "center" },
                        React.createElement(Box, { justifyContent: "space-between", width: "100%", paddingX: 1 },
                            React.createElement(Text, { bold: true, color: "green" }, s.paused ? 'PAUSED' : 'SNAKE 🐍'),
                            React.createElement(Text, { color: "yellow" },
                                "Score: ",
                                s.score)),
                        React.createElement(Box, { flexDirection: "column", borderStyle: "single", borderColor: "gray", paddingX: 1 }, rows)),
                    React.createElement(Box, { marginTop: 1 }, s.paused
                        ? React.createElement(Text, { color: "yellow", bold: true }, "PAUSED \u2014 [P] Resume  |  [Esc] Quit")
                        : React.createElement(Text, { dimColor: true }, "\u2191\u2193\u2190\u2192 / WASD Steer | P Pause | Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 2, width: 26, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "green", score: s.score, phase: s.gameOver ? 'lost' : s.paused ? 'paused' : 'playing' }),
                    React.createElement(Box, { borderStyle: "round", borderColor: "green", paddingX: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "green" }, "SNAKE_OS"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SCORE"),
                            React.createElement(Text, { color: "yellow" },
                                s.score,
                                " snacks eaten"),
                            bestScore > 0 && React.createElement(Text, { dimColor: true },
                                "Best: ",
                                bestScore)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "LENGTH"),
                            React.createElement(Text, { color: "cyan" },
                                s.snake.length,
                                " segments")))))),
        React.createElement(Box, { flexGrow: 1 })));
}
