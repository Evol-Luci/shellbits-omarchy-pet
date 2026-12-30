import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useHeldKeys } from '../../ink.js';
import { checkBytestackTetris } from '../achievements.js';
import { bookStackLevel, bookStackRun, giveLineXP } from '../stackRewards.js';
import { GachonBox } from '../components/GachonBox.js';
import { usePauseWhenHidden } from '../components/ArcadeViewport.js';
import { PetPanel } from '../components/PetPanel.js';
import { advance, hardDrop, hold, newStackRun, rotate, shift, softDrop, stackNearTop, stackPicture } from './stackBoard.js';
const TICK_MS = 16;
const LEFT_KEYS = ['left', 'a'];
const RIGHT_KEYS = ['right', 'd'];
const DOWN_KEYS = ['down', 's'];
export function ByteStack({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const gameState = useRef(null);
    if (!gameState.current)
        gameState.current = { ...newStackRun(), paused: false, newHighScore: false, recorded: false };
    const [, setRender] = useState(0);
    const triggerRender = () => setRender(n => n + 1);
    usePauseWhenHidden(() => {
        gameState.current.paused = true;
        triggerRender();
    });
    const tell = (msg) => { if (msg.trim())
        onMilestoneRef.current?.(msg.trim()); };
    /** Books the run once, whether the board filled up or the player left. */
    const recordRun = (s) => {
        if (s.recorded)
            return;
        s.recorded = true;
        if (s.lines === 0)
            return;
        const { news, isNewHighScore } = bookStackRun(s);
        if (isNewHighScore)
            s.newHighScore = true;
        tell(news);
    };
    const cleared = (s, lines) => {
        if (lines > 0) {
            tell(bookStackLevel(s.level));
            tell(giveLineXP(lines));
            if (lines >= 4)
                tell(checkBytestackTetris());
        }
        if (s.full)
            recordRun(s);
    };
    const heldKeysRef = useHeldKeys({
        onPress: (input, key) => {
            const s = gameState.current;
            if (s.full) {
                if (key.escape || key.return || input === ' ') {
                    onEndRef.current(s.lines > 0, s.newHighScore, {
                        result: 'bytestack',
                        score: s.score,
                        label: `lines:${s.lines},level:${s.level},reason:board_full`,
                    }, s.score);
                }
                return;
            }
            if (key.escape) {
                s.full = true;
                recordRun(s);
                onEndRef.current(s.lines > 0, s.newHighScore, {
                    result: 'bytestack',
                    score: s.score,
                    label: `lines:${s.lines},level:${s.level},reason:quit`,
                }, s.score);
                return;
            }
            if (key.keyId === 'p') {
                s.paused = !s.paused;
                if (s.paused) {
                    heldKeysRef.current.clearAll();
                    s.dasDir = 0;
                    s.dasMs = 0;
                }
                triggerRender();
                return;
            }
            if (s.paused)
                return;
            let changed = false;
            if (key.keyId === 'left' || key.keyId === 'a')
                changed = shift(s, -1);
            else if (key.keyId === 'right' || key.keyId === 'd')
                changed = shift(s, 1);
            else if (key.keyId === 'down' || key.keyId === 's')
                changed = softDrop(s);
            else if (key.keyId === 'up' || key.keyId === 'w' || key.keyId === 'x')
                changed = rotate(s);
            else if (key.keyId === 'z')
                changed = rotate(s, true);
            else if (key.keyId === 'c')
                changed = hold(s);
            else if (input === ' ') {
                cleared(s, hardDrop(s));
                changed = true;
            }
            if (changed)
                triggerRender();
        },
    });
    useEffect(() => {
        let lastNow = Date.now();
        const timer = setInterval(() => {
            const s = gameState.current;
            if (s.full)
                return;
            const now = Date.now();
            const dtMs = Math.min(50, Math.max(1, now - lastNow));
            lastNow = now;
            if (s.paused)
                return;
            const { changed, lines } = advance(s, dtMs, heldKeysRef.current.getAxis(LEFT_KEYS, RIGHT_KEYS), heldKeysRef.current.isAnyHeld(DOWN_KEYS));
            cleared(s, lines);
            if (changed)
                triggerRender();
        }, TICK_MS);
        return () => clearInterval(timer);
    }, []);
    const s = gameState.current;
    const displayGrid = stackPicture(s);
    const nearTop = stackNearTop(s);
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center", flexGrow: 1, justifyContent: "center" },
        React.createElement(GachonBox, { title: "BYTESTACK", width: 86, headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 2, paddingY: 1, justifyContent: "center", alignItems: "flex-start" },
                React.createElement(Box, { flexDirection: "column", width: 18, alignItems: "center" },
                    React.createElement(Box, { borderStyle: "round", borderColor: "cyan", paddingX: 1, flexDirection: "column", width: 16, alignItems: "center" },
                        React.createElement(Text, { bold: true, color: "cyan" }, "HOLD"),
                        React.createElement(Box, { height: 4, justifyContent: "center", alignItems: "center" }, s.holdPiece ? (React.createElement(Box, { flexDirection: "column" }, s.holdPiece.shape.map((row, y) => (React.createElement(Box, { key: `hold-row-${y}`, flexDirection: "row" }, row.map((cell, x) => (React.createElement(Text, { key: `hold-cell-${x}-${y}`, color: s.holdPiece.color }, cell ? '██' : '  ')))))))) : (React.createElement(Text, { dimColor: true }, "[EMPTY]")))),
                    React.createElement(Box, { marginTop: 1, flexDirection: "column", width: 16 },
                        React.createElement(Text, { dimColor: true }, "[\u2190\u2192] Move"),
                        React.createElement(Text, { dimColor: true }, "[\u2191/W] Spin"),
                        React.createElement(Text, { dimColor: true }, "[Z] Spin CCW"),
                        React.createElement(Text, { dimColor: true }, "[Space] Drop"),
                        React.createElement(Text, { dimColor: true }, "[C] Hold"),
                        React.createElement(Text, { dimColor: true }, "[P] Pause"),
                        React.createElement(Text, { dimColor: true }, "[Esc] Quit")),
                    React.createElement(PetPanel, { color: "cyan", width: 16, score: s.lines, danger: nearTop, phase: s.full ? 'lost' : s.paused ? 'paused' : 'playing' })),
                React.createElement(Box, { flexDirection: "column", marginX: 4, alignItems: "center" },
                    React.createElement(Box, { borderStyle: "single", flexDirection: "column", borderColor: s.paused ? 'yellow' : nearTop ? 'red' : 'white', paddingX: 0 }, displayGrid.map((row, y) => (React.createElement(Box, { key: `row-${y}`, flexDirection: "row" }, row.map((cell, x) => (React.createElement(Text, { key: `cell-${x}-${y}`, color: cell ? cell.color : 'gray', dimColor: Boolean(cell?.ghost) }, cell ? (cell.ghost ? '░░' : '██') : ' .'))))))),
                    React.createElement(Box, { marginTop: 1 }, s.paused
                        ? React.createElement(Text, { color: "yellow", bold: true }, "PAUSED \u2014 [P] Resume")
                        : React.createElement(Text, { dimColor: true }, "BYTESTACK"))),
                React.createElement(Box, { flexDirection: "column", width: 24 },
                    React.createElement(Box, { borderStyle: "round", borderColor: "magenta", paddingX: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "magenta" }, "STATUS"),
                        React.createElement(Box, { flexDirection: "column", marginTop: 1 },
                            React.createElement(Text, { color: "cyan" },
                                "SCORE: ",
                                s.score.toString().padStart(6, '0')),
                            React.createElement(Text, { color: "magenta" },
                                "LINES: ",
                                s.lines),
                            React.createElement(Text, { color: "yellow" },
                                "LEVEL: ",
                                s.level))),
                    React.createElement(Box, { borderStyle: "round", borderColor: "yellow", paddingX: 1, marginTop: 1, flexDirection: "column", alignItems: "center" },
                        React.createElement(Text, { bold: true, color: "yellow" }, "NEXT"),
                        React.createElement(Box, { height: 4, justifyContent: "center", alignItems: "center", marginTop: 1 },
                            React.createElement(Box, { flexDirection: "column" }, s.nextPiece.shape.map((row, y) => (React.createElement(Box, { key: `next-row-${y}`, flexDirection: "row" }, row.map((cell, x) => (React.createElement(Text, { key: `next-cell-${x}-${y}`, color: s.nextPiece.color }, cell ? '██' : '  '))))))))),
                    nearTop && (React.createElement(Box, { marginTop: 1, borderStyle: "single", borderColor: "red", paddingX: 1 },
                        React.createElement(Text, { color: "red", bold: true }, "WARNING: STACK CRITICAL!"))),
                    s.full && (React.createElement(Box, { marginTop: 1, flexDirection: "column", borderStyle: "double", borderColor: "red", paddingX: 1, alignItems: "center" },
                        React.createElement(Text, { color: "red", bold: true }, "SYSTEM CRASH"),
                        s.newHighScore && React.createElement(Text, { color: "yellow" }, "NEW RECORD!"),
                        React.createElement(Text, { dimColor: true }, "[Enter] to Exit"))))))));
}
