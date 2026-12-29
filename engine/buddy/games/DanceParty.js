import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { useGameRoom, usePauseWhenHidden } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
// Standard rhythm lane order: Left, Down, Up, Right (matches ← ↓ ↑ → and A S W D)
const LANE_LABELS = ['←', '↓', '↑', '→'];
export function DanceParty({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    // Taller windows show arrows earlier; the hit zone stays the bottom two rows.
    const last = Math.max(10, Math.min(16, useGameRoom().rows - 15)) - 1;
    const gameState = useRef({
        arrows: [],
        lives: 3,
        score: 0,
        streak: 0,
        tickCount: 0,
        nextId: 0,
        paused: false,
        gameOver: false,
        flashHit: [0, 0, 0, 0],
        feedback: '',
        feedbackTicks: 0,
        newHighScore: false,
    });
    const endTimerRef = useRef(null);
    const [, setRenderTrigger] = useState(0);
    useEffect(() => {
        let timer;
        const tick = () => {
            const s = gameState.current;
            if (s.gameOver)
                return;
            if (!s.paused) {
                s.tickCount++;
                let died = false;
                s.arrows.forEach(a => { if (!a.hit)
                    a.y++; });
                const missed = s.arrows.filter(a => a.y > last && !a.hit).length;
                if (missed > 0) {
                    s.lives -= missed;
                    s.streak = 0;
                    s.feedback = 'MISS!';
                    s.feedbackTicks = 3;
                    if (s.lives <= 0) {
                        s.gameOver = true;
                        died = true;
                    }
                }
                s.arrows = s.arrows.filter(a => a.y <= last && !a.hit);
                for (let i = 0; i < 4; i++) {
                    if (s.flashHit[i] > 0)
                        s.flashHit[i]--;
                }
                if (s.feedbackTicks > 0) {
                    s.feedbackTicks--;
                    if (s.feedbackTicks === 0)
                        s.feedback = '';
                }
                if (died) {
                    setRenderTrigger(t => t + 1);
                    endTimerRef.current = setTimeout(() => onEndRef.current(s.score >= 10, s.newHighScore, undefined, s.score), 1500);
                    return;
                }
                const spawnFreq = Math.max(3, 10 - Math.floor(s.score / 20));
                if (s.tickCount % spawnFreq === 0) {
                    const count = (s.score > 50 && Math.random() < 0.3) ? 2 : 1;
                    const lanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, count);
                    lanes.forEach(l => {
                        s.arrows.push({ id: s.nextId++, lane: l, y: 0, hit: false });
                    });
                }
                setRenderTrigger(t => t + 1);
            }
            timer = setTimeout(tick, Math.max(70, 140 - s.score * 0.75));
        };
        timer = setTimeout(tick, 140);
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
            setRenderTrigger(t => t + 1);
            return;
        }
        if (s.paused)
            return;
        let lane = null;
        if (key.leftArrow || lower === 'a')
            lane = 0;
        if (key.downArrow || lower === 's')
            lane = 1;
        if (key.upArrow || lower === 'w')
            lane = 2;
        if (key.rightArrow || lower === 'd')
            lane = 3;
        if (lane === null)
            return;
        // Pick the lowest (closest to target) unhit arrow in this lane within hit window (the last three rows)
        let bestIdx = -1;
        let bestY = -1;
        for (let i = 0; i < s.arrows.length; i++) {
            const a = s.arrows[i];
            if (!a.hit && a.lane === lane && a.y >= last - 2 && a.y <= last && a.y > bestY) {
                bestY = a.y;
                bestIdx = i;
            }
        }
        if (bestIdx !== -1) {
            s.arrows[bestIdx].hit = true;
            s.score++;
            s.streak++;
            s.flashHit[lane] = 3;
            s.feedback = bestY >= last - 1 ? 'PERFECT!' : 'GOOD!';
            s.feedbackTicks = 3;
            const hs = updateHighScore('dance', s.score);
            if (hs.isNewHighScore)
                s.newHighScore = true;
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
        }
        else {
            s.streak = 0;
            s.feedback = 'MISS!';
            s.feedbackTicks = 3;
        }
        setRenderTrigger(t => t + 1);
    }, { ignoreRepeats: true });
    const s = gameState.current;
    usePauseWhenHidden(() => {
        gameState.current.paused = true;
        setRenderTrigger(t => t + 1);
    });
    const danceHighScore = getGlobalConfig().highScores?.dance || 0;
    const rows = [];
    for (let y = 0; y <= last; y++) {
        const cells = [];
        for (let lane = 0; lane < 4; lane++) {
            const arrow = s.arrows.find(a => !a.hit && a.lane === lane && a.y === y);
            const isBottom = y >= last - 1;
            const flash = s.flashHit[lane] > 0 && isBottom;
            if (arrow) {
                cells.push(React.createElement(Text, { key: lane, color: isBottom ? 'yellow' : 'cyan', bold: true },
                    "  ",
                    LANE_LABELS[lane],
                    "  "));
            }
            else if (isBottom) {
                cells.push(React.createElement(Text, { key: lane, color: flash ? 'green' : 'gray' },
                    "[ ",
                    LANE_LABELS[lane],
                    " ]"));
            }
            else {
                cells.push(React.createElement(Text, { key: lane, color: "gray" }, "  \u00B7  "));
            }
        }
        rows.push(React.createElement(Box, { key: y, flexDirection: "row", justifyContent: "center", gap: 1 }, cells));
    }
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(Box, { alignSelf: "center" },
            React.createElement(GachonBox, { title: "DANCE_PARTY", width: 86, borderColor: "magenta", headerVariant: "game", footerVariant: "game" },
                React.createElement(Box, { flexDirection: "row", width: "100%", justifyContent: "space-between" },
                    React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 38, flexShrink: 0 },
                        React.createElement(Box, { flexDirection: "column", alignItems: "center", borderStyle: "round", borderColor: s.gameOver ? 'red' : s.paused ? 'yellow' : 'magenta', paddingX: 1, width: 34 },
                            React.createElement(Text, { bold: true, color: "magenta" }, s.paused ? 'PAUSED' : 'DANCE PARTY 💃'),
                            React.createElement(Box, { marginTop: 1, paddingX: 1, borderStyle: "single", borderColor: s.gameOver ? 'red' : 'gray', flexDirection: "column" }, rows),
                            React.createElement(Box, { marginTop: 1, justifyContent: "space-between", width: 26 },
                                React.createElement(Text, null,
                                    'SCORE: ',
                                    React.createElement(Text, { color: "cyan" }, s.score)),
                                React.createElement(Text, { bold: true, color: s.feedback === 'PERFECT!' ? 'green' : s.feedback === 'GOOD!' ? 'cyan' : 'red' }, s.feedback || ' '),
                                React.createElement(Text, null,
                                    'STREAK: ',
                                    React.createElement(Text, { color: "yellow" }, s.streak))),
                            React.createElement(Box, { marginTop: 1 },
                                React.createElement(Text, null,
                                    'LIVES: ',
                                    React.createElement(Text, { color: s.lives <= 1 ? 'red' : 'green' }, '♥ '.repeat(Math.max(0, s.lives)))))),
                        React.createElement(Box, { marginTop: 1 }, s.paused
                            ? React.createElement(Text, { color: "yellow", bold: true }, "PAUSED \u2014 [P] Resume | [Esc] Quit")
                            : React.createElement(Text, { dimColor: true }, "\u2190 \u2193 \u2191 \u2192 / ASWD Match | P Pause"))),
                    React.createElement(Box, { flexDirection: "column", width: 40, flexShrink: 0 },
                        React.createElement(PetPanel, { color: "magenta", score: s.score, lives: s.lives, danger: s.lives <= 1, phase: s.gameOver ? 'lost' : s.paused ? 'paused' : 'playing' }),
                        React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "magenta", paddingX: 1 },
                            React.createElement(Text, { bold: true, color: "magenta" }, "DANCE PARTY"),
                            React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                                React.createElement(Text, { bold: true, dimColor: true }, "SCORE"),
                                React.createElement(Text, { color: "yellow" }, s.score),
                                danceHighScore > 0 && React.createElement(Text, { dimColor: true }, 'Best: ' + danceHighScore))))))),
        React.createElement(Box, { flexGrow: 1 })));
}
