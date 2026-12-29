import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { updateHighScore, checkWealthTiers } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { PetPanel } from '../components/PetPanel.js';
const MIN_WAGER = 15;
const MAX_WAGER = 500;
const STEP = 15;
// Reel symbols — companion-themed
export const REELS = ['🐤', '🦆', '🐙', '🦉', '🐌', '🌟', '💎', '🎰'];
const PAYOUTS = {
    '💎💎💎': 50,
    '🎰🎰🎰': 20,
    '🌟🌟🌟': 10,
    '🐤🐤🐤': 8,
    '🦆🦆🦆': 6,
    '🐙🐙🐙': 5,
    '🦉🦉🦉': 5,
    '🐌🐌🐌': 4,
    // Any two matching
};
function spin() {
    const pick = () => REELS[Math.floor(Math.random() * REELS.length)];
    return [pick(), pick(), pick()];
}
export function calcPayout(slots, wager) {
    const key = slots.join('');
    const mult = PAYOUTS[key];
    if (mult)
        return wager * mult;
    // Two matching
    if (slots[0] === slots[1] || slots[1] === slots[2] || slots[0] === slots[2])
        return wager * 2;
    return 0;
}
export function SlotMachine({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const gameState = useRef({
        wager: MIN_WAGER,
        slots: ['🎰', '🎰', '🎰'],
        phase: 'idle',
        lastPayout: 0,
        netResult: 0,
        spins: 0,
        totalJackpots: getGlobalConfig().highScores?.['slots'] || 0,
        gameOver: false,
        animFrame: 0,
        errorMsg: '',
    });
    const spinRef = useRef(null);
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    useEffect(() => {
        return () => {
            if (spinRef.current)
                clearTimeout(spinRef.current);
        };
    }, []);
    /** Lands the reels and pays out. The bet was taken when the spin started. */
    const settleSpin = () => {
        const s = gameState.current;
        const finalSlots = spin();
        s.slots = finalSlots;
        const payout = calcPayout(finalSlots, s.wager);
        s.lastPayout = payout;
        if (payout > 0) {
            const conf = getGlobalConfig();
            const netProfit = Math.max(0, payout - s.wager);
            conf.globalPoints = (conf.globalPoints || 0) + payout;
            conf.lifetimePoints = (conf.lifetimePoints || 0) + netProfit;
            conf.totalSlotsWon = (conf.totalSlotsWon || 0) + payout;
            const wealthMsg = checkWealthTiers(conf);
            if (wealthMsg)
                onMilestoneRef.current?.(wealthMsg);
            saveGlobalConfig(conf);
            s.netResult += payout;
            // Count named triples (all three match on a PAYOUTS key) as jackpots
            if (PAYOUTS[finalSlots.join('')] !== undefined) {
                s.totalJackpots++;
                const hs = updateHighScore('slots', s.totalJackpots);
                if (hs.milestoneMsg)
                    onMilestoneRef.current?.(hs.milestoneMsg);
            }
        }
        s.phase = 'result';
        tick();
    };
    const doSpin = () => {
        const s = gameState.current;
        const config = getGlobalConfig();
        const pts = config.globalPoints || 0;
        if (pts < s.wager) {
            s.errorMsg = `Not enough points (need ${s.wager} pts)!`;
            tick();
            return;
        }
        s.errorMsg = '';
        config.globalPoints = pts - s.wager;
        config.totalSlotsWagered = (config.totalSlotsWagered || 0) + s.wager;
        saveGlobalConfig(config);
        s.netResult -= s.wager;
        s.phase = 'spinning';
        s.spins++;
        let frames = 0;
        const maxFrames = 12;
        const animate = () => {
            s.slots = spin();
            s.animFrame++;
            frames++;
            tick();
            if (frames < maxFrames) {
                spinRef.current = setTimeout(animate, 60);
            }
            else {
                settleSpin();
            }
        };
        spinRef.current = setTimeout(animate, 60);
        tick();
    };
    useInput((input, key) => {
        const s = gameState.current;
        if (s.gameOver)
            return;
        if (key.escape) {
            if (spinRef.current)
                clearTimeout(spinRef.current);
            if (s.phase === 'spinning')
                settleSpin();
            s.gameOver = true;
            const ctx = s.spins > 0
                ? { result: s.netResult >= 0 ? 'win' : 'lose', score: Math.abs(s.netResult), label: `Slots (${s.spins} spins)` }
                : { result: 'no_bet' };
            onEndRef.current(s.spins > 0 && s.netResult > 0, false, ctx);
            return;
        }
        if (s.phase === 'spinning')
            return;
        const upper = input.toUpperCase();
        const delta = (key.shift || key.pageUp || key.pageDown) ? STEP * 5 : STEP;
        if (key.upArrow || key.rightArrow || key.pageUp || upper === 'W' || upper === 'D') {
            s.wager = Math.min(MAX_WAGER, s.wager + delta);
            s.errorMsg = '';
            tick();
            return;
        }
        if (key.downArrow || key.leftArrow || key.pageDown || upper === 'S' || upper === 'A') {
            s.wager = Math.max(MIN_WAGER, s.wager - delta);
            s.errorMsg = '';
            tick();
            return;
        }
        if (upper === 'M' && !key.isRepeat) {
            const pts = getGlobalConfig().globalPoints || 0;
            const maxAffordable = Math.max(MIN_WAGER, Math.min(MAX_WAGER, Math.floor(pts / STEP) * STEP));
            s.wager = s.wager >= maxAffordable ? MIN_WAGER : maxAffordable;
            s.errorMsg = '';
            tick();
            return;
        }
        if ((key.return || input === ' ') && !key.isRepeat) {
            doSpin();
        }
    });
    const s = gameState.current;
    const config = getGlobalConfig();
    const pts = config.globalPoints || 0;
    const slotKey = s.slots.join('');
    const isJackpot = !!PAYOUTS[slotKey];
    const isPartial = !isJackpot && s.lastPayout > 0;
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "SLOT_MACHINE", width: 86, borderColor: "yellow", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 36 },
                    React.createElement(Box, { flexDirection: "column", alignItems: "center", borderStyle: "round", borderColor: s.phase === 'result' && isJackpot ? 'green' : s.phase === 'spinning' ? 'yellow' : 'white', paddingX: 2, width: 36, flexShrink: 0 },
                        React.createElement(Text, { bold: true, color: "yellow" }, "\uD83C\uDFB0 SLOT MACHINE"),
                        React.createElement(Box, { marginTop: 2, flexDirection: "row", justifyContent: "center", gap: 1 }, s.slots.map((sym, i) => (React.createElement(Box, { key: i, borderStyle: "double", borderColor: s.phase === 'spinning' ? 'yellow' : 'white', paddingX: 2, paddingY: 1 },
                            React.createElement(Text, null, sym))))),
                        React.createElement(Box, { marginTop: 2, flexDirection: "column", alignItems: "center" }, s.errorMsg !== '' ? (React.createElement(Text, { color: "red" }, s.errorMsg)) : (React.createElement(React.Fragment, null,
                            s.phase === 'idle' && React.createElement(Text, { dimColor: true }, "Press Enter or Space to spin!"),
                            s.phase === 'spinning' && React.createElement(Text, { color: "yellow" }, "\uD83C\uDF00 Spinning\u2026"),
                            s.phase === 'result' && isJackpot && (React.createElement(Text, { color: "green", bold: true },
                                "\uD83C\uDF89 JACKPOT! +",
                                s.lastPayout,
                                " pts!")),
                            s.phase === 'result' && isPartial && (React.createElement(Text, { color: "cyan" },
                                "Pair! +",
                                s.lastPayout,
                                " pts")),
                            s.phase === 'result' && s.lastPayout === 0 && (React.createElement(Text, { color: "red" }, "No match. Try again!"))))),
                        React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { dimColor: true }, "Wager: "),
                            React.createElement(Text, { color: "yellow" }, s.wager),
                            React.createElement(Text, { dimColor: true },
                                " pts (max ",
                                MAX_WAGER,
                                ", M)"))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "Space Spin | \u2191\u2193 Wager | Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 40, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "yellow", score: s.netResult, lives: s.netResult, phase: s.phase === 'result' && isJackpot ? 'won' : 'playing' }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "yellow", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "yellow" }, "SLOT MACHINE"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "YOUR POINTS"),
                            React.createElement(Text, { color: "yellow" }, pts)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SESSION NET"),
                            React.createElement(Text, { color: s.netResult >= 0 ? 'green' : 'red' },
                                s.netResult >= 0 ? '+' : '',
                                s.netResult)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "PAYOUTS (\u00D7 wager)"),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "white" }, "\uD83D\uDC8E\uD83D\uDC8E\uD83D\uDC8E  "),
                                React.createElement(Text, { color: "green" }, "50\u00D7")),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "white" }, "\uD83C\uDFB0\uD83C\uDFB0\uD83C\uDFB0  "),
                                React.createElement(Text, { color: "green" }, "20\u00D7")),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "white" }, "\uD83C\uDF1F\uD83C\uDF1F\uD83C\uDF1F  "),
                                React.createElement(Text, { color: "green" }, "10\u00D7")),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "white" }, "Any 3\u00D7  "),
                                React.createElement(Text, { color: "green" }, "4\u20138\u00D7")),
                            React.createElement(Text, null,
                                React.createElement(Text, { color: "white" }, "Any pair"),
                                React.createElement(Text, { color: "cyan" }, " 2\u00D7"))))))),
        React.createElement(Box, { flexGrow: 1 })));
}
