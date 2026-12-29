import React, { useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { updateHighScore } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { PetPanel } from '../components/PetPanel.js';
const SYMBOLS = ['●', '◆', '▲', '★', '✿', '♥'];
const COLORS_FOR = ['red', 'yellow', 'cyan', 'magenta', 'green', 'white'];
const CODE_LEN = 4;
const MAX_ATTEMPTS = 8;
/** Columns between the left edge of a guess and its hint counts. */
const HINT_GAP = ' '.repeat(13);
function randomCode() {
    return Array.from({ length: CODE_LEN }, () => Math.floor(Math.random() * SYMBOLS.length));
}
/** How many symbols sit in the right slot, and how many others are in the code but in another slot. */
export function scorePegs(guess, code) {
    let blacks = 0;
    const remainG = [...guess];
    const remainC = [...code];
    for (let i = 0; i < CODE_LEN; i++) {
        if (guess[i] === code[i]) {
            blacks++;
            remainG[i] = -1;
            remainC[i] = -1;
        }
    }
    let whites = 0;
    for (let i = 0; i < CODE_LEN; i++) {
        if (remainG[i] === -1)
            continue;
        const j = remainC.indexOf(remainG[i]);
        if (j !== -1) {
            whites++;
            remainC[j] = -1;
        }
    }
    return { blacks, whites };
}
export function SigilCrackerGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const gameState = useRef({
        code: randomCode(),
        rows: [],
        current: [0, 0, 0, 0],
        cursorSlot: 0,
        phase: 'playing',
        gamesWon: getGlobalConfig().highScores?.mastermind || 0,
        sessionWins: 0,
        gameOver: false,
        newHighScore: false,
    });
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    const newGame = () => {
        const s = gameState.current;
        s.code = randomCode();
        s.rows = [];
        s.current = [0, 0, 0, 0];
        s.cursorSlot = 0;
        s.phase = 'playing';
        tick();
    };
    useInput((input, key) => {
        const s = gameState.current;
        if (s.gameOver) {
            if (key.escape || key.return || input === ' ')
                onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins);
            return;
        }
        if (key.escape) {
            s.gameOver = true;
            if (s.sessionWins > 0) {
                const hs = updateHighScore('mastermind', s.gamesWon);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
            }
            onEndRef.current(s.sessionWins > 0, s.newHighScore, undefined, s.sessionWins);
            return;
        }
        if (s.phase !== 'playing') {
            if ((key.return || input === ' ') && !key.isRepeat)
                newGame();
            return;
        }
        const lower = input.toLowerCase();
        // Direct 1-6 symbol selection with auto-advance to next slot
        if (!key.ctrl && !key.meta && !key.isRepeat && input >= '1' && input <= '6') {
            const symIdx = Number(input) - 1;
            s.current[s.cursorSlot] = symIdx;
            s.cursorSlot = (s.cursorSlot + 1) % CODE_LEN;
            tick();
            return;
        }
        if (key.leftArrow || lower === 'a' || key.backspace) {
            s.cursorSlot = (s.cursorSlot - 1 + CODE_LEN) % CODE_LEN;
            tick();
            return;
        }
        if (key.rightArrow || lower === 'd') {
            s.cursorSlot = (s.cursorSlot + 1) % CODE_LEN;
            tick();
            return;
        }
        if (key.upArrow || lower === 'w' || input === ' ') {
            s.current[s.cursorSlot] = (s.current[s.cursorSlot] + 1) % SYMBOLS.length;
            tick();
            return;
        }
        if (key.downArrow || lower === 's') {
            s.current[s.cursorSlot] = (s.current[s.cursorSlot] - 1 + SYMBOLS.length) % SYMBOLS.length;
            tick();
            return;
        }
        if (key.return && !key.isRepeat) {
            const { blacks, whites } = scorePegs(s.current, s.code);
            s.rows.push({ guess: [...s.current], blacks, whites });
            if (blacks === CODE_LEN) {
                s.phase = 'won';
                s.gamesWon++;
                s.sessionWins++;
                const hs = updateHighScore('mastermind', s.gamesWon);
                if (hs.isNewHighScore)
                    s.newHighScore = true;
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
            }
            else if (s.rows.length >= MAX_ATTEMPTS) {
                s.phase = 'lost';
            }
            tick();
        }
    });
    const s = gameState.current;
    const bestScore = getGlobalConfig().highScores?.mastermind || 0;
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "SIGIL_CRACKER", width: 86, borderColor: "magenta", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 36 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.phase === 'won' ? 'green' : s.phase === 'lost' ? 'red' : 'magenta', paddingX: 2, width: 36, flexShrink: 0 },
                        React.createElement(Text, { bold: true, color: "magenta" }, "\uD83C\uDFAF SIGIL CRACKER"),
                        s.rows.length > 0 && (React.createElement(Box, { flexDirection: "column", marginTop: 1 },
                            React.createElement(Text, { dimColor: true },
                                HINT_GAP,
                                "RIGHT  WRONG"),
                            React.createElement(Text, { dimColor: true },
                                'GUESS'.padEnd(HINT_GAP.length),
                                "SLOT   SLOT"))),
                        s.rows.map((row, i) => (React.createElement(Box, { key: i, flexDirection: "row", marginTop: i === 0 ? 0 : 1 },
                            row.guess.map((sym, j) => (React.createElement(Text, { key: j, color: COLORS_FOR[sym], bold: true },
                                SYMBOLS[sym],
                                " "))),
                            React.createElement(Text, null, ' '.repeat(HINT_GAP.length - CODE_LEN * 2 + 2)),
                            React.createElement(Text, { color: row.blacks > 0 ? 'green' : 'gray', bold: row.blacks > 0 }, row.blacks),
                            React.createElement(Text, null, '      '),
                            React.createElement(Text, { color: row.whites > 0 ? 'white' : 'gray', bold: row.whites > 0 }, row.whites)))),
                        s.phase === 'playing' && s.rows.length < MAX_ATTEMPTS && (React.createElement(Box, { flexDirection: "row", marginTop: 1 },
                            s.current.map((sym, j) => (React.createElement(Box, { key: j, borderStyle: j === s.cursorSlot ? 'round' : 'single', borderColor: j === s.cursorSlot ? 'white' : 'gray', paddingX: 0 },
                                React.createElement(Text, { color: COLORS_FOR[sym], bold: true }, SYMBOLS[sym])))),
                            React.createElement(Text, { dimColor: true },
                                "  Attempt ",
                                s.rows.length + 1,
                                "/",
                                MAX_ATTEMPTS))),
                        s.phase === 'won' && (React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { color: "green" },
                                "\uD83C\uDF89 Cracked it in ",
                                s.rows.length,
                                "!"))),
                        s.phase === 'lost' && (React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { color: "red" }, "Out of attempts! Code was:"),
                            React.createElement(Box, { flexDirection: "row" }, s.code.map((sym, i) => React.createElement(Text, { key: i, color: COLORS_FOR[sym], bold: true },
                                SYMBOLS[sym],
                                " "))))),
                        (s.phase === 'won' || s.phase === 'lost') && (React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { dimColor: true }, "Enter/Space = New game")))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "1-6 Pick | \u2190\u2192/\u2191\u2193 Edit | Enter Go"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 40, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "magenta", score: s.gamesWon, danger: s.rows.length >= MAX_ATTEMPTS - 2, phase: s.phase }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "magenta", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "magenta" }, "SIGIL CRACKER"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "GAMES WON"),
                            React.createElement(Text, { color: "yellow" }, s.gamesWon),
                            bestScore > 0 && React.createElement(Text, { dimColor: true },
                                "Best: ",
                                bestScore)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "HOW TO PLAY"),
                            React.createElement(Text, { dimColor: true }, "Crack the 4-symbol code in 8 attempts."),
                            React.createElement(Text, { dimColor: true }, "Symbols can repeat."),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "green" }, "RIGHT SLOT"),
                                React.createElement(Text, { dimColor: true }, ": how many symbols are exactly where they belong.")),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "white" }, "WRONG SLOT"),
                                React.createElement(Text, { dimColor: true }, ": how many more belong in another slot.")),
                            React.createElement(Text, { dimColor: true }, "You see how many, never which ones.")),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SYMBOLS"),
                            React.createElement(Box, { flexDirection: "row" }, SYMBOLS.map((sym, i) => (React.createElement(Text, { key: i, color: COLORS_FOR[i] }, `${i + 1}:${sym} `))))))))),
        React.createElement(Box, { flexGrow: 1 })));
}
