import React, { useState, useEffect } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { calculateOdds } from '../../utils/racing.js';
import { WormRaceViewer } from './WormRaceViewer.js';
import { commentOnAction } from '../../ai/ollama.js';
import { getCompanion } from '../roster.js';
import { renderFace } from '../sprites.js';
import { GachonBox } from '../components/GachonBox.js';
import { AutoScrollCommentary } from '../components/AutoScrollCommentary.js';
const WAGERS = [100, 500, 2500];
function statBar(value, width = 5) {
    const filled = Math.max(0, Math.round((value / 100) * width));
    return '█'.repeat(filled) + '░'.repeat(width - filled);
}
/** Net result of a settled bet, e.g. "+1,200", "even" or "-250". */
function betNet(b) {
    const net = b.payout - b.wager;
    return net === 0 ? 'even' : `${net > 0 ? '+' : '-'}${Math.abs(net).toLocaleString()}`;
}
function oddsColor(odds) {
    if (odds < 2.5)
        return 'green';
    if (odds <= 6.0)
        return 'yellow';
    return 'red';
}
function oddsLabel(odds) {
    if (odds < 2.5)
        return 'FAVORITE';
    if (odds <= 6.0)
        return 'CONTENDER';
    return 'UNDERDOG';
}
export function WormTrack({ onEnd }) {
    const [tab, setTab] = useState('roster');
    const [rosterIdx, setRosterIdx] = useState(0);
    const [selectedRaceIdx, setSelectedRaceIdx] = useState(0);
    const [selectedWormIdx, setSelectedWormIdx] = useState(0);
    const [selectedReplayIdx, setSelectedReplayIdx] = useState(0);
    const [wagerIdx, setWagerIdx] = useState(1);
    const [msg, setMsg] = useState('');
    const [commentary, setCommentary] = useState('');
    const [viewerRaceId, setViewerRaceId] = useState(null);
    const config = getGlobalConfig();
    const rc = config.wormRacing || { seasonId: '', worms: [], schedule: [], activeBets: [], recentBetResults: [], hallOfFame: [] };
    const activeBets = rc.activeBets || [];
    const pendingRaces = (rc.schedule || []).filter((r) => r.status === 'pending');
    const safeRaceIdx = Math.min(selectedRaceIdx, Math.max(0, pendingRaces.length - 1));
    const completedRaces = [...((rc.schedule || []).filter((r) => r.status === 'completed'))].reverse();
    const hallOfFame = [...(rc.hallOfFame || [])].reverse();
    const activeWorms = rc.worms || [];
    const rosterList = [
        ...activeWorms.map(w => ({ ...w, _retired: false })),
        ...hallOfFame.map(w => ({ ...w, _retired: true })),
    ];
    const rosterSel = rosterList[rosterIdx];
    const companion = getCompanion();
    const face = companion ? renderFace(companion) : '·';
    const wager = WAGERS[wagerIdx];
    useEffect(() => {
        if (tab !== 'betting')
            return;
        const race = pendingRaces[safeRaceIdx];
        if (!race) {
            commentOnAction('race_preview', undefined, { label: 'no races pending right now' }).then(r => { if (r)
                setCommentary(r); });
            return;
        }
        const competitors = activeWorms.filter(w => race.wormIds.includes(w.id));
        const selectedWorm = competitors[Math.min(selectedWormIdx, competitors.length - 1)];
        if (selectedWorm) {
            const odds = calculateOdds(selectedWorm, competitors);
            commentOnAction('race_preview', undefined, {
                label: `${selectedWorm.rider} ${selectedWorm.name}. Odds: ${odds}x (${oddsLabel(odds).toLowerCase()}).`
            }).then(r => { if (r)
                setCommentary(r); });
        }
    }, [tab, selectedRaceIdx, selectedWormIdx]);
    useInput((input, key) => {
        if (viewerRaceId)
            return;
        if (key.escape) {
            const betResults = rc.recentBetResults || [];
            const last = betResults[betResults.length - 1];
            if (last) {
                const worm = activeWorms.find(w => w.id === last.wormId);
                const label = worm ? `${worm.rider} on ${worm.name}` : undefined;
                const net = last.payout - last.wager;
                let result = 'lose';
                if (last.rank === 0)
                    result = 'win';
                else if (last.rank === 1)
                    result = 'place';
                else if (last.rank === 2)
                    result = 'show';
                onEnd(last.rank === 0, false, { result, score: Math.abs(net || last.wager), label });
            }
            else {
                onEnd(true, false, { result: 'no_bet' });
            }
            return;
        }
        const tabOrder = ['roster', 'betting', 'replays'];
        if (key.tab && !key.isRepeat) {
            const idx = tabOrder.indexOf(tab);
            const nextIdx = (idx + (key.shift ? -1 : 1) + tabOrder.length) % tabOrder.length;
            setTab(tabOrder[nextIdx]);
            setMsg('');
            return;
        }
        if (input === '1') {
            setTab('roster');
            setMsg('');
            return;
        }
        if (input === '2') {
            setTab('betting');
            setMsg('');
            return;
        }
        if (input === '3') {
            setTab('replays');
            setMsg('');
            return;
        }
        if ((input === 'w' || input === 'W') && !key.isRepeat && tab === 'betting') {
            setWagerIdx(i => (i + 1) % WAGERS.length);
            return;
        }
        const lower = input.toLowerCase();
        if (tab === 'roster') {
            if (key.upArrow || lower === 'w' || lower === 'k')
                setRosterIdx(i => Math.max(0, i - 1));
            if (key.downArrow || lower === 's' || lower === 'j')
                setRosterIdx(i => Math.min(Math.max(0, rosterList.length - 1), i + 1));
            if (key.pageUp)
                setRosterIdx(i => Math.max(0, i - 6));
            if (key.pageDown)
                setRosterIdx(i => Math.min(Math.max(0, rosterList.length - 1), i + 6));
        }
        if (tab === 'betting') {
            if (key.upArrow) {
                setSelectedRaceIdx(i => Math.max(0, i - 1));
                setMsg('');
                setSelectedWormIdx(0);
            }
            if (key.downArrow) {
                setSelectedRaceIdx(i => Math.min(Math.max(0, pendingRaces.length - 1), i + 1));
                setMsg('');
                setSelectedWormIdx(0);
            }
            const race = pendingRaces[safeRaceIdx];
            if (race) {
                if (key.leftArrow || lower === 'a') {
                    setSelectedWormIdx(i => Math.max(0, i - 1));
                    setMsg('');
                }
                if (key.rightArrow || lower === 'd') {
                    setSelectedWormIdx(i => Math.min((race.wormIds?.length || 1) - 1, i + 1));
                    setMsg('');
                }
                if ((key.return || input === ' ') && !key.isRepeat) {
                    const latest = getGlobalConfig();
                    if (!latest.wormRacing) {
                        setMsg('Simulation starting...');
                        return;
                    }
                    const w = WAGERS[wagerIdx];
                    if ((latest.globalPoints || 0) < w) {
                        setMsg(`Insufficient funds — need ${w.toLocaleString()} pts`);
                        return;
                    }
                    const latestCompetitors = latest.wormRacing.worms.filter((wm) => race.wormIds.includes(wm.id));
                    const betSafeIdx = Math.min(selectedWormIdx, Math.max(0, latestCompetitors.length - 1));
                    const betWorm = latestCompetitors[betSafeIdx];
                    if (!betWorm)
                        return;
                    const wormId = betWorm.id;
                    const hasBet = latest.wormRacing.activeBets.some((b) => b.raceId === race.id);
                    if (!hasBet) {
                        latest.globalPoints -= w;
                        const competitors = latest.wormRacing.worms.filter((wm) => race.wormIds.includes(wm.id));
                        const selWorm = competitors.find((wm) => wm.id === wormId);
                        const odds = calculateOdds(selWorm, competitors);
                        const potentialPayout = Math.floor(w * odds);
                        latest.totalWormTrackWagered = (latest.totalWormTrackWagered || 0) + w;
                        latest.wormRacing.activeBets.push({ raceId: race.id, wormId, wager: w, potentialPayout, terms: 2 });
                        saveGlobalConfig(latest);
                        setMsg(`★ Locked in — ${w.toLocaleString()} → potential ${potentialPayout.toLocaleString()} pts`);
                    }
                    else {
                        setMsg('Already bet on this race.');
                    }
                }
            }
        }
        if (tab === 'replays') {
            if (key.upArrow || lower === 'w' || lower === 'k')
                setSelectedReplayIdx(i => Math.max(0, i - 1));
            if (key.downArrow || lower === 's' || lower === 'j')
                setSelectedReplayIdx(i => Math.min(Math.max(0, completedRaces.length - 1), i + 1));
            if (key.pageUp)
                setSelectedReplayIdx(i => Math.max(0, i - 6));
            if (key.pageDown)
                setSelectedReplayIdx(i => Math.min(Math.max(0, completedRaces.length - 1), i + 6));
            if ((key.return || input === ' ') && !key.isRepeat && completedRaces[selectedReplayIdx]) {
                setViewerRaceId(completedRaces[selectedReplayIdx].id);
            }
        }
    });
    if (viewerRaceId) {
        return (React.createElement(GachonBox, { title: "WORM_RACE", width: 86, borderColor: "green", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(WormRaceViewer, { raceId: viewerRaceId, worms: activeWorms, betResults: (rc.recentBetResults || []), onBack: () => setViewerRaceId(null) })));
    }
    // ── Tab bar ────────────────────────────────────────────────────────────────
    const marginVal = rc.lifetimeEarnings ?? 0;
    const renderTabBar = () => (React.createElement(Box, { flexDirection: "row", marginBottom: 0, alignItems: "center" },
        ['roster', 'betting', 'replays'].map((t, i) => (React.createElement(Box, { key: t, borderStyle: "single", borderColor: tab === t ? 'green' : 'gray', paddingX: 1, marginRight: 1 },
            React.createElement(Text, { color: tab === t ? 'green' : 'gray', bold: tab === t },
                "[",
                i + 1,
                "] ",
                t.toUpperCase())))),
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(Box, { flexDirection: "column", alignItems: "flex-end" },
            React.createElement(Text, null,
                React.createElement(Text, { dimColor: true }, "SEASON: "),
                React.createElement(Text, { color: "green" }, String(rc.seasonId || 'STANDARD').toUpperCase()),
                React.createElement(Text, null, '   '),
                React.createElement(Text, { dimColor: true }, "BANK: "),
                React.createElement(Text, { color: "yellow" }, (config.globalPoints || 0).toLocaleString()),
                React.createElement(Text, { dimColor: true }, " CR")),
            React.createElement(Text, null,
                React.createElement(Text, { dimColor: true }, "ALL-TIME MARGIN: "),
                React.createElement(Text, { color: marginVal >= 0 ? 'green' : 'red' },
                    marginVal > 0 ? '+' : '',
                    marginVal,
                    " pts")))));
    // ── ROSTER tab ─────────────────────────────────────────────────────────────
    const renderRosterTab = () => {
        const ROSTER_WINDOW_SIZE = 12;
        const totalRoster = rosterList.length;
        const scrollOffset = Math.max(0, Math.min(rosterIdx - Math.floor(ROSTER_WINDOW_SIZE / 2), Math.max(0, totalRoster - ROSTER_WINDOW_SIZE)));
        const visibleRoster = rosterList.slice(scrollOffset, scrollOffset + ROSTER_WINDOW_SIZE);
        const maxScroll = Math.max(0, totalRoster - ROSTER_WINDOW_SIZE);
        const scrollBarHeight = ROSTER_WINDOW_SIZE;
        const trackHeight = scrollBarHeight - 1;
        let scrollPos = 0;
        if (maxScroll > 0) {
            const pct = scrollOffset / maxScroll;
            scrollPos = Math.round(pct * trackHeight);
        }
        return (React.createElement(Box, { flexDirection: "row", height: 17, overflow: "hidden" },
            React.createElement(Box, { flexDirection: "column", width: 28, borderStyle: "single", borderColor: "green", paddingX: 1, flexShrink: 0, height: 17, overflow: "hidden" },
                React.createElement(Box, { flexDirection: "row" },
                    React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
                        React.createElement(Text, { bold: true, color: "green" }, "WORM ROSTER"),
                        totalRoster === 0 && React.createElement(Text, { dimColor: true, italic: true }, "  No worms yet."),
                        visibleRoster.map((w, vIdx) => {
                            const idx = scrollOffset + vIdx;
                            const isSel = idx === rosterIdx;
                            const isRetired = w._retired;
                            return (React.createElement(Box, { key: w.id || idx },
                                React.createElement(Text, { color: isSel ? 'green' : (isRetired ? 'gray' : (idx < 3 ? 'yellow' : 'white')), bold: isSel },
                                    isSel ? '▶ ' : '  ',
                                    w.rider,
                                    " ",
                                    w.name.substring(0, 15))));
                        })),
                    totalRoster > ROSTER_WINDOW_SIZE && (React.createElement(Box, { flexDirection: "column", marginLeft: 1 }, Array.from({ length: scrollBarHeight }).map((_, i) => (React.createElement(Text, { key: i, color: i === scrollPos ? 'green' : 'gray' }, i === scrollPos ? '█' : '│')))))),
                React.createElement(Box, { marginTop: 1 },
                    React.createElement(Text, { dimColor: true },
                        "(",
                        activeWorms.length,
                        " active / ",
                        hallOfFame.length,
                        " retired)"))),
            React.createElement(Box, { flexDirection: "column", marginLeft: 2, flexGrow: 1, borderStyle: "single", borderColor: rosterSel?._retired ? 'gray' : 'green', paddingX: 1, height: 17, overflow: "hidden" }, !rosterSel ? (React.createElement(Text, { dimColor: true }, "No worms available.")) : (React.createElement(React.Fragment, null,
                React.createElement(Box, { flexDirection: "row", alignItems: "center" },
                    React.createElement(Text, { bold: true, color: "green" },
                        rosterSel.rider,
                        "  ",
                        rosterSel.name),
                    rosterSel._retired && React.createElement(Text, { dimColor: true }, "  [ RETIRED ]")),
                React.createElement(Box, { marginTop: 1, flexDirection: "row" },
                    React.createElement(Box, { width: 22 },
                        React.createElement(Text, { color: "red" },
                            "SPD  ",
                            String(rosterSel.speed).padStart(2),
                            "  ",
                            statBar(rosterSel.speed, 8))),
                    React.createElement(Box, { width: 22 },
                        React.createElement(Text, { color: "green" },
                            "STM  ",
                            String(rosterSel.stamina).padStart(2),
                            "  ",
                            statBar(rosterSel.stamina, 8))),
                    React.createElement(Box, { width: 22 },
                        React.createElement(Text, { color: "yellow" },
                            "LCK  ",
                            String(rosterSel.luck).padStart(2),
                            "  ",
                            statBar(rosterSel.luck, 8)))),
                React.createElement(Box, { marginTop: 1, flexDirection: "row" },
                    React.createElement(Text, { bold: true, dimColor: true }, "RECORD   "),
                    React.createElement(Text, { color: "green", bold: true },
                        rosterSel.wins,
                        "W"),
                    React.createElement(Text, { dimColor: true },
                        " / ",
                        rosterSel.races,
                        "R"),
                    rosterSel.races > 0 && (React.createElement(Text, { dimColor: true },
                        "   (",
                        Math.round((rosterSel.wins / rosterSel.races) * 100),
                        "% win rate)"))),
                !rosterSel._retired && (() => {
                    const upcomingRace = pendingRaces.find((r) => r.wormIds.includes(rosterSel.id));
                    if (!upcomingRace)
                        return (React.createElement(Box, { marginTop: 1 },
                            React.createElement(Text, { dimColor: true }, "Not in an upcoming race.")));
                    const competitors = activeWorms.filter(w => upcomingRace.wormIds.includes(w.id));
                    const odds = calculateOdds(rosterSel, competitors);
                    const payout = Math.floor(wager * odds);
                    return (React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, dimColor: true },
                            "NEXT RACE \u2500\u2500 ",
                            new Date(upcomingRace.time).toLocaleTimeString()),
                        React.createElement(Box, { flexDirection: "row", alignItems: "center" },
                            React.createElement(Text, { bold: true, color: oddsColor(odds) },
                                "ODDS: ",
                                odds,
                                "\u00D7"),
                            React.createElement(Text, { dimColor: true },
                                "   ",
                                oddsLabel(odds))),
                        React.createElement(Box, { flexDirection: "row" },
                            React.createElement(Text, { dimColor: true },
                                wager.toLocaleString(),
                                " pts bet \u2192 "),
                            React.createElement(Text, { bold: true, color: "green" },
                                payout.toLocaleString(),
                                " pts payout"),
                            React.createElement(Text, { dimColor: true }, "   [W] to change wager")),
                        React.createElement(Box, { marginTop: 1, flexDirection: "row", flexWrap: "wrap" },
                            React.createElement(Text, { dimColor: true }, "Field:  "),
                            competitors.filter(w => w.id !== rosterSel.id).map((w) => (React.createElement(Text, { key: w.id, dimColor: true },
                                w.rider,
                                " ",
                                w.name.substring(0, 10),
                                "  "))))));
                })())))));
    };
    // ── BETTING tab ────────────────────────────────────────────────────────────
    const renderBettingTab = () => {
        const race = pendingRaces[safeRaceIdx];
        const competitors = race ? activeWorms.filter(w => race.wormIds.includes(w.id)) : [];
        const safeWormIdx = Math.min(selectedWormIdx, Math.max(0, competitors.length - 1));
        const activeBet = race ? activeBets.find((b) => b.raceId === race.id) : null;
        return (React.createElement(Box, { flexDirection: "row", height: 17, overflow: "hidden" },
            React.createElement(Box, { flexDirection: "column", width: 24, borderStyle: "single", borderColor: "green", paddingX: 1, flexShrink: 0, height: 17, overflow: "hidden" },
                React.createElement(Text, { bold: true, color: "green" }, "UPCOMING RACES"),
                pendingRaces.length === 0
                    ? React.createElement(Text, { dimColor: true, italic: true }, "  No pending races.")
                    : pendingRaces.slice(0, 3).map((r, i) => {
                        const isSel = i === safeRaceIdx;
                        const hasBet = activeBets.some((b) => b.raceId === r.id);
                        return (React.createElement(Box, { key: r.id, flexDirection: "column" },
                            React.createElement(Text, { color: isSel ? 'green' : 'gray', bold: isSel },
                                isSel ? '▶ ' : '  ',
                                new Date(r.time).toLocaleTimeString()),
                            React.createElement(Text, { color: hasBet ? 'yellow' : 'gray' },
                                '   ',
                                hasBet ? '★ LOCKED IN' : `${r.wormIds.length} runners`)));
                    }),
                React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                    React.createElement(Text, { bold: true, dimColor: true }, "RECENT BETS"),
                    (!rc.recentBetResults || rc.recentBetResults.length === 0)
                        ? React.createElement(Text, { dimColor: true, italic: true }, "  No bets yet.")
                        : rc.recentBetResults.slice(-4).reverse().map((b, idx) => {
                            const bworm = activeWorms.find(w => w.id === b.wormId);
                            const label = b.rank === 0 ? '1ST ' : b.rank === 1 ? '2ND ' : b.rank === 2 ? '3RD ' : 'LOST';
                            const lColor = b.rank === 0 ? 'green' : b.rank === 1 ? 'yellow' : b.rank === 2 ? 'gray' : 'red';
                            return (React.createElement(Box, { key: idx, flexDirection: "row" },
                                React.createElement(Text, { color: lColor, bold: true },
                                    "[",
                                    label,
                                    "]"),
                                React.createElement(Text, { dimColor: true },
                                    " ",
                                    bworm?.rider,
                                    " "),
                                React.createElement(Text, { color: b.payout > b.wager ? 'green' : b.payout === b.wager ? 'yellow' : 'red', bold: true }, betNet(b))));
                        }))),
            React.createElement(Box, { flexDirection: "column", marginLeft: 2, flexGrow: 1, borderStyle: "single", borderColor: "green", paddingX: 1, height: 17, overflow: "hidden" }, pendingRaces.length === 0 ? (React.createElement(Box, { flexDirection: "column", paddingY: 2 },
                React.createElement(Text, { bold: true, color: "green" }, "NO RACES PENDING"),
                React.createElement(Text, { dimColor: true }, "Races are scheduled 3\u00D7 per session, 2h apart."),
                React.createElement(Text, { dimColor: true }, "Check back soon."))) : (React.createElement(React.Fragment, null,
                React.createElement(Box, { flexDirection: "row", justifyContent: "space-between" },
                    React.createElement(Text, { bold: true, color: "green" },
                        "RACE \u2500\u2500 ",
                        new Date(race.time).toLocaleTimeString()),
                    activeBet
                        ? React.createElement(Text, { color: "yellow" },
                            "\u2605 LOCKED: ",
                            activeBet.wager.toLocaleString(),
                            " pts on ",
                            activeWorms.find(w => w.id === activeBet.wormId)?.name.substring(0, 12),
                            " \u2192 ",
                            activeBet.potentialPayout.toLocaleString(),
                            " pts")
                        : React.createElement(Text, { dimColor: true }, "NO BET PLACED")),
                React.createElement(Box, { flexDirection: "row", marginTop: 1 },
                    React.createElement(Box, { width: 2 }),
                    React.createElement(Box, { width: 4 }),
                    React.createElement(Box, { width: 13 },
                        React.createElement(Text, { bold: true, dimColor: true }, "WORM")),
                    React.createElement(Box, { width: 9 },
                        React.createElement(Text, { bold: true, dimColor: true }, "SPD")),
                    React.createElement(Box, { width: 9 },
                        React.createElement(Text, { bold: true, dimColor: true }, "STM")),
                    React.createElement(Box, { width: 9 },
                        React.createElement(Text, { bold: true, dimColor: true }, "LCK")),
                    React.createElement(Box, { width: 7 },
                        React.createElement(Text, { bold: true, dimColor: true }, "ODDS")),
                    React.createElement(Box, { width: 9 },
                        React.createElement(Text, { bold: true, dimColor: true }, "PAYOUT"))),
                competitors.map((worm, wIdx) => {
                    const isSel = wIdx === safeWormIdx;
                    const isBet = activeBet?.wormId === worm.id;
                    const odds = calculateOdds(worm, competitors);
                    const payout = Math.floor(wager * odds);
                    const nameColor = isBet ? 'yellow' : isSel ? 'white' : 'gray';
                    return (React.createElement(Box, { key: worm.id, flexDirection: "row" },
                        React.createElement(Box, { width: 2 },
                            React.createElement(Text, { color: isBet ? 'yellow' : isSel ? 'green' : 'gray', bold: true }, isBet ? '★' : isSel ? '▶' : ' ')),
                        React.createElement(Box, { width: 3 },
                            React.createElement(Text, { color: nameColor }, worm.rider)),
                        React.createElement(Box, { width: 14 },
                            React.createElement(Text, { color: nameColor, bold: isSel, wrap: "truncate" }, worm.name.substring(0, 13))),
                        React.createElement(Box, { width: 9 },
                            React.createElement(Text, { color: "red" },
                                String(worm.speed).padStart(2),
                                " ",
                                statBar(worm.speed))),
                        React.createElement(Box, { width: 9 },
                            React.createElement(Text, { color: "green" },
                                String(worm.stamina).padStart(2),
                                " ",
                                statBar(worm.stamina))),
                        React.createElement(Box, { width: 9 },
                            React.createElement(Text, { color: "yellow" },
                                String(worm.luck).padStart(2),
                                " ",
                                statBar(worm.luck))),
                        React.createElement(Box, { width: 7 },
                            React.createElement(Text, { bold: true, color: oddsColor(odds) },
                                odds,
                                "\u00D7")),
                        React.createElement(Box, { width: 9 },
                            React.createElement(Text, { color: isSel || isBet ? 'green' : 'gray', bold: isSel || isBet }, isSel || isBet ? `→${payout.toLocaleString()}` : '—'))));
                }),
                React.createElement(Box, { marginTop: 1, flexDirection: "row", alignItems: "center" },
                    React.createElement(Text, { bold: true, dimColor: true }, "WAGER  "),
                    WAGERS.map((w, i) => (React.createElement(Box, { key: w, borderStyle: "single", borderColor: i === wagerIdx ? 'green' : 'gray', paddingX: 1, marginRight: 1 },
                        React.createElement(Text, { color: i === wagerIdx ? 'green' : 'gray', bold: i === wagerIdx }, w.toLocaleString())))),
                    React.createElement(Text, { dimColor: true }, "  [W] cycle")),
                !activeBet && competitors[safeWormIdx] && (() => {
                    const selWorm = competitors[safeWormIdx];
                    const selOdds = calculateOdds(selWorm, competitors);
                    const selPayout = Math.floor(wager * selOdds);
                    return (React.createElement(Box, { marginTop: 0, flexDirection: "row" },
                        React.createElement(Text, { dimColor: true }, "Backing: "),
                        React.createElement(Text, { color: "white", bold: true },
                            selWorm.rider,
                            " ",
                            selWorm.name.substring(0, 14)),
                        React.createElement(Text, { dimColor: true }, " at "),
                        React.createElement(Text, { bold: true, color: oddsColor(selOdds) },
                            selOdds,
                            "\u00D7"),
                        React.createElement(Text, { dimColor: true }, " \u2192 "),
                        React.createElement(Text, { bold: true, color: "green" },
                            selPayout.toLocaleString(),
                            " pts"),
                        React.createElement(Text, { dimColor: true }, " [Enter]")));
                })(),
                msg && (React.createElement(Box, { marginTop: 0 },
                    React.createElement(Text, { color: msg.startsWith('★') ? 'green' : 'red', wrap: "truncate-end" }, msg))),
                React.createElement(Box, { marginTop: 0, flexDirection: "row", justifyContent: "space-between" },
                    React.createElement(Box, { flexDirection: "row" },
                        React.createElement(Text, { bold: true, color: "yellow" }, "1ST"),
                        React.createElement(Text, { dimColor: true }, ":full odds "),
                        React.createElement(Text, { bold: true, color: "white" }, "2ND"),
                        React.createElement(Text, { dimColor: true }, ":bet back "),
                        React.createElement(Text, { bold: true, color: "gray" }, "3RD"),
                        React.createElement(Text, { dimColor: true }, ":half back")),
                    React.createElement(Text, { dimColor: true }, "\u2190\u2192 Worm  [Enter] Bet")))))));
    };
    // ── REPLAYS tab ────────────────────────────────────────────────────────────
    const renderReplaysTab = () => {
        const REPLAY_WINDOW_SIZE = 12;
        const totalRaces = completedRaces.length;
        const scrollOffset = Math.max(0, Math.min(selectedReplayIdx - Math.floor(REPLAY_WINDOW_SIZE / 2), Math.max(0, totalRaces - REPLAY_WINDOW_SIZE)));
        const visibleRaces = completedRaces.slice(scrollOffset, scrollOffset + REPLAY_WINDOW_SIZE);
        const maxScroll = Math.max(0, totalRaces - REPLAY_WINDOW_SIZE);
        const scrollBarHeight = REPLAY_WINDOW_SIZE;
        const trackHeight = scrollBarHeight - 1;
        let scrollPos = 0;
        if (maxScroll > 0) {
            const pct = scrollOffset / maxScroll;
            scrollPos = Math.round(pct * trackHeight);
        }
        return (React.createElement(Box, { flexDirection: "column", borderStyle: "single", borderColor: "green", paddingX: 1, height: 17, overflow: "hidden" },
            React.createElement(Box, { flexDirection: "row", marginBottom: 0 },
                React.createElement(Box, { width: 12 },
                    React.createElement(Text, { bold: true, dimColor: true }, "TIME")),
                React.createElement(Box, { width: 24 },
                    React.createElement(Text, { bold: true, dimColor: true }, "FIELD")),
                React.createElement(Box, { width: 26 },
                    React.createElement(Text, { bold: true, dimColor: true }, "WINNER")),
                React.createElement(Box, { width: 18 },
                    React.createElement(Text, { bold: true, dimColor: true }, "YOUR BET")),
                React.createElement(Box, { width: 1 })),
            React.createElement(Box, { flexDirection: "row" },
                React.createElement(Box, { flexDirection: "column", flexGrow: 1 }, totalRaces === 0 ? (React.createElement(Text, { dimColor: true, italic: true }, "No completed races yet.")) : (visibleRaces.map((r, vIdx) => {
                    const idx = scrollOffset + vIdx;
                    const isSel = idx === selectedReplayIdx;
                    const betResult = (rc.recentBetResults || []).find(b => b.raceId === r.id);
                    const raceWorms = r.wormIds.map((id) => activeWorms.find(w => w.id === id)).filter(Boolean);
                    const winner = activeWorms.find(w => w.id === r.results[0]);
                    const betWorm = betResult ? activeWorms.find(w => w.id === betResult.wormId) : null;
                    return (React.createElement(Box, { key: r.id, flexDirection: "row" },
                        React.createElement(Box, { width: 12 },
                            React.createElement(Text, { color: isSel ? 'green' : 'gray', bold: isSel },
                                isSel ? '▶ ' : '  ',
                                new Date(r.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))),
                        React.createElement(Box, { width: 24 },
                            React.createElement(Text, { dimColor: true }, raceWorms.map((w) => w.rider).join(' '))),
                        React.createElement(Box, { width: 26 }, winner
                            ? React.createElement(Text, { color: isSel ? 'white' : 'gray' },
                                winner.rider,
                                " ",
                                winner.name.substring(0, 16))
                            : React.createElement(Text, { dimColor: true }, "\u2014")),
                        React.createElement(Box, { width: 18 }, betResult
                            ? React.createElement(Text, { color: betResult.payout > betResult.wager ? 'green' : betResult.payout === betResult.wager ? 'yellow' : 'red', bold: isSel },
                                betWorm?.rider,
                                " ",
                                betNet(betResult))
                            : React.createElement(Text, { dimColor: true }, "\u2014"))));
                }))),
                totalRaces > REPLAY_WINDOW_SIZE && (React.createElement(Box, { flexDirection: "column", marginLeft: 1 }, Array.from({ length: scrollBarHeight }).map((_, i) => (React.createElement(Text, { key: i, color: i === scrollPos ? 'green' : 'gray' }, i === scrollPos ? '█' : '│')))))),
            React.createElement(Box, { marginTop: 1 },
                React.createElement(Text, { dimColor: true },
                    "[Enter] Watch replay   [\u2191\u2193] Navigate   (",
                    totalRaces,
                    " races recorded)"))));
    };
    // ── Root render ────────────────────────────────────────────────────────────
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "WORM_TRACK", decoratedRows: 42, width: 96, borderColor: "green", headerVariant: "menu", footerVariant: "menu", padding: 0 },
            React.createElement(Box, { flexDirection: "column", paddingX: 1 },
                renderTabBar(),
                tab === 'roster' && renderRosterTab(),
                tab === 'betting' && renderBettingTab(),
                tab === 'replays' && renderReplaysTab(),
                React.createElement(Box, { marginTop: 0 },
                    React.createElement(AutoScrollCommentary, { text: commentary, placeholder: tab === 'betting' ? 'Analyzing race odds and worm form...' : 'Switch to [2] BETTING for live companion track commentary.', prefix: face, prefixColor: companion?.shiny ? 'yellow' : 'green', width: 92, visibleLines: 2, borderColor: "gray", dimText: true, italic: true })),
                React.createElement(Box, { marginTop: 0, width: "100%" },
                    React.createElement(Text, { dimColor: true }, [
                        '[1/2/3/Tab] Tabs  [↑↓] Nav',
                        tab === 'betting' ? '  [←→/AD] Worm  [W] Wager  [Enter] Bet' : '',
                        tab === 'replays' ? '  [Enter] Watch' : '',
                        '  [Esc] Exit',
                    ].join(''))))),
        React.createElement(Box, { flexGrow: 1 })));
}
