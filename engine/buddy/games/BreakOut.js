import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useHeldKeys } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { getCompanion } from '../roster.js';
import { updateHighScore } from '../achievements.js';
import { renderNarrowFace } from '../sprites.js';
import { GachonBox } from '../components/GachonBox.js';
import { usePauseWhenHidden } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
import { FIELD_HEIGHT, FIELD_WIDTH, PADDLE_SPEED_NORMAL, PADDLE_WIDTH, fly, holdBall, launchBall, newBashRun } from './petBash.js';
const TICK_MS = 16; // 60 Hz paddle & input loop
// Paddle speed in columns per second, with Shift
const PADDLE_SPEED_SLOW = 13;
// Matches ~1 cell interval at normal speed so quick taps step exactly 1 column
// while holds transition seamlessly into continuous 60Hz glide with zero stutter.
const TAP_GRACE_MS = 38;
const LEFT_KEYS = ['left', 'a'];
const RIGHT_KEYS = ['right', 'd'];
export function BreakOut({ onEnd, onMilestone }) {
    // Latest-ref: onEnd changes every 500ms tick in CompanionSprite; store it
    // here so the game-loop closure never captures a stale reference.
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const startRef = useRef(null);
    startRef.current ??= newBashRun();
    const gameState = useRef({
        ...startRef.current,
        paused: false,
        newHighScore: false,
        lastLaunchDir: 1,
        holdMs: 0,
        lastAxis: 0,
    });
    const [, setRenderTrigger] = useState(0);
    const lastRenderSigRef = useRef('');
    const endTimerRef = useRef(null);
    const computeRenderSig = () => {
        const s = gameState.current;
        const treatsSig = s.fallingTreats.map(t => `${Math.round(t.x)},${Math.floor(t.y)}`).join(';');
        const brokenCount = s.blocks.reduce((acc, b) => acc + (b.broken ? 1 : 0), 0);
        return `${Math.round(s.paddleX)}|${Math.round(s.ballX)},${Math.round(s.ballY)}|${brokenCount}|${treatsSig}|${s.score}|${s.lives}|${s.level}|${s.waiting ? 1 : 0}|${s.paused ? 1 : 0}|${s.gameOver ? 1 : 0}`;
    };
    const renderIfDirty = () => {
        const sig = computeRenderSig();
        if (sig !== lastRenderSigRef.current) {
            lastRenderSigRef.current = sig;
            setRenderTrigger(t => t + 1);
        }
    };
    const heldKeysRef = useHeldKeys({
        onPress: (input, key) => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            if (key.escape) {
                s.gameOver = true;
                if (endTimerRef.current)
                    clearTimeout(endTimerRef.current);
                onEndRef.current(s.score >= 100, s.newHighScore, undefined, s.score);
                return;
            }
            if (key.keyId === 'p') {
                s.paused = !s.paused;
                if (s.paused)
                    heldKeysRef.current.clearAll();
                renderIfDirty();
                return;
            }
            if (s.paused)
                return;
            // Instant 1-column discrete nudge on press so quick taps are razor-sharp
            if (key.keyId === 'left' || key.keyId === 'a') {
                s.paddleX = Math.max(0, s.paddleX - 1);
                s.lastLaunchDir = -1;
                s.holdMs = 0;
                s.lastAxis = -1;
                if (s.waiting)
                    holdBall(s);
                renderIfDirty();
            }
            else if (key.keyId === 'right' || key.keyId === 'd') {
                s.paddleX = Math.min(FIELD_WIDTH - PADDLE_WIDTH, s.paddleX + 1);
                s.lastLaunchDir = 1;
                s.holdMs = 0;
                s.lastAxis = 1;
                if (s.waiting)
                    holdBall(s);
                renderIfDirty();
            }
            // Launch ball with Space, Enter, Up, or W
            if (s.waiting &&
                (input === ' ' || key.return || key.upArrow || key.keyId === 'w')) {
                const axis = heldKeysRef.current.getAxis(LEFT_KEYS, RIGHT_KEYS);
                const launchDir = axis !== 0 ? axis : s.lastLaunchDir;
                launchBall(s, launchDir);
                renderIfDirty();
            }
        },
    });
    useEffect(() => {
        renderIfDirty();
        let timer;
        let lastNow = Date.now();
        const tick = () => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            const now = Date.now();
            const dtMs = Math.min(50, Math.max(1, now - lastNow));
            lastNow = now;
            if (!s.paused) {
                // Smooth 60Hz sub-cell paddle movement decoupled from ball tick speed
                const axis = heldKeysRef.current.getAxis(LEFT_KEYS, RIGHT_KEYS);
                if (axis !== 0) {
                    if (axis !== s.lastAxis) {
                        s.holdMs = 0;
                        s.lastAxis = axis;
                    }
                    else {
                        s.holdMs += dtMs;
                    }
                    if (s.holdMs >= TAP_GRACE_MS) {
                        const speed = heldKeysRef.current.isShiftHeld() ? PADDLE_SPEED_SLOW : PADDLE_SPEED_NORMAL;
                        s.paddleX = Math.max(0, Math.min(FIELD_WIDTH - PADDLE_WIDTH, s.paddleX + axis * speed * (dtMs / 1000)));
                    }
                    s.lastLaunchDir = axis;
                }
                else {
                    s.holdMs = 0;
                    s.lastAxis = 0;
                }
                const before = s.score;
                fly(s, dtMs);
                if (s.score > before) {
                    const hs = updateHighScore('breakout', s.score);
                    if (hs.isNewHighScore)
                        s.newHighScore = true;
                    if (hs.milestoneMsg)
                        onMilestoneRef.current?.(hs.milestoneMsg);
                }
                if (s.gameOver) {
                    renderIfDirty();
                    endTimerRef.current = setTimeout(() => onEndRef.current(s.score >= 100, s.newHighScore, undefined, s.score), 1500);
                    return;
                }
                renderIfDirty();
            }
            timer = setTimeout(tick, TICK_MS);
        };
        timer = setTimeout(tick, TICK_MS);
        return () => {
            clearTimeout(timer);
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
        };
    }, []);
    usePauseWhenHidden(() => {
        gameState.current.paused = true;
        renderIfDirty();
    });
    const s = gameState.current;
    const breakHighScore = getGlobalConfig().highScores?.breakout || 0;
    const buddy = getCompanion();
    const rawFace = buddy ? renderNarrowFace(buddy, PADDLE_WIDTH) : '(◉_◉)';
    const faceStr = rawFace.replace(/\n/g, '').padEnd(PADDLE_WIDTH, ' ').substring(0, PADDLE_WIDTH);
    const paddleCol = Math.max(0, Math.min(FIELD_WIDTH - PADDLE_WIDTH, Math.round(s.paddleX)));
    const fieldRows = [];
    for (let y = 0; y < FIELD_HEIGHT; y++) {
        if (y === FIELD_HEIGHT - 1) {
            const preSpaces = paddleCol;
            const postSpaces = Math.max(0, FIELD_WIDTH - paddleCol - PADDLE_WIDTH);
            fieldRows.push(React.createElement(Box, { key: y, flexDirection: "row", width: FIELD_WIDTH, height: 1 },
                React.createElement(Text, null, ' '.repeat(preSpaces)),
                React.createElement(Text, { bold: true, color: "green" }, faceStr),
                React.createElement(Text, null, ' '.repeat(postSpaces))));
        }
        else {
            const charRow = Array(FIELD_WIDTH).fill(' ');
            s.blocks.forEach(b => {
                if (!b.broken && b.y === y) {
                    charRow[b.x] = '[';
                    charRow[b.x + 1] = ']';
                }
            });
            s.fallingTreats.forEach(t => {
                const ty = Math.floor(t.y);
                const tx = Math.round(t.x);
                if (ty === y && tx >= 0 && tx < FIELD_WIDTH)
                    charRow[tx] = '@';
            });
            const by = Math.round(s.ballY);
            const bx = Math.round(s.ballX);
            if (by === y && bx >= 0 && bx < FIELD_WIDTH) {
                charRow[bx] = s.gameOver ? 'x' : 'o';
            }
            const finalNodes = [];
            let currentWord = '';
            let currentColor = 'white';
            for (let x = 0; x < FIELD_WIDTH; x++) {
                const c = charRow[x];
                let color = 'white';
                let bold = false;
                if (c === '[' || c === ']') {
                    color = 'magenta';
                }
                else if (c === '@') {
                    color = 'yellow';
                }
                else if (c === 'o' || c === 'x') {
                    color = s.gameOver ? 'red' : (s.waiting ? 'cyan' : 'white');
                    bold = true;
                }
                const colorKey = color + (bold ? '-bold' : '');
                if (colorKey === currentColor) {
                    currentWord += c;
                }
                else {
                    if (currentWord)
                        finalNodes.push(React.createElement(Text, { key: x, color: currentColor.split('-')[0], bold: currentColor.includes('bold') }, currentWord));
                    currentColor = colorKey;
                    currentWord = c;
                }
            }
            if (currentWord)
                finalNodes.push(React.createElement(Text, { key: "end", color: currentColor.split('-')[0], bold: currentColor.includes('bold') }, currentWord));
            fieldRows.push(React.createElement(Box, { key: y, flexDirection: "row", width: FIELD_WIDTH, height: 1 }, finalNodes));
        }
    }
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "PET_BASH", width: 86, borderColor: "cyan", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: FIELD_WIDTH + 4, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.gameOver ? 'red' : s.paused ? 'yellow' : 'cyan', paddingX: 0, width: FIELD_WIDTH + 4 },
                        React.createElement(Box, { justifyContent: "space-between", paddingX: 1 },
                            React.createElement(Text, { bold: true, color: "cyan" }, s.paused ? 'PAUSED' : 'PET BASH'),
                            React.createElement(Text, { color: "yellow" },
                                "Lvl ",
                                s.level)),
                        React.createElement(Box, { flexDirection: "column", width: FIELD_WIDTH, marginX: 1 }, fieldRows)),
                    React.createElement(Box, { marginTop: 1 }, s.paused
                        ? React.createElement(Text, { color: "yellow", bold: true }, "PAUSED \u2014 [P] Resume  |  [Esc] Quit")
                        : s.waiting && !s.gameOver
                            ? React.createElement(Text, { color: "yellow", bold: true }, "\u2190\u2192/AD Aim | Space Launch | Esc Quit")
                            : React.createElement(Text, { dimColor: true }, "\u2190\u2192/AD Move | Shift Slow | P Pause"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 2, width: 40, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "cyan", score: s.score, lives: s.lives, danger: s.lives <= 1, phase: s.gameOver ? 'lost' : s.paused ? 'paused' : 'playing' }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "cyan", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "cyan" }, "PET BASH"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SCORE"),
                            React.createElement(Text, { color: "yellow" }, s.score),
                            breakHighScore > 0 && React.createElement(Text, { dimColor: true }, 'Best: ' + breakHighScore)),
                        React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, null, 'LIVES: '),
                            React.createElement(Text, { color: s.lives <= 1 ? 'red' : 'green' }, '♥ '.repeat(Math.max(0, s.lives)))))))),
        React.createElement(Box, { flexGrow: 1 })));
}
