import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { PetPanel } from '../components/PetPanel.js';
import { GALLOWS, MAX_WRONG, guessLetter, newHangmanRun, nextHangmanWord } from './hangmanWords.js';
export function HangmanGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const gameState = useRef({
        ...newHangmanRun(),
        gameOver: false,
        newHighScore: false,
        msg: '',
    });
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
                onEndRef.current(s.wins > 0, s.newHighScore, undefined, s.wins);
            }
            return;
        }
        if (key.escape) {
            s.gameOver = true;
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
            onEndRef.current(s.wins > 0, s.newHighScore, undefined, s.wins);
            return;
        }
        if (key.ctrl || key.meta)
            return;
        const ch = input.toLowerCase();
        if (!/^[a-z]$/.test(ch))
            return;
        const heard = guessLetter(s, ch);
        s.msg = heard === 'again' ? `Already tried "${ch}"!` : '';
        if (heard === 'dead') {
            s.gameOver = true;
            endTimerRef.current = setTimeout(() => onEndRef.current(s.wins > 0, s.newHighScore, undefined, s.wins), 1500);
        }
        else if (heard === 'solved') {
            // Counts on from the save, which a sync with the phone may have raised meanwhile
            const hs = updateHighScore('hangman', (getGlobalConfig().highScores?.hangman || 0) + 1);
            if (hs.isNewHighScore)
                s.newHighScore = true;
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
            s.msg = `✓ "${s.word.toUpperCase()}" solved! Next word...`;
            nextHangmanWord(s);
        }
        tick();
    }, { ignoreRepeats: true });
    const s = gameState.current;
    const bestScore = getGlobalConfig().highScores?.hangman || 0;
    const gallowRow = GALLOWS[s.wrong] ?? GALLOWS[MAX_WRONG];
    const wordDisplay = s.word.split('').map(c => (s.guessed.includes(c) || s.gameOver ? c : '_')).join(' ');
    const guessedStr = [...s.guessed].sort().join(' ') || ' ';
    const remaining = MAX_WRONG - s.wrong;
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "HANGMAN", width: 86, borderColor: "green", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 36 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.gameOver ? 'red' : 'green', paddingX: 2, width: 36, flexShrink: 0 },
                        React.createElement(Text, { bold: true, color: "green" }, "HANGMAN"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" }, gallowRow.map((row, i) => React.createElement(Text, { key: i, color: s.wrong >= 7 ? 'red' : 'yellow' }, row))),
                        React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { bold: true, color: s.gameOver && s.wrong >= 7 ? 'red' : 'cyan' }, wordDisplay)),
                        React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { dimColor: true }, "Guessed: "),
                            React.createElement(Text, { color: "yellow" }, guessedStr)),
                        s.msg !== '' && React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { color: "cyan" }, s.msg)),
                        s.gameOver && s.wrong >= 7 && (React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { color: "red" },
                                "Word was: ",
                                s.word.toUpperCase())))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "Type a letter  |  Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 40, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "green", score: s.wins * 26 + s.guessed.length - s.wrong, lives: remaining, danger: remaining <= 2, phase: s.gameOver ? 'lost' : 'playing' }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "green", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "green" }, "HANGMAN"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "WORDS SOLVED"),
                            React.createElement(Text, { color: "yellow" }, getGlobalConfig().highScores?.hangman || 0),
                            bestScore > 0 && React.createElement(Text, { dimColor: true },
                                "Best: ",
                                bestScore)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "LIVES LEFT"),
                            React.createElement(Text, { color: remaining <= 2 ? 'red' : 'green' },
                                remaining,
                                " / 7 chances")))))),
        React.createElement(Box, { flexGrow: 1 })));
}
