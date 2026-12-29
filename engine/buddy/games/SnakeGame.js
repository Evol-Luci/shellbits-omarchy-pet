import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { useGameRoom, usePauseWhenHidden } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
/** Field size that fits the window: 22x14 in a small one, up to 32x20. */
export function snakeField(room) {
    return {
        w: Math.max(22, Math.min(32, Math.floor((room.columns - 40) / 2))),
        h: Math.max(14, Math.min(20, room.rows - 7)),
    };
}
const MAX_TURN_QUEUE = 2;
const OPPOSITE_DIR = {
    up: 'down',
    down: 'up',
    left: 'right',
    right: 'left',
};
/**
 * Buffers up to 2 crisp upcoming turns while discarding duplicate repeats
 * and illegal 180-degree reversals relative to the last planned heading.
 */
export function enqueueSnakeDirection(queue, currentDir, nextDir) {
    const lastPlanned = queue.length > 0 ? queue[queue.length - 1] : currentDir;
    if (nextDir === lastPlanned || nextDir === OPPOSITE_DIR[lastPlanned]) {
        return queue;
    }
    if (queue.length >= MAX_TURN_QUEUE) {
        // Replace the second buffered turn so rapid corrections feel responsive
        const updated = [...queue];
        updated[MAX_TURN_QUEUE - 1] = nextDir;
        return updated;
    }
    return [...queue, nextDir];
}
export function SnakeGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const { w: W, h: H } = snakeField(useGameRoom());
    const boxWidth = W * 2 + 8;
    const gameState = useRef({
        snake: [{ x: 10, y: 6 }, { x: 9, y: 6 }, { x: 8, y: 6 }],
        dir: 'right',
        food: { x: 15, y: 4 },
        score: 0,
        paused: false,
        gameOver: false,
        newHighScore: false,
    });
    const dirQueue = useRef([]);
    const endTimerRef = useRef(null);
    const [, setRender] = useState(0);
    const randomFood = (snake) => {
        const empties = [];
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                if (!snake.some(seg => seg.x === x && seg.y === y)) {
                    empties.push({ x, y });
                }
            }
        }
        if (empties.length === 0)
            return { x: 0, y: 0 };
        return empties[Math.floor(Math.random() * empties.length)];
    };
    useEffect(() => {
        let timer;
        const tick = () => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            if (!s.paused) {
                if (dirQueue.current.length > 0) {
                    const next = dirQueue.current.shift();
                    if (OPPOSITE_DIR[next] !== s.dir)
                        s.dir = next;
                }
                const head = s.snake[0];
                const newHead = { ...head };
                if (s.dir === 'up')
                    newHead.y--;
                if (s.dir === 'down')
                    newHead.y++;
                if (s.dir === 'left')
                    newHead.x--;
                if (s.dir === 'right')
                    newHead.x++;
                // Wall collision
                if (newHead.x < 0 || newHead.x >= W || newHead.y < 0 || newHead.y >= H) {
                    s.gameOver = true;
                    const hs = updateHighScore('snake', s.score);
                    if (hs.isNewHighScore)
                        s.newHighScore = true;
                    if (hs.milestoneMsg)
                        onMilestoneRef.current?.(hs.milestoneMsg);
                    setRender(n => n + 1);
                    endTimerRef.current = setTimeout(() => onEndRef.current(s.score >= 10, s.newHighScore, undefined, s.score), 1200);
                    return;
                }
                const willEat = newHead.x === s.food.x && newHead.y === s.food.y;
                // Vacating tail cell is legal to move into when not growing
                const bodyToCheck = willEat ? s.snake : s.snake.slice(0, -1);
                if (bodyToCheck.some(p => p.x === newHead.x && p.y === newHead.y)) {
                    s.gameOver = true;
                    const hs = updateHighScore('snake', s.score);
                    if (hs.isNewHighScore)
                        s.newHighScore = true;
                    if (hs.milestoneMsg)
                        onMilestoneRef.current?.(hs.milestoneMsg);
                    setRender(n => n + 1);
                    endTimerRef.current = setTimeout(() => onEndRef.current(s.score >= 10, s.newHighScore, undefined, s.score), 1200);
                    return;
                }
                s.snake.unshift(newHead);
                if (willEat) {
                    s.score++;
                    const hs = updateHighScore('snake', s.score);
                    if (hs.isNewHighScore)
                        s.newHighScore = true;
                    if (hs.milestoneMsg)
                        onMilestoneRef.current?.(hs.milestoneMsg);
                    s.food = randomFood(s.snake);
                }
                else {
                    s.snake.pop();
                }
                setRender(n => n + 1);
            }
            timer = setTimeout(tick, Math.max(80, 200 - s.score * 5));
        };
        timer = setTimeout(tick, 200);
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
            dirQueue.current = enqueueSnakeDirection(dirQueue.current, s.dir, nextDir);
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
