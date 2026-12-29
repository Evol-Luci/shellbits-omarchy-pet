import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore, updateHighScoreTime, formatSolveTime } from '../achievements.js';
import path from 'path';
import { writeFileAtomic } from '../../utils/atomicWrite.js';
import { readTextFile } from '../../utils/readTextFile.js';
import { getDataDir, getAppDir } from '../../utils/paths.js';
import { generateBitCipherWords } from '../../ai/ollama.js';
import { GachonBox } from '../components/GachonBox.js';
import { PetPanel } from '../components/PetPanel.js';
const WORDS_FILE = path.join(getAppDir(), 'bitcipher-words.json');
const LEGACY_WORDS_FILE = path.join(getAppDir(), 'wordle-words.json');
/** Words the model added. Kept with the save, because the app folder is replaced or checked by updates. */
const extraWordsFile = () => path.join(getDataDir(), 'bitcipher-extra-words.json');
const USED_FILE = path.join(getDataDir(), 'bitcipher-used.json');
const LEGACY_USED_FILE = path.join(getDataDir(), 'wordle-used.json');
const MAX_GUESSES = 6;
const TIMER_TICK_MS = 100;
const WORD_LEN = 5;
// Semantic 24-bit colors paired with distinct box geometry (double+inverse vs single vs dim)
// so exact matches and misplaced letters stay unmistakable even on monochrome/amber themes.
const COLOR_CORRECT = '#22c55e';
const COLOR_PRESENT = '#facc15';
const COLOR_ABSENT = '#64748b';
const COLOR_LOST = '#f87171';
const KEYBOARD_ROWS = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];
const SPECIAL_VALID_WORDS = new Set([
    'adieu', 'angst', 'bayou', 'burqa', 'cinqs', 'crwth',
    'faqir', 'miaou', 'niqab', 'ouija', 'qanat', 'qophs',
    'queue', 'schwa', 'tranq',
]);
function loadShippedWords() {
    for (const file of [WORDS_FILE, LEGACY_WORDS_FILE]) {
        try {
            const parsed = JSON.parse(readTextFile(file));
            if (Array.isArray(parsed) && parsed.length > 0)
                return parsed;
        }
        catch { /* try next */ }
    }
    return [];
}
function loadExtraWords() {
    try {
        const parsed = JSON.parse(readTextFile(extraWordsFile()));
        return Array.isArray(parsed) ? parsed.filter(w => typeof w === 'string' && /^[a-z]{5}$/.test(w)) : [];
    }
    catch {
        return [];
    }
}
export function loadWords() {
    const shipped = loadShippedWords();
    const known = new Set(shipped.map(e => e.word));
    const extras = [...new Set(loadExtraWords())].filter(word => !known.has(word));
    return [...shipped, ...extras.map(word => ({ word, used: false }))];
}
function loadUsed() {
    for (const file of [USED_FILE, LEGACY_USED_FILE]) {
        try {
            const parsed = JSON.parse(readTextFile(file));
            if (Array.isArray(parsed))
                return parsed;
        }
        catch { /* try next */ }
    }
    return [];
}
function saveUsed(used) {
    try {
        writeFileAtomic(USED_FILE, JSON.stringify(used, null, 2));
    }
    catch { /* ignore */ }
}
export function saveExtraWords(words) {
    const all = [...new Set([...loadExtraWords(), ...words])];
    try {
        writeFileAtomic(extraWordsFile(), JSON.stringify(all, null, 2));
    }
    catch { /* ignore */ }
}
function pickWord(entries, used) {
    const available = entries.filter(e => !used.includes(e.word) && e.word.length === WORD_LEN);
    if (available.length === 0)
        return null;
    return available[Math.floor(Math.random() * available.length)].word;
}
export function evaluateGuess(guess, answer) {
    const result = Array(WORD_LEN).fill('absent');
    const answerArr = answer.split('');
    const remaining = [...answerArr];
    // First pass: exact positions
    for (let i = 0; i < WORD_LEN; i++) {
        if (guess[i] === answer[i]) {
            result[i] = 'correct';
            remaining[i] = null;
        }
    }
    // Second pass: present in another position
    for (let i = 0; i < WORD_LEN; i++) {
        if (result[i] === 'correct')
            continue;
        const idx = remaining.indexOf(guess[i]);
        if (idx !== -1) {
            result[i] = 'present';
            remaining[idx] = null;
        }
    }
    return result;
}
export function isValidCipherGuess(word, knownWords) {
    const w = word.toLowerCase();
    if (!/^[a-z]{5}$/.test(w))
        return false;
    if (knownWords?.has(w) || SPECIAL_VALID_WORDS.has(w))
        return true;
    if (!/[aeiouy]/.test(w))
        return false;
    if (/(.)\1\1/.test(w))
        return false;
    if (/[^aeiouy]{4}/.test(w))
        return false;
    if (/[aeiou]{4}/.test(w))
        return false;
    if (/q(?!u)/.test(w))
        return false;
    return true;
}
const STATE_RANK = {
    empty: 0,
    absent: 1,
    present: 2,
    correct: 3,
};
export function computeLetterStates(guesses) {
    const map = {};
    for (const g of guesses) {
        for (let i = 0; i < g.letters.length; i++) {
            const ch = g.letters[i].toUpperCase();
            const next = g.states[i];
            const prev = map[ch] ?? 'empty';
            if (STATE_RANK[next] > STATE_RANK[prev]) {
                map[ch] = next;
            }
        }
    }
    return map;
}
export function startSolveTimer(t, now) {
    return t.startedAt === null ? { startedAt: now, stoppedAt: null } : t;
}
export function stopSolveTimer(t, now) {
    return t.startedAt !== null && t.stoppedAt === null ? { ...t, stoppedAt: now } : t;
}
export function solveTimerElapsed(t, now) {
    if (t.startedAt === null)
        return 0;
    return Math.max(0, (t.stoppedAt ?? now) - t.startedAt);
}
export function BitCipherGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const resetTimerRef = useRef(null);
    const clockRef = useRef(null);
    const gameState = useRef({
        entries: loadWords(),
        used: loadUsed(),
        answer: '',
        guesses: [],
        current: '',
        phase: 'playing',
        wordsWon: getGlobalConfig().highScores?.bitcipher || 0,
        sessionWins: 0,
        gameOver: false,
        newHighScore: false,
        msg: '',
        refreshing: false,
        timer: { startedAt: null, stoppedAt: null },
        bestTimeMs: getGlobalConfig().highScoreTimes?.bitcipher ?? null,
        newBestTime: false,
    });
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    // Live clock: re-render while a cipher is being timed.
    const startClock = () => {
        if (clockRef.current)
            return;
        clockRef.current = setInterval(() => tick(), TIMER_TICK_MS);
    };
    const stopClock = () => {
        if (clockRef.current) {
            clearInterval(clockRef.current);
            clockRef.current = null;
        }
    };
    const stopTimer = () => {
        const s = gameState.current;
        s.timer = stopSolveTimer(s.timer, Date.now());
        stopClock();
    };
    // Pick initial word
    useEffect(() => {
        const s = gameState.current;
        const w = pickWord(s.entries, s.used);
        if (w) {
            s.answer = w;
        }
        else {
            s.msg = 'Word pool exhausted! Press U to reset.';
        }
        // Auto-refresh if ≥ 50% used
        const totalWords = s.entries.filter(e => e.word.length === WORD_LEN).length;
        const usedCount = s.used.length;
        if (totalWords > 0 && usedCount >= totalWords / 2 && !s.refreshing) {
            s.refreshing = true;
            const usedSet = new Set(s.used);
            const allKnown = s.entries.map(e => e.word);
            generateBitCipherWords([...usedSet, ...allKnown], 20).then(newWords => {
                if (newWords.length > 0) {
                    const existing = new Set(s.entries.map(e => e.word));
                    const extras = [...new Set(newWords)]
                        .filter(word => !existing.has(word))
                        .map(word => ({ word, used: false }));
                    if (extras.length > 0) {
                        s.entries = [...s.entries, ...extras];
                        saveExtraWords(extras.map(e => e.word));
                    }
                }
                s.refreshing = false;
                tick();
            }).catch(() => { s.refreshing = false; });
        }
        tick();
        return () => {
            if (resetTimerRef.current)
                clearTimeout(resetTimerRef.current);
            stopClock();
        };
    }, []);
    const nextWord = () => {
        const s = gameState.current;
        const w = pickWord(s.entries, s.used);
        if (!w) {
            s.msg = 'Word pool exhausted! Press U to reset.';
            s.phase = 'lost';
        }
        else {
            s.answer = w;
            s.guesses = [];
            s.current = '';
            s.phase = 'playing';
            s.msg = '';
            s.timer = { startedAt: null, stoppedAt: null };
            s.newBestTime = false;
        }
        tick();
    };
    useInput((input, key) => {
        const s = gameState.current;
        if (s.gameOver) {
            if (key.escape)
                onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins);
            return;
        }
        if (key.escape) {
            stopTimer();
            s.gameOver = true;
            if (s.sessionWins > 0) {
                const hs = updateHighScore('bitcipher', s.wordsWon);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
            }
            onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins);
            return;
        }
        // Reset used pool after round (or if pool is exhausted)
        if (!key.isRepeat && !key.ctrl && !key.meta && input.toUpperCase() === 'U' && (s.phase === 'won' || s.phase === 'lost' || !s.answer)) {
            s.used = [];
            saveUsed([]);
            s.msg = 'Cipher pool reset!';
            if (resetTimerRef.current)
                clearTimeout(resetTimerRef.current);
            resetTimerRef.current = setTimeout(() => nextWord(), 600);
            tick();
            return;
        }
        if (s.phase === 'won' || s.phase === 'lost') {
            if ((key.return || input === ' ') && !key.isRepeat) {
                nextWord();
            }
            return;
        }
        if (!s.answer)
            return;
        if (key.backspace || key.delete) {
            s.current = s.current.slice(0, -1);
            s.msg = '';
            tick();
            return;
        }
        if (key.return && !key.isRepeat) {
            if (s.current.length < WORD_LEN) {
                s.msg = 'Word must be 5 letters!';
                tick();
                return;
            }
            const guess = s.current.toLowerCase();
            if (s.guesses.some(g => g.letters.join('') === guess)) {
                s.msg = 'Already guessed!';
                tick();
                return;
            }
            const knownSet = new Set(s.entries.map(e => e.word.toLowerCase()));
            knownSet.add(s.answer.toLowerCase());
            if (!isValidCipherGuess(guess, knownSet)) {
                s.msg = 'Not a valid 5-letter word!';
                tick();
                return;
            }
            s.msg = '';
            const states = evaluateGuess(guess, s.answer);
            s.guesses.push({ letters: guess.split(''), states });
            // Mark word as used
            if (!s.used.includes(s.answer)) {
                s.used.push(s.answer);
                saveUsed(s.used);
            }
            if (states.every(st => st === 'correct')) {
                stopTimer();
                const solveMs = solveTimerElapsed(s.timer, Date.now());
                const bt = updateHighScoreTime('bitcipher', solveMs);
                if (bt.isNewBestTime) {
                    s.bestTimeMs = Math.round(solveMs);
                    s.newBestTime = true;
                }
                s.wordsWon++;
                s.sessionWins++;
                const hs = updateHighScore('bitcipher', s.wordsWon);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
                s.phase = 'won';
                s.msg = `Cracked ${s.answer.toUpperCase()} in ${s.guesses.length}/${MAX_GUESSES} (${formatSolveTime(solveMs)})!`;
            }
            else if (s.guesses.length >= MAX_GUESSES) {
                stopTimer();
                s.phase = 'lost';
                s.msg = `Answer: ${s.answer.toUpperCase()}`;
            }
            s.current = '';
            tick();
            return;
        }
        if (!key.ctrl && !key.meta && !key.isRepeat && /^[a-zA-Z]$/.test(input) && s.current.length < WORD_LEN) {
            if (s.timer.startedAt === null) {
                s.timer = startSolveTimer(s.timer, Date.now());
                startClock();
            }
            s.current = (s.current + input).toLowerCase();
            s.msg = '';
            tick();
        }
    });
    const s = gameState.current;
    const letterStates = computeLetterStates(s.guesses);
    const elapsedMs = solveTimerElapsed(s.timer, Date.now());
    const timerRunning = s.timer.startedAt !== null && s.timer.stoppedAt === null;
    const timerColor = s.phase === 'won' ? COLOR_CORRECT : s.phase === 'lost' ? COLOR_LOST : timerRunning ? 'cyan' : 'gray';
    const rows = [];
    for (let g = 0; g < MAX_GUESSES; g++) {
        const guess = s.guesses[g];
        const isCurrent = g === s.guesses.length && s.phase === 'playing';
        const cells = [];
        for (let l = 0; l < WORD_LEN; l++) {
            let ch = ' ';
            let state = 'empty';
            if (guess) {
                ch = guess.letters[l].toUpperCase();
                state = guess.states[l];
            }
            else if (isCurrent) {
                ch = (s.current[l] ?? ' ').toUpperCase();
            }
            if (state === 'correct') {
                cells.push(React.createElement(Box, { key: l, borderStyle: "double", borderColor: COLOR_CORRECT, paddingX: 0, marginX: 0 },
                    React.createElement(Text, { bold: true, inverse: true, color: COLOR_CORRECT }, ` ${ch} `)));
            }
            else if (state === 'present') {
                cells.push(React.createElement(Box, { key: l, borderStyle: "single", borderColor: COLOR_PRESENT, paddingX: 1, marginX: 0 },
                    React.createElement(Text, { bold: true, color: COLOR_PRESENT }, ch)));
            }
            else if (state === 'absent') {
                cells.push(React.createElement(Box, { key: l, borderStyle: "single", borderColor: COLOR_ABSENT, paddingX: 1, marginX: 0 },
                    React.createElement(Text, { dimColor: true, color: COLOR_ABSENT }, ch)));
            }
            else {
                const isCursor = isCurrent && l === s.current.length;
                const isTyped = isCurrent && l < s.current.length;
                const borderColor = isCursor ? 'cyan' : isTyped ? 'white' : 'gray';
                cells.push(React.createElement(Box, { key: l, borderStyle: "single", borderColor: borderColor, paddingX: 1, marginX: 0 },
                    React.createElement(Text, { bold: isTyped, color: isTyped ? 'white' : 'gray', dimColor: !isTyped && !isCursor }, isCursor ? '_' : ch)));
            }
        }
        rows.push(React.createElement(Box, { key: g, flexDirection: "row", marginY: 0 }, cells));
    }
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "BITCIPHER", width: 86, borderColor: "cyan", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 0 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 36, flexShrink: 0 },
                    React.createElement(Box, { flexDirection: "column", alignItems: "center", borderStyle: "round", borderColor: s.phase === 'won' ? COLOR_CORRECT : s.phase === 'lost' ? COLOR_LOST : 'cyan', paddingX: 1, width: 34 },
                        React.createElement(Text, { bold: true, color: "cyan" }, "BITCIPHER"),
                        React.createElement(Box, { flexDirection: "column" }, rows),
                        s.msg !== '' && (React.createElement(Box, null,
                            React.createElement(Text, { bold: true, color: s.phase === 'won' ? COLOR_CORRECT : s.phase === 'lost' ? COLOR_LOST : COLOR_PRESENT }, s.msg))),
                        (s.phase === 'won' || s.phase === 'lost') && (React.createElement(Box, null,
                            React.createElement(Text, { dimColor: true }, "Enter: Next  |  U: Reset"))),
                        s.refreshing && React.createElement(Box, null,
                            React.createElement(Text, { color: "cyan" }, "Refreshing cipher bank..."))),
                    React.createElement(Box, null,
                        React.createElement(Text, { dimColor: true }, "Type 5 letters + Enter | Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 2, width: 44, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "cyan", score: s.sessionWins, lives: MAX_GUESSES - s.guesses.length, danger: s.guesses.length >= MAX_GUESSES - 2, phase: s.phase === 'gameover' ? 'lost' : s.phase }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "cyan", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "cyan" }, "CIPHER TERMINAL"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "row", justifyContent: "space-between" },
                            React.createElement(Box, { flexDirection: "column" },
                                React.createElement(Text, { bold: true, dimColor: true }, "CIPHERS CRACKED"),
                                React.createElement(Text, { bold: true, color: COLOR_PRESENT }, s.wordsWon)),
                            React.createElement(Box, { flexDirection: "column", alignItems: "center" },
                                React.createElement(Text, { bold: true, dimColor: true }, "BEST TIME"),
                                React.createElement(Text, { bold: true, color: s.newBestTime ? COLOR_CORRECT : COLOR_PRESENT }, s.bestTimeMs !== null ? formatSolveTime(s.bestTimeMs) : '--:--.-')),
                            React.createElement(Box, { flexDirection: "column", alignItems: "flex-end" },
                                React.createElement(Text, { bold: true, dimColor: true }, "THIS SESSION"),
                                React.createElement(Text, { bold: true, color: "cyan" }, s.sessionWins))),
                        React.createElement(Box, { flexDirection: "row", justifyContent: "space-between" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SOLVE TIMER"),
                            React.createElement(Text, { bold: true, color: timerColor },
                                formatSolveTime(elapsedMs),
                                s.newBestTime ? '  NEW BEST!' : '')),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "HOW TO PLAY"),
                            React.createElement(Text, null,
                                React.createElement(Text, { bold: true, inverse: true, color: COLOR_CORRECT }, " A "),
                                React.createElement(Text, { dimColor: true }, " Exact spot (double box)")),
                            React.createElement(Text, null,
                                React.createElement(Text, { bold: true, color: COLOR_PRESENT }, "[A]"),
                                React.createElement(Text, { dimColor: true }, " Wrong spot (single box)")),
                            React.createElement(Text, null,
                                React.createElement(Text, { dimColor: true, color: COLOR_ABSENT }, " a "),
                                React.createElement(Text, { dimColor: true }, " Not in cipher"))),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "KEY MATRIX"),
                            KEYBOARD_ROWS.map((row, rIdx) => (React.createElement(Box, { key: rIdx, justifyContent: "center" }, row.map(k => {
                                const st = letterStates[k] ?? 'empty';
                                if (st === 'correct') {
                                    return React.createElement(Text, { key: k, bold: true, inverse: true, color: COLOR_CORRECT }, ` ${k} `);
                                }
                                if (st === 'present') {
                                    return React.createElement(Text, { key: k, bold: true, color: COLOR_PRESENT }, `[${k}]`);
                                }
                                if (st === 'absent') {
                                    return React.createElement(Text, { key: k, dimColor: true, color: COLOR_ABSENT }, ` ${k.toLowerCase()} `);
                                }
                                return React.createElement(Text, { key: k, color: "white" }, ` ${k} `);
                            }))))))))),
        React.createElement(Box, { flexGrow: 1 })));
}
