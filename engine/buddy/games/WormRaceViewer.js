import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getRacePlayback } from '../../utils/race-data.js';
import { formatLine } from '../utils/formatting.js';
import { commentOnAction } from '../../ai/ollama.js';
import { AutoScrollCommentary } from '../components/AutoScrollCommentary.js';
const TRACK_WIDTH = 48;
const FINISH = 100;
const FRAME_MS = 80;
const FAST_SKIP = 4; // frames to advance per tick in fast-forward mode
const PLACE_MEDALS = ['1ST', '2ND', '3RD'];
const PLACE_COLORS = ['yellow', 'white', 'gray'];
function buildTrack(pos) {
    const clamped = Math.min(FINISH, pos);
    const idx = Math.min(TRACK_WIDTH - 1, Math.floor((clamped / FINISH) * TRACK_WIDTH));
    const before = Array.from({ length: idx }, () => Math.random() < 0.1 ? '≈' : '·').join('');
    return before + '●' + '·'.repeat(TRACK_WIDTH - idx - 1);
}
export function WormRaceViewer({ raceId, worms, betResults, onBack }) {
    const playback = getRacePlayback(raceId);
    const frameRef = useRef(0);
    const fastRef = useRef(false);
    const pausedRef = useRef(false);
    const doneRef = useRef(false);
    const startFiredRef = useRef(false);
    const stretchFiredRef = useRef(false);
    const lastLeaderRef = useRef(null);
    const overtakeFiredRef = useRef(0); // cooldown counter for overtakes
    const [renderTick, setRenderTick] = useState(0);
    const [commentary, setCommentary] = useState('');
    // Fire start commentary once on mount
    useEffect(() => {
        if (!playback || startFiredRef.current)
            return;
        startFiredRef.current = true;
        commentOnAction('race_viewer_start').then(reply => {
            if (reply)
                setCommentary(reply);
        });
    }, []);
    useEffect(() => {
        if (!playback)
            return;
        const timer = setInterval(() => {
            if (doneRef.current || pausedRef.current)
                return;
            const skip = fastRef.current ? FAST_SKIP : 1;
            frameRef.current = Math.min(playback.frames.length - 1, frameRef.current + skip);
            if (frameRef.current >= playback.frames.length - 1)
                doneRef.current = true;
            // Frame analysis
            const frameProgress = frameRef.current / Math.max(1, playback.frames.length - 1);
            const frame = playback.frames[frameRef.current];
            if (frame) {
                const leadIdx = frame.reduce((best, pos, i) => (pos > (frame[best] ?? 0) ? i : best), 0);
                const leadId = playback.wormIds[leadIdx] ?? null;
                // Overtake commentary (after 20% and before 90%, cooldown of 30 frames)
                if (frameProgress > 0.20 && frameProgress < 0.90) {
                    if (overtakeFiredRef.current > 0) {
                        overtakeFiredRef.current--;
                    }
                    else if (lastLeaderRef.current !== null && lastLeaderRef.current !== leadId) {
                        overtakeFiredRef.current = 30; // 30 frame cooldown
                        const leadWorm = worms.find(w => w.id === leadId);
                        const label = leadWorm ? `${leadWorm.rider} ${leadWorm.name}` : 'a mystery worm';
                        commentOnAction('race_viewer_overtake', undefined, { label }).then(reply => {
                            if (reply)
                                setCommentary(reply);
                        });
                    }
                }
                lastLeaderRef.current = leadId;
                // Final stretch commentary at 80%
                if (frameProgress >= 0.80 && !stretchFiredRef.current) {
                    stretchFiredRef.current = true;
                    const leadWorm = worms.find(w => w.id === leadId);
                    let label = leadWorm ? `${leadWorm.rider} ${leadWorm.name}` : 'a mystery worm';
                    const betWormId = betResults.find(b => b.raceId === raceId)?.wormId;
                    if (betWormId) {
                        const betIdx = playback.wormIds.indexOf(betWormId);
                        if (betIdx !== -1 && betIdx !== leadIdx) {
                            const diff = (frame[leadIdx] ?? 0) - (frame[betIdx] ?? 0);
                            if (diff < 15) {
                                label += " Your pick is right behind!";
                            }
                            else {
                                label += " Your pick is falling behind!";
                            }
                        }
                    }
                    commentOnAction('race_viewer_stretch', undefined, { label }).then(reply => {
                        if (reply)
                            setCommentary(reply);
                    });
                }
            }
            setRenderTick(t => t + 1);
        }, FRAME_MS);
        return () => clearInterval(timer);
    }, [playback]);
    useInput((input, key) => {
        if (key.escape) {
            onBack();
            return;
        }
        if ((input === 'f' || input === 'F') && !key.isRepeat) {
            fastRef.current = !fastRef.current;
            setRenderTick(t => t + 1);
            return;
        }
        if (input === ' ' && !key.isRepeat && !doneRef.current) {
            pausedRef.current = !pausedRef.current;
            setRenderTick(t => t + 1);
            return;
        }
        if ((input === 'r' || input === 'R') && !key.isRepeat && playback) {
            frameRef.current = 0;
            doneRef.current = false;
            pausedRef.current = false;
            setRenderTick(t => t + 1);
            return;
        }
        if (playback && !doneRef.current) {
            const lower = input.toLowerCase();
            if (key.leftArrow || lower === 'a') {
                frameRef.current = Math.max(0, frameRef.current - 10);
                setRenderTick(t => t + 1);
            }
            else if (key.rightArrow || lower === 'd') {
                frameRef.current = Math.min(playback.frames.length - 1, frameRef.current + 10);
                if (frameRef.current >= playback.frames.length - 1)
                    doneRef.current = true;
                setRenderTick(t => t + 1);
            }
        }
    });
    // — No playback data (race resolved before this feature) —
    if (!playback) {
        return (React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "gray", paddingX: 2, paddingY: 1, width: 84 },
            React.createElement(Text, { bold: true, color: "gray" }, "NO REPLAY AVAILABLE"),
            React.createElement(Box, { marginTop: 1 },
                React.createElement(Text, { dimColor: true }, "This race was resolved before replay recording was enabled.")),
            React.createElement(Box, { marginTop: 1 },
                React.createElement(Text, { dimColor: true }, "Esc \u2014 Back"))));
    }
    const currentFrame = playback.frames[frameRef.current] ?? playback.frames[playback.frames.length - 1];
    const totalFrames = playback.frames.length;
    const isFinished = doneRef.current;
    const betResult = betResults.find(b => b.raceId === raceId);
    const progress = Math.round((frameRef.current / Math.max(1, totalFrames - 1)) * 100);
    // Map worm IDs to their worm objects, preserving playback order
    const raceWorms = playback.wormIds.map(id => worms.find(w => w.id === id)).filter(Boolean);
    // Finish screen
    if (isFinished) {
        const podium = playback.results.map((id, place) => {
            const worm = worms.find(w => w.id === id);
            const medal = PLACE_MEDALS[place] ?? `${place + 1}TH`;
            const medalColor = PLACE_COLORS[place] ?? 'gray';
            const isBetWorm = betResult?.wormId === id;
            const isWinner = place === 0;
            return { worm, medal, medalColor, isBetWorm, isWinner, place };
        });
        return (React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "yellow", paddingX: 2, paddingY: 1, width: 84 },
            React.createElement(Box, { justifyContent: "center" },
                React.createElement(Text, { bold: true, color: "yellow" }, "[ RACE_COMPLETE ]")),
            betResult && (() => {
                const rank = betResult.rank ?? playback.results.indexOf(betResult.wormId);
                let color = 'red';
                let text = `✗ YOUR BET LOST -${betResult.wager} pts`;
                if (rank === 0) {
                    color = 'green';
                    text = `★ WIN! YOU GOT THE GOLD! +${betResult.payout} pts ★`;
                }
                else if (rank === 1) {
                    color = 'yellow';
                    text = `★ PLACE! A CLOSE SECOND! +${betResult.payout} pts ★`;
                }
                else if (rank === 2) {
                    color = 'white';
                    text = `✓ SHOW! THIRD PLACE REFUND! +${betResult.payout} pts`;
                }
                return (React.createElement(Box, { marginTop: 1, justifyContent: "center", borderStyle: "single", borderColor: color, paddingX: 2 },
                    React.createElement(Text, { bold: true, color: color }, text)));
            })(),
            React.createElement(Box, { flexDirection: "column", marginTop: 1 }, podium.map(({ worm, medal, medalColor, isBetWorm }) => {
                if (!worm)
                    return null;
                return (React.createElement(Box, { key: worm.id, flexDirection: "row" },
                    React.createElement(Box, { width: 5 },
                        React.createElement(Text, { bold: true, color: medalColor }, medal)),
                    React.createElement(Text, { color: medalColor },
                        worm.rider,
                        " "),
                    React.createElement(Text, { color: isBetWorm ? 'cyan' : medalColor, bold: isBetWorm }, formatLine(worm.name, 18)),
                    isBetWorm && React.createElement(Text, { color: betResult?.won ? 'green' : 'red' }, " \u2190 your pick")));
            })),
            React.createElement(Box, { marginTop: 2, flexDirection: "row", justifyContent: "space-between" },
                React.createElement(Text, { dimColor: true }, "R \u2014 Watch Again   Esc \u2014 Back"),
                React.createElement(Text, { dimColor: true },
                    totalFrames,
                    " frames recorded"))));
    }
    // Playback screen
    return (React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: (progress > 80 && renderTick % 2 === 0) ? 'yellow' : 'green', paddingX: 1, paddingY: 1, width: 84 },
        React.createElement(Box, { justifyContent: "space-between", marginBottom: 1 },
            React.createElement(Text, { bold: true, color: "green" }, "[ WORM_RACE ]"),
            React.createElement(Text, { dimColor: true },
                "Frame ",
                frameRef.current + 1,
                "/",
                totalFrames,
                "  ",
                progress,
                "%",
                pausedRef.current ? React.createElement(Text, { color: "yellow" },
                    "  ",
                    '[PAUSED]') : '',
                fastRef.current ? React.createElement(Text, { color: "yellow" },
                    "  ",
                    '[>>FAST]') : ''),
            React.createElement(Text, { dimColor: true }, new Date(playback.racedAt).toLocaleTimeString())),
        React.createElement(Box, { marginBottom: 1 },
            React.createElement(Text, { dimColor: true }, '[' + '█'.repeat(Math.floor(progress / 2)) + '·'.repeat(50 - Math.floor(progress / 2)) + ']')),
        React.createElement(Box, { marginBottom: 1 },
            React.createElement(AutoScrollCommentary, { text: commentary, placeholder: "Trackside mic live \u2014 awaiting companion callout...", width: 80, visibleLines: 2, borderColor: "cyan", textColor: "cyan", dimText: false, italic: true })),
        raceWorms.map((worm, i) => {
            const pos = currentFrame[i] ?? 0;
            const track = buildTrack(pos);
            const isBetWorm = betResult?.wormId === worm.id;
            const nameLabel = formatLine(worm.name, 14);
            const pct = Math.floor(pos);
            const wormColor = isBetWorm ? 'cyan' : 'white';
            return (React.createElement(Box, { key: worm.id, flexDirection: "row", marginBottom: 0 },
                React.createElement(Text, { color: wormColor, bold: isBetWorm },
                    worm.rider,
                    " ",
                    nameLabel,
                    " "),
                React.createElement(Text, { dimColor: true }, "|"),
                React.createElement(Text, { color: isBetWorm ? 'cyan' : 'green' }, track),
                React.createElement(Text, { dimColor: true }, "|"),
                React.createElement(Text, { color: wormColor },
                    " ",
                    String(pct).padStart(3),
                    "%")));
        }),
        React.createElement(Box, { marginTop: 1, justifyContent: "space-between" },
            React.createElement(Text, { dimColor: true },
                "Space ",
                pausedRef.current ? 'Resume' : 'Pause',
                "  |  F ",
                fastRef.current ? '1×' : '4×',
                "  |  \u2190\u2192 Scrub  |  R Restart  |  Esc Back"),
            betResult && React.createElement(Text, { color: "cyan", dimColor: true },
                "Watching: ",
                worms.find(w => w.id === betResult.wormId)?.rider,
                " ",
                worms.find(w => w.id === betResult.wormId)?.name.substring(0, 12)))));
}
