import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { PetPanel } from '../components/PetPanel.js';
const WORDS = [
    'apple', 'snack', 'happy', 'sleep', 'dream', 'cloud', 'heart', 'smile', 'treat', 'fuzzy',
    'ghost', 'ocean', 'magic', 'flame', 'frost', 'bloom', 'bliss', 'charm', 'cheer', 'crown',
    'dance', 'eagle', 'ember', 'feast', 'fluff', 'gleam', 'glide', 'goose', 'hatch', 'honey',
    'hover', 'jolly', 'jumpy', 'leafy', 'light', 'loyal', 'lucky', 'maple', 'merry', 'misty',
    'mossy', 'muddy', 'nifty', 'nutty', 'otter', 'pansy', 'patch', 'peach', 'perch', 'plump',
    'plush', 'poppy', 'prowl', 'pudgy', 'puppy', 'purrs', 'quail', 'quiet', 'rainy', 'rapid',
    'raven', 'regal', 'robin', 'rocky', 'round', 'royal', 'rusty', 'sandy', 'shiny', 'silky',
    'sleek', 'slime', 'sloth', 'slugs', 'snowy', 'soapy', 'solar', 'spiky', 'squid', 'stern',
    'sweet', 'swift', 'swirl', 'talon', 'tawny', 'tender', 'tiger', 'timid', 'tired', 'toast',
    'total', 'tough', 'trout', 'tuffy', 'tumble', 'tummy', 'twirl', 'ultra', 'vapid', 'vivid',
];
const GALLOWS = [
    // 0 wrong — empty frame
    ['       ', '       ', '       ', '       ', '       ', '       '],
    // 1 wrong — base
    ['       ', '       ', '       ', '       ', '       ', '======='],
    // 2 wrong — pole
    ['  |    ', '  |    ', '  |    ', '  |    ', '  |    ', '======='],
    // 3 wrong — beam
    ['  |----', '  |    ', '  |    ', '  |    ', '  |    ', '======='],
    // 4 wrong — head
    ['  |----', '  | O  ', '  |    ', '  |    ', '  |    ', '======='],
    // 5 wrong — body
    ['  |----', '  | O  ', '  | |  ', '  |    ', '  |    ', '======='],
    // 6 wrong — arms
    ['  |----', '  | O  ', '  |/|\\', '  |    ', '  |    ', '======='],
    // 7 wrong — legs (dead)
    ['  |----', '  | O  ', '  |/|\\', '  |/ \\', '  |    ', '======='],
];
export function HangmanGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const pickWord = (exclude) => {
        let candidate = WORDS[Math.floor(Math.random() * WORDS.length)];
        if (exclude && WORDS.length > 1) {
            let guard = 0;
            while (candidate === exclude && guard < 10) {
                candidate = WORDS[Math.floor(Math.random() * WORDS.length)];
                guard++;
            }
        }
        return candidate;
    };
    const gameState = useRef({
        word: pickWord(),
        guessed: new Set(),
        wrong: 0,
        wordsWon: getGlobalConfig().highScores?.hangman || 0,
        sessionWins: 0,
        gameOver: false,
        won: false,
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
                onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins);
            }
            return;
        }
        if (key.escape) {
            s.gameOver = true;
            if (endTimerRef.current)
                clearTimeout(endTimerRef.current);
            if (s.sessionWins > 0) {
                const hs = updateHighScore('hangman', s.wordsWon);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
            }
            onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins);
            return;
        }
        if (key.ctrl || key.meta)
            return;
        const ch = input.toLowerCase();
        if (!/^[a-z]$/.test(ch))
            return;
        if (s.guessed.has(ch)) {
            s.msg = `Already tried "${ch}"!`;
            tick();
            return;
        }
        s.guessed.add(ch);
        s.msg = '';
        if (!s.word.includes(ch)) {
            s.wrong++;
            if (s.wrong >= 7) {
                s.gameOver = true;
                if (s.sessionWins > 0) {
                    const hs = updateHighScore('hangman', s.wordsWon);
                    if (hs.isNewHighScore)
                        s.newHighScore = true;
                    if (hs.milestoneMsg)
                        onMilestoneRef.current?.(hs.milestoneMsg);
                }
                endTimerRef.current = setTimeout(() => onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins), 1500);
            }
        }
        else {
            // Check if word complete
            const complete = s.word.split('').every(c => s.guessed.has(c));
            if (complete) {
                s.wordsWon++;
                s.sessionWins++;
                const hs = updateHighScore('hangman', s.wordsWon);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
                s.msg = `✓ "${s.word.toUpperCase()}" solved! Next word...`;
                // Reset for next word
                s.word = pickWord(s.word);
                s.guessed = new Set();
                s.wrong = 0;
            }
        }
        tick();
    }, { ignoreRepeats: true });
    const s = gameState.current;
    const bestScore = getGlobalConfig().highScores?.hangman || 0;
    const gallowRow = GALLOWS[s.wrong] ?? GALLOWS[7];
    const wordDisplay = s.word.split('').map(c => (s.guessed.has(c) || s.gameOver ? c : '_')).join(' ');
    const guessedStr = Array.from(s.guessed).sort().join(' ') || ' ';
    const remaining = 7 - s.wrong;
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "HANGMAN", width: 86, borderColor: "green", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 36 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.gameOver && !s.won ? 'red' : 'green', paddingX: 2, width: 36, flexShrink: 0 },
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
                    React.createElement(PetPanel, { color: "green", score: s.sessionWins * 26 + s.guessed.size - s.wrong, lives: remaining, danger: remaining <= 2, phase: s.gameOver ? 'lost' : 'playing' }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "green", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "green" }, "HANGMAN"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "WORDS SOLVED"),
                            React.createElement(Text, { color: "yellow" }, s.wordsWon),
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
