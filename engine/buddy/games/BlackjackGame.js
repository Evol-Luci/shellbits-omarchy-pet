import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { updateHighScore, checkWealthTiers } from '../achievements.js';
import { GachonBox } from '../components/GachonBox.js';
import { PetPanel } from '../components/PetPanel.js';
import { DEALER_STANDS, MAX_WAGER, MIN_WAGER, STEP, dealCard, handValue, makeDeck, roundText, settleRound } from './blackjackRules.js';
function cardStr(c) { return `${c.label}${c.suit}`; }
export function BlackjackGame({ onEnd, onMilestone }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const gameState = useRef({
        phase: 'bet',
        deck: makeDeck(),
        playerHand: [],
        dealerHand: [],
        /** The bet chosen for each round. */
        wager: MIN_WAGER,
        /** Points riding on the current round (twice the bet after a double). */
        stake: 0,
        outcome: null,
        confirmQuit: false,
        netResult: 0,
        resultMsg: '',
        gamesPlayed: 0,
        canDouble: false,
        gameOver: false,
    });
    const dealerTimerRef = useRef(null);
    const [, setRender] = useState(0);
    const tick = () => setRender(n => n + 1);
    useEffect(() => {
        return () => {
            if (dealerTimerRef.current)
                clearTimeout(dealerTimerRef.current);
        };
    }, []);
    const startRound = () => {
        const s = gameState.current;
        const config = getGlobalConfig();
        const pts = config.globalPoints || 0;
        if (pts < s.wager) {
            s.resultMsg = 'Not enough points!';
            tick();
            return;
        }
        config.globalPoints = pts - s.wager;
        config.totalBlackjackWagered = (config.totalBlackjackWagered || 0) + s.wager;
        saveGlobalConfig(config);
        s.stake = s.wager;
        s.outcome = null;
        s.playerHand = [dealCard(s), dealCard(s)];
        s.dealerHand = [dealCard(s), dealCard(s)];
        s.phase = 'player';
        s.canDouble = true;
        s.resultMsg = '';
        // Natural blackjack?
        if (handValue(s.playerHand) === 21) {
            settle();
            return;
        }
        tick();
    };
    const revealDealer = () => {
        const s = gameState.current;
        s.phase = 'dealer';
        const runDealer = () => {
            if (s.gameOver)
                return;
            const dv = handValue(s.dealerHand);
            if (dv < DEALER_STANDS) {
                s.dealerHand.push(dealCard(s));
                tick();
                dealerTimerRef.current = setTimeout(runDealer, 450);
            }
            else {
                settle();
            }
        };
        dealerTimerRef.current = setTimeout(runDealer, 350);
        tick();
    };
    const settle = () => {
        const s = gameState.current;
        const { outcome, payout } = settleRound(s.playerHand, s.dealerHand, s.stake);
        const net = payout - s.stake;
        const config = getGlobalConfig();
        config.globalPoints = (config.globalPoints || 0) + payout;
        config.lifetimePoints = (config.lifetimePoints || 0) + Math.max(0, net);
        config.totalBlackjackWon = (config.totalBlackjackWon || 0) + payout;
        s.netResult += net;
        s.resultMsg = roundText(outcome, s.stake, net);
        if (outcome === 'win' || outcome === 'blackjack') {
            const wealthMsg = checkWealthTiers(config);
            if (wealthMsg)
                onMilestoneRef.current?.(wealthMsg);
            // Counts on from the save, which a sync with the phone may have raised meanwhile
            const hs = updateHighScore('blackjack', (config.highScores?.blackjack || 0) + 1);
            if (hs.milestoneMsg)
                onMilestoneRef.current?.(hs.milestoneMsg);
        }
        saveGlobalConfig(config);
        s.gamesPlayed++;
        s.outcome = outcome;
        s.phase = 'result';
        tick();
    };
    useInput((input, key) => {
        const s = gameState.current;
        const upper = input.toUpperCase();
        if (s.gameOver)
            return;
        if (key.escape) {
            if (key.isRepeat)
                return;
            if (s.phase === 'player' && !s.confirmQuit) {
                s.confirmQuit = true;
                s.resultMsg = `Leaving now loses your ${s.stake} pts. Esc again to leave.`;
                tick();
                return;
            }
            if (dealerTimerRef.current)
                clearTimeout(dealerTimerRef.current);
            if (s.phase === 'player') {
                // The bet was already taken when the cards were dealt.
                s.netResult -= s.stake;
                s.gamesPlayed++;
            }
            else if (s.phase === 'dealer') {
                while (handValue(s.dealerHand) < DEALER_STANDS)
                    s.dealerHand.push(dealCard(s));
                settle();
            }
            s.gameOver = true;
            const ctx = s.gamesPlayed > 0
                ? { result: s.netResult >= 0 ? 'win' : 'lose', score: Math.abs(s.netResult), label: `Blackjack (${s.gamesPlayed} rounds)` }
                : { result: 'no_bet' };
            onEndRef.current(s.gamesPlayed > 0 && s.netResult > 0, false, ctx);
            return;
        }
        s.confirmQuit = false;
        if (s.phase === 'bet') {
            const delta = (key.shift || key.pageUp || key.pageDown) ? STEP * 5 : STEP;
            if (key.upArrow || key.rightArrow || key.pageUp || upper === 'W' || upper === 'D') {
                s.wager = Math.min(MAX_WAGER, s.wager + delta);
                s.resultMsg = '';
                tick();
            }
            else if (key.downArrow || key.leftArrow || key.pageDown || upper === 'S' || upper === 'A') {
                s.wager = Math.max(MIN_WAGER, s.wager - delta);
                s.resultMsg = '';
                tick();
            }
            else if (upper === 'M' && !key.isRepeat) {
                const pts = getGlobalConfig().globalPoints || 0;
                const maxAffordable = Math.max(MIN_WAGER, Math.min(MAX_WAGER, Math.floor(pts / STEP) * STEP));
                s.wager = s.wager >= maxAffordable ? MIN_WAGER : maxAffordable;
                s.resultMsg = '';
                tick();
            }
            else if ((key.return || input === ' ') && !key.isRepeat) {
                startRound();
            }
        }
        else if (s.phase === 'player') {
            if (key.isRepeat)
                return;
            if (upper === 'H') {
                s.playerHand.push(dealCard(s));
                s.canDouble = false;
                s.resultMsg = '';
                if (handValue(s.playerHand) > 21) {
                    settle();
                }
                tick();
            }
            else if (upper === 'S') {
                s.resultMsg = '';
                revealDealer();
            }
            else if (upper === 'D' && s.canDouble) {
                const config = getGlobalConfig();
                const pts = config.globalPoints || 0;
                if (pts >= s.wager) {
                    config.globalPoints = pts - s.wager;
                    config.totalBlackjackWagered = (config.totalBlackjackWagered || 0) + s.wager;
                    saveGlobalConfig(config);
                    s.stake *= 2;
                    s.playerHand.push(dealCard(s));
                    s.canDouble = false;
                    s.resultMsg = '';
                    if (handValue(s.playerHand) > 21) {
                        settle();
                    }
                    else {
                        revealDealer();
                    }
                }
                else {
                    s.resultMsg = `Need ${s.wager} pts to double!`;
                }
                tick();
            }
        }
        else if (s.phase === 'result') {
            if ((key.return || input === ' ' || upper === 'N') && !key.isRepeat) {
                s.phase = 'bet';
                s.resultMsg = '';
                tick();
            }
        }
    });
    const s = gameState.current;
    const config = getGlobalConfig();
    const pts = config.globalPoints || 0;
    const pv = handValue(s.playerHand);
    const dv = handValue(s.dealerHand);
    const resultColor = s.outcome === 'win' || s.outcome === 'blackjack' ? 'green' : s.outcome === 'push' ? 'yellow' : 'red';
    const dealerVisible = s.phase === 'dealer' || s.phase === 'result';
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "BLACKJACK", width: 86, borderColor: "yellow", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "row", paddingX: 1, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", width: 36 },
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: s.phase === 'result' ? resultColor : 'yellow', paddingX: 2, width: 36, flexShrink: 0 },
                        React.createElement(Text, { bold: true, color: "yellow" }, "\u2660 BLACKJACK \u2665"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { dimColor: true },
                                "DEALER ",
                                dealerVisible ? `(${dv})` : '(?)'),
                            React.createElement(Box, { flexDirection: "row", gap: 1 }, s.dealerHand.map((c, i) => (React.createElement(Box, { key: i, borderStyle: "single", borderColor: "white", paddingX: 1 },
                                React.createElement(Text, { color: i === 1 && !dealerVisible ? 'gray' : c.suit === '♥' || c.suit === '♦' ? 'red' : 'white' }, i === 1 && !dealerVisible ? '??' : cardStr(c))))))),
                        React.createElement(Box, { marginTop: 1, borderStyle: "single", borderColor: "gray" }),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { dimColor: true },
                                "YOU ",
                                s.playerHand.length > 0 ? `(${pv})` : '',
                                " ",
                                pv > 21 ? '— BUST' : ''),
                            React.createElement(Box, { flexDirection: "row", gap: 1 }, s.playerHand.map((c, i) => (React.createElement(Box, { key: i, borderStyle: "single", borderColor: "cyan", paddingX: 1 },
                                React.createElement(Text, { color: c.suit === '♥' || c.suit === '♦' ? 'red' : 'cyan' }, cardStr(c))))))),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            s.phase === 'bet' && (React.createElement(Text, { color: "yellow" },
                                "Wager: ",
                                s.wager,
                                " pts [\u2191\u2193 \u00B115, Shift \u00B175, M Max, Enter]")),
                            s.phase === 'bet' && s.resultMsg !== '' && (React.createElement(Text, { color: "red" }, s.resultMsg)),
                            s.phase === 'player' && (React.createElement(Text, { dimColor: true },
                                "Bet: ",
                                s.stake,
                                " pts",
                                s.canDouble ? '  (D doubles it)' : '')),
                            s.phase === 'player' && s.resultMsg !== '' && (React.createElement(Text, { color: "red" }, s.resultMsg)),
                            s.phase === 'dealer' && React.createElement(Text, { color: "yellow" }, "Dealer drawing\u2026"),
                            s.phase === 'result' && s.resultMsg !== '' && (React.createElement(Text, { color: resultColor }, s.resultMsg)),
                            s.phase === 'result' && React.createElement(Text, { dimColor: true }, "Enter / Space = New round"))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: true }, "H Hit  S Stand  D Double  Esc Quit"))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 4, width: 40, flexShrink: 0 },
                    React.createElement(PetPanel, { color: "yellow", score: s.netResult, lives: s.netResult }),
                    React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "yellow", paddingX: 1 },
                        React.createElement(Text, { bold: true, color: "yellow" }, "BLACKJACK"),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "YOUR POINTS"),
                            React.createElement(Text, { color: "yellow" }, pts)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "SESSION NET"),
                            React.createElement(Text, { color: s.netResult >= 0 ? 'green' : 'red' },
                                s.netResult >= 0 ? '+' : '',
                                s.netResult)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "HOW TO PLAY"),
                            React.createElement(Text, { dimColor: true }, "Get closer to 21 than the dealer. Going over loses. Aces are 1 or 11."),
                            React.createElement(Text, { dimColor: true },
                                "Bet ",
                                MIN_WAGER,
                                " to ",
                                MAX_WAGER,
                                " pts a hand."),
                            React.createElement(Text, { dimColor: true }, "A win pays 1:1, a blackjack 3:2.")))))),
        React.createElement(Box, { flexGrow: 1 })));
}
