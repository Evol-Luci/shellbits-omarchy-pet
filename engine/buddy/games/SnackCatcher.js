import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useHeldKeys } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { useGameRoom, usePauseWhenHidden } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
import { renderFace } from '../sprites.js';
import { getCompanion } from '../roster.js';
const TICK_MS = 16; // 60 Hz physics loop
// Smooth movement speeds (columns per second)
const TAP_GRACE_MS = 42;
const ACCEL_TIME_MS = 160;
const BASE_SPEED_CPS = 24;
const MAX_SPEED_CPS = 44;
const SLOW_SPEED_CPS = 14;
/** Field size that fits the window: 40x12 in a small one, up to 56x18. */
export function snackField(room) {
    return {
        width: Math.max(40, Math.min(56, room.columns - 46)),
        height: Math.max(12, Math.min(18, room.rows - 7)),
    };
}
const LEFT_KEYS = ['left', 'a'];
const RIGHT_KEYS = ['right', 'd'];
export function SnackCatcher({ onEnd, onCancel, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onCancelRef = useRef(onCancel);
    onCancelRef.current = onCancel;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const { width: FIELD_WIDTH, height: FIELD_HEIGHT } = snackField(useGameRoom());
    const [ready, setReady] = useState(false);
    const readyRef = useRef(false);
    readyRef.current = ready;
    const companion = getCompanion();
    const rawFace = companion ? renderFace(companion) : '(◉_◉)';
    // Create a paddle that is nicely padded and a fixed width
    const PADDLE_WIDTH = 9;
    const paddleStrRaw = ` ${rawFace} `;
    const PADDLE_STR = paddleStrRaw.padEnd(PADDLE_WIDTH, ' ').substring(0, PADDLE_WIDTH);
    const gameState = useRef({
        buddyX: Math.floor((FIELD_WIDTH - PADDLE_WIDTH) / 2),
        snack: { x: Math.floor(Math.random() * (FIELD_WIDTH - 2)), y: 0 },
        score: 0,
        gameOver: false,
        paused: false,
        newHighScore: false,
        snackAccumMs: 0,
        holdMs: 0,
        lastAxis: 0,
    });
    const [, setRenderTrigger] = useState(0);
    const lastRenderSigRef = useRef('');
    const renderIfDirty = () => {
        const s = gameState.current;
        const sig = `${Math.round(s.buddyX)}|${Math.round(s.snack.x)},${Math.floor(s.snack.y)}|${s.score}|${s.paused ? 1 : 0}|${s.gameOver ? 1 : 0}`;
        if (sig !== lastRenderSigRef.current) {
            lastRenderSigRef.current = sig;
            setRenderTrigger(t => t + 1);
        }
    };
    const heldKeysRef = useHeldKeys({
        onPress: (input, key) => {
            const s = gameState.current;
            if (!readyRef.current) {
                if (input === ' ' || key.return) {
                    setReady(true);
                    return;
                }
                if (key.escape) {
                    if (onCancelRef.current)
                        onCancelRef.current();
                    else
                        onEndRef.current(false, false);
                    return;
                }
                return;
            }
            if (s.gameOver)
                return;
            if (key.escape) {
                s.gameOver = true;
                onEndRef.current(s.score >= 5, s.newHighScore, undefined, s.score);
                return;
            }
            if (key.keyId === 'p') {
                s.paused = !s.paused;
                if (s.paused) {
                    heldKeysRef.current.clearAll();
                    s.holdMs = 0;
                    s.lastAxis = 0;
                }
                renderIfDirty();
                return;
            }
            if (s.paused)
                return;
            // Instant 1-column tap nudge so micro-adjustments are immediate and exact
            if (key.keyId === 'left' || key.keyId === 'a') {
                s.buddyX = Math.max(0, s.buddyX - 1);
                s.holdMs = 0;
                s.lastAxis = -1;
                renderIfDirty();
            }
            else if (key.keyId === 'right' || key.keyId === 'd') {
                s.buddyX = Math.min(FIELD_WIDTH - PADDLE_WIDTH, s.buddyX + 1);
                s.holdMs = 0;
                s.lastAxis = 1;
                renderIfDirty();
            }
        },
    });
    useEffect(() => {
        if (!ready)
            return;
        let timer;
        let lastNow = Date.now();
        renderIfDirty();
        const tick = () => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            const now = Date.now();
            const dtMs = Math.min(50, Math.max(1, now - lastNow));
            lastNow = now;
            if (!s.paused) {
                // Smooth delta-time steering with gentle ramp-up and instant release stop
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
                        const progress = Math.min(1, (s.holdMs - TAP_GRACE_MS) / ACCEL_TIME_MS);
                        const speed = heldKeysRef.current.isShiftHeld()
                            ? SLOW_SPEED_CPS
                            : BASE_SPEED_CPS + (MAX_SPEED_CPS - BASE_SPEED_CPS) * progress;
                        s.buddyX = Math.max(0, Math.min(FIELD_WIDTH - PADDLE_WIDTH, s.buddyX + axis * speed * (dtMs / 1000)));
                    }
                }
                else {
                    s.holdMs = 0;
                    s.lastAxis = 0;
                }
                // Snack falling cadence: ramps smoothly from 400ms/row down to 128ms/row
                const snackStepMs = Math.max(128, (25 - Math.floor(s.score / 3)) * 16);
                s.snackAccumMs += dtMs;
                if (s.snackAccumMs >= snackStepMs) {
                    s.snackAccumMs -= snackStepMs;
                    s.snack.y += 1;
                    if (s.snack.y >= FIELD_HEIGHT - 1) {
                        const snackCenter = s.snack.x + 1; // 🍎 is 2 chars wide, center is x+1
                        const paddleStart = Math.round(s.buddyX);
                        const paddleEnd = paddleStart + PADDLE_WIDTH;
                        if (snackCenter >= paddleStart && snackCenter <= paddleEnd + 1) {
                            s.score += 1;
                            s.snack = { x: Math.floor(Math.random() * (FIELD_WIDTH - 2)), y: 0 };
                            const hsResult = updateHighScore('snack', s.score);
                            if (hsResult.isNewHighScore)
                                s.newHighScore = true;
                            if (hsResult.milestoneMsg)
                                onMilestoneRef.current?.(hsResult.milestoneMsg);
                        }
                        else {
                            s.gameOver = true;
                            renderIfDirty();
                            onEndRef.current(s.score >= 5, s.newHighScore, undefined, s.score);
                            return;
                        }
                    }
                }
                renderIfDirty();
            }
            timer = setTimeout(tick, TICK_MS);
        };
        timer = setTimeout(tick, TICK_MS);
        return () => {
            clearTimeout(timer);
        };
    }, [ready]);
    const s = gameState.current;
    const snackHighScore = getGlobalConfig().highScores?.snack;
    const fieldRows = [];
    for (let y = 0; y < FIELD_HEIGHT; y++) {
        if (y === FIELD_HEIGHT - 1) {
            const px = Math.round(s.buddyX);
            const preSpaces = Math.max(0, px);
            const postSpaces = Math.max(0, FIELD_WIDTH - preSpaces - PADDLE_WIDTH);
            fieldRows.push(React.createElement(Box, { key: y, flexDirection: "row", width: FIELD_WIDTH, height: 1 },
                React.createElement(Text, null, ' '.repeat(preSpaces)),
                React.createElement(Text, { bold: true, color: "cyan" }, PADDLE_STR),
                React.createElement(Text, null, ' '.repeat(postSpaces))));
        }
        else {
            const sy = Math.floor(s.snack.y);
            const sx = Math.round(s.snack.x);
            if (y === sy && ready && !s.gameOver) {
                const preSpaces = Math.max(0, sx);
                const postSpaces = Math.max(0, FIELD_WIDTH - preSpaces - 2);
                fieldRows.push(React.createElement(Box, { key: y, flexDirection: "row", width: FIELD_WIDTH, height: 1 },
                    React.createElement(Text, null, ' '.repeat(preSpaces)),
                    React.createElement(Text, { color: "red" }, "\uD83C\uDF4E"),
                    React.createElement(Text, null, ' '.repeat(postSpaces))));
            }
            else {
                fieldRows.push(React.createElement(Box, { key: y, flexDirection: "row", width: FIELD_WIDTH, height: 1 },
                    React.createElement(Text, null, ' '.repeat(FIELD_WIDTH))));
            }
        }
    }
    usePauseWhenHidden(() => {
        gameState.current.paused = true;
        renderIfDirty();
    });
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "SNACK_CATCHER", width: Math.max(86, FIELD_WIDTH + 46), borderColor: "yellow", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 2, paddingY: 1, justifyContent: "center", alignItems: "flex-start" },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: FIELD_WIDTH + 8, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.gameOver ? 'red' : (ready ? 'yellow' : 'cyan'), paddingX: 1, width: FIELD_WIDTH + 6, alignItems: "center" },
                        React.createElement(Box, { justifyContent: "space-between", width: "100%", paddingX: 1 },
                            React.createElement(Text, { bold: true, color: "yellow" }, s.paused ? 'PAUSED' : 'SNACK_BUFFER'),
                            React.createElement(Text, { color: "red" },
                                "\uD83C\uDF4E ",
                                s.score)),
                        React.createElement(Box, { flexDirection: "column", marginX: 1, borderStyle: "single", borderColor: "gray", paddingX: 1, height: FIELD_HEIGHT + 2 }, !ready ? (React.createElement(Box, { flexGrow: 1, flexDirection: "column", alignItems: "center", justifyContent: "center", width: FIELD_WIDTH },
                            React.createElement(Text, { bold: true, color: "cyan" }, "\uD83C\uDF4E"),
                            React.createElement(Box, { marginTop: 1 },
                                React.createElement(Text, { bold: true, color: "cyan" }, "Press [Space] or [Enter] to initialize!")),
                            React.createElement(Box, { marginTop: 1 },
                                React.createElement(Text, { dimColor: true }, "[Esc] Return to Arcade Menu")))) : (React.createElement(Box, { flexDirection: "column" }, fieldRows)))),
                    React.createElement(Box, { marginTop: 1 }, s.paused
                        ? React.createElement(Text, { color: "yellow", bold: true }, "PAUSED \u2014 [P] Resume  |  [Esc] Quit")
                        : React.createElement(Text, { dimColor: true }, ready ? '←→/AD Steer | Shift Slow | P Pause | Esc Quit' : 'Awaiting manual override...'))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 30, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "yellow", score: s.score, phase: s.gameOver ? 'lost' : s.paused ? 'paused' : 'playing' }),
                    React.createElement(Box, { borderStyle: "round", borderColor: "yellow", paddingX: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "yellow" }, "STATUS"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SCORE"),
                            React.createElement(Text, { color: "yellow" },
                                s.score,
                                " snacks"),
                            snackHighScore !== undefined && React.createElement(Text, { dimColor: true },
                                "Best: ",
                                snackHighScore)))))),
        React.createElement(Box, { flexGrow: 1 })));
}
