import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { ProgressBar } from '../ProgressBar.js';
import { GachonBox } from '../components/GachonBox.js';
import { useStageHidden } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
import { nextTarget, timeFor } from './typingTargets.js';
export function TypingGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const typingHighScore = getGlobalConfig().highScores?.typing || 0;
    const [wins, _setWins] = useState(0);
    const winsRef = useRef(0);
    const setWins = (fn) => { const next = fn(winsRef.current); winsRef.current = next; _setWins(next); };
    const [target, setTarget] = useState(() => nextTarget(0, typingHighScore));
    const targetRef = useRef(target);
    const [typed, setTyped] = useState('');
    const typedRef = useRef('');
    const [typoFlash, setTypoFlash] = useState(false);
    const typoTimerRef = useRef(null);
    const endTimerRef = useRef(null);
    const [timeLeftMs, setTimeLeftMs] = useState(timeFor(0, target));
    const baseTimeMsRef = useRef(timeFor(0, target));
    const [gameOver, setGameOver] = useState(false);
    const gameOverRef = useRef(false);
    const newHighScoreRef = useRef(false);
    const hiddenRef = useStageHidden();
    useEffect(() => {
        let lastTick = Date.now();
        const timer = setInterval(() => {
            if (gameOverRef.current)
                return;
            const now = Date.now();
            const delta = now - lastTick;
            lastTick = now;
            if (hiddenRef.current)
                return;
            setTimeLeftMs(t => {
                const next = t - delta;
                if (next <= 0) {
                    setGameOver(true);
                    gameOverRef.current = true;
                    endTimerRef.current = setTimeout(() => onEndRef.current(winsRef.current >= 5, newHighScoreRef.current, undefined, winsRef.current), 1000);
                    return 0;
                }
                return next;
            });
        }, 50);
        return () => {
            clearInterval(timer);
            if (typoTimerRef.current)
                clearTimeout(typoTimerRef.current);
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
        };
    }, []);
    useInput((input, key) => {
        if (gameOverRef.current)
            return;
        if (key.escape) {
            setGameOver(true);
            gameOverRef.current = true;
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
            const hs = updateHighScore('typing', winsRef.current);
            if (hs.isNewHighScore)
                newHighScoreRef.current = true;
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
            onEndRef.current(winsRef.current >= 5, newHighScoreRef.current, undefined, winsRef.current);
            return;
        }
        // Ignore non-text / navigation / modifier keys so they never corrupt progress
        if (!input ||
            input.length !== 1 ||
            key.ctrl ||
            key.meta ||
            key.return ||
            key.tab ||
            key.backspace ||
            key.delete ||
            key.upArrow ||
            key.downArrow ||
            key.leftArrow ||
            key.rightArrow) {
            return;
        }
        const expectedChar = targetRef.current[typedRef.current.length];
        if (expectedChar === undefined)
            return;
        if (input === expectedChar) {
            const newTyped = typedRef.current + input;
            typedRef.current = newTyped;
            setTyped(newTyped);
            setTypoFlash(false);
            if (newTyped === targetRef.current) {
                setWins(w => w + 1);
                const hs = updateHighScore('typing', winsRef.current);
                if (hs.isNewHighScore)
                    newHighScoreRef.current = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
                const newTarget = nextTarget(winsRef.current, typingHighScore);
                targetRef.current = newTarget;
                setTarget(newTarget);
                typedRef.current = '';
                setTyped('');
                const newTime = timeFor(winsRef.current, newTarget);
                baseTimeMsRef.current = newTime;
                setTimeLeftMs(newTime);
            }
        }
        else {
            // Non-destructive typo feedback: flash cursor red briefly without erasing progress
            setTypoFlash(true);
            if (typoTimerRef.current)
                clearTimeout(typoTimerRef.current);
            typoTimerRef.current = setTimeout(() => setTypoFlash(false), 220);
        }
    }, { ignoreRepeats: true });
    const percent = Math.round((timeLeftMs / baseTimeMsRef.current) * 100);
    const donePart = target.slice(0, typed.length);
    const currentChar = target[typed.length] ?? '';
    const remainingPart = target.slice(typed.length + 1);
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "SPEED_TYPER", width: 86, borderColor: "magenta", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 36, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", alignItems: "center", borderStyle: "round", borderColor: gameOver ? 'red' : typoFlash ? 'red' : 'magenta', paddingX: 1, width: 34 },
                        React.createElement(Text, { bold: true, color: "magenta" }, "SPEED TYPER"),
                        React.createElement(Box, { marginTop: 1, paddingX: 2, borderStyle: "round", borderColor: gameOver || typoFlash ? 'red' : 'white' }, gameOver ? (React.createElement(Text, { color: "red" }, "\uD83D\uDCA5")) : (React.createElement(Text, null,
                            React.createElement(Text, { color: "green", bold: true }, donePart),
                            currentChar !== '' && (React.createElement(Text, { inverse: true, bold: true, color: typoFlash ? 'red' : 'cyan' }, currentChar)),
                            React.createElement(Text, { color: "white" }, remainingPart)))),
                        React.createElement(Box, { marginTop: 1 },
                            React.createElement(ProgressBar, { value: percent, color: percent < 25 ? 'red' : 'green', width: 15, showPercent: false })),
                        React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, null,
                                'Streak: ',
                                React.createElement(Text, { bold: true, color: "yellow" }, wins)))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "Type the highlighted char | Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 40, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "magenta", score: wins, lives: typoFlash ? 0 : 1, danger: percent < 30, phase: gameOver ? 'lost' : 'playing' }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "magenta", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "magenta" }, "SPEED TYPER"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "CURRENT STREAK"),
                            React.createElement(Text, { color: "yellow" }, wins + ' correct'),
                            typingHighScore !== undefined && React.createElement(Text, { dimColor: true }, 'Best: ' + typingHighScore)))))),
        React.createElement(Box, { flexGrow: 1 })));
}
