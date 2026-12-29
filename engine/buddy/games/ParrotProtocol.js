import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { useGameRoom } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
const LABELS = ['↑', '↓', '←', '→'];
const COLORS = ['cyan', 'green', 'yellow', 'magenta'];
/** A pad three rows tall when there is room, one otherwise. */
function padArt(label, big) {
    return big ? `         \n    ${label}    \n         ` : `  ${label}  `;
}
export function ParrotProtocol({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const room = useGameRoom();
    const big = room.rows >= 24 && room.columns >= 94;
    const gameState = useRef({
        sequence: [],
        playerPos: 0,
        phase: 'show',
        showIdx: -1,
        score: 0,
        newHighScore: false,
        flashIdx: -1,
        gameOver: false,
    });
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    const playbackRef = useRef(null);
    const flashTimerRef = useRef(null);
    const nextRoundTimerRef = useRef(null);
    const endTimerRef = useRef(null);
    const clearAllTimers = () => {
        if (playbackRef.current)
            clearTimeout(playbackRef.current);
        if (flashTimerRef.current)
            clearTimeout(flashTimerRef.current);
        if (nextRoundTimerRef.current)
            clearTimeout(nextRoundTimerRef.current);
        if (endTimerRef.current)
            clearTimeout(endTimerRef.current);
    };
    const addStep = () => {
        const s = gameState.current;
        s.sequence.push(Math.floor(Math.random() * 4));
        s.playerPos = 0;
        s.phase = 'show';
        s.showIdx = -1;
        s.flashIdx = -1;
    };
    const runPlayback = () => {
        const s = gameState.current;
        let i = 0;
        const next = () => {
            if (s.gameOver)
                return;
            if (i >= s.sequence.length) {
                s.phase = 'input';
                s.flashIdx = -1;
                tick();
                return;
            }
            s.flashIdx = s.sequence[i];
            s.showIdx = i;
            tick();
            i++;
            playbackRef.current = setTimeout(() => {
                if (s.gameOver)
                    return;
                s.flashIdx = -1;
                tick();
                playbackRef.current = setTimeout(next, 230);
            }, 540);
        };
        playbackRef.current = setTimeout(next, 350);
    };
    useEffect(() => {
        addStep();
        runPlayback();
        return () => clearAllTimers();
    }, []);
    useInput((input, key) => {
        const s = gameState.current;
        if (s.gameOver) {
            if (key.escape || key.return || input === ' ') {
                clearAllTimers();
                onEndRef.current(s.score >= 5, s.newHighScore, undefined, s.score);
            }
            return;
        }
        if (key.escape) {
            s.gameOver = true;
            clearAllTimers();
            const hs = updateHighScore('simon', s.score);
            if (hs.isNewHighScore)
                s.newHighScore = true;
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
            onEndRef.current(s.score >= 5, s.newHighScore, undefined, s.score);
            return;
        }
        if (s.phase !== 'input')
            return;
        const lower = input.toLowerCase();
        let pressed = null;
        if (key.upArrow || lower === 'w')
            pressed = 0;
        if (key.downArrow || lower === 's')
            pressed = 1;
        if (key.leftArrow || lower === 'a')
            pressed = 2;
        if (key.rightArrow || lower === 'd')
            pressed = 3;
        if (pressed === null)
            return;
        const expected = s.sequence[s.playerPos];
        if (pressed === expected) {
            s.playerPos++;
            s.flashIdx = pressed;
            if (flashTimerRef.current)
                clearTimeout(flashTimerRef.current);
            flashTimerRef.current = setTimeout(() => {
                s.flashIdx = -1;
                tick();
            }, 240);
            if (s.playerPos >= s.sequence.length) {
                // Lock input immediately during transition so extra presses cannot cause a false miss
                s.phase = 'between';
                s.score = s.sequence.length;
                const hs = updateHighScore('simon', s.score);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
                nextRoundTimerRef.current = setTimeout(() => {
                    if (s.gameOver)
                        return;
                    addStep();
                    tick();
                    runPlayback();
                }, 550);
            }
        }
        else {
            s.gameOver = true;
            s.phase = 'gameover';
            s.score = s.sequence.length - 1;
            const hs = updateHighScore('simon', s.score);
            if (hs.isNewHighScore)
                s.newHighScore = true;
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
            endTimerRef.current = setTimeout(() => onEndRef.current(s.score >= 5, s.newHighScore, undefined, s.score), 1500);
        }
        tick();
    }, { ignoreRepeats: true });
    const s = gameState.current;
    const bestScore = getGlobalConfig().highScores?.simon || 0;
    const renderPad = (dir) => {
        const active = s.flashIdx === dir;
        return (React.createElement(Box, { key: dir, borderStyle: active ? 'double' : 'round', borderColor: active ? COLORS[dir] : 'gray', paddingX: big ? 1 : 0 },
            React.createElement(Text, { bold: true, inverse: active, color: active ? COLORS[dir] : 'gray' }, padArt(LABELS[dir], big))));
    };
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "PARROT_PROTOCOL", width: big ? 94 : 86, borderColor: "magenta", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: big ? 46 : 36, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", alignItems: "center", borderStyle: "round", borderColor: s.gameOver ? 'red' : 'magenta', paddingX: 2, width: big ? 46 : 34 },
                        React.createElement(Text, { bold: true, color: "magenta" }, "PARROT PROTOCOL \uD83C\uDFB5"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column", alignItems: "center" },
                            React.createElement(Box, { justifyContent: "center" }, renderPad(0)),
                            React.createElement(Box, { flexDirection: "row", gap: 1 },
                                renderPad(2),
                                renderPad(1),
                                renderPad(3))),
                        React.createElement(Box, { marginTop: 1 },
                            s.phase === 'show' && !s.gameOver && React.createElement(Text, { color: "yellow" }, "Watch the sequence\u2026"),
                            s.phase === 'input' && !s.gameOver && React.createElement(Text, { color: "cyan" },
                                "Your turn! (",
                                s.playerPos,
                                "/",
                                s.sequence.length,
                                ")"),
                            s.phase === 'between' && !s.gameOver && React.createElement(Text, { color: "green" }, "\u2713 Nice! Next round\u2026"),
                            s.gameOver && React.createElement(Text, { color: "red" },
                                "\u2717 Wrong! Length was ",
                                s.sequence.length,
                                ".")),
                        React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { dimColor: true }, "Length: "),
                            React.createElement(Text, { color: "cyan" }, s.sequence.length))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "\u2191\u2193\u2190\u2192 / WASD Repeat | Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 40, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "magenta", score: s.score, danger: s.sequence.length >= 10, phase: s.gameOver ? 'lost' : 'playing' }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "magenta", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "magenta" }, "PARROT PROTOCOL"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SEQUENCE LENGTH"),
                            React.createElement(Text, { color: "yellow" }, s.score > 0 ? s.score : s.sequence.length),
                            bestScore > 0 && React.createElement(Text, { dimColor: true },
                                "Best: ",
                                bestScore)))))),
        React.createElement(Box, { flexGrow: 1 })));
}
