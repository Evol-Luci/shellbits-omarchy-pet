import React, { useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { GachonBox } from '../components/GachonBox.js';
import { formatSolveTime } from '../../utils/formatTime.js';
import { nextMedal } from './medals.js';
import { describeRunRule } from '../runRewards.js';
import { MEMORY_UNLOCK, SECTOR_CRAWL_UNLOCK, SOLITAIRE_UNLOCK, isUnlocked, unlockHintWithProgress } from '../gameUnlocks.js';
export const GAME_SCORE_KEYS = {
    snack: 'snack', typing: 'typing', dance: 'dance', breakout: 'breakout',
    hangman: 'hangman', simon: 'simon', snake: 'snake', memory: 'memory',
    minesweeper: 'minesweeper', tiles: 'tiles', bitcipher: 'bitcipher',
    mastermind: 'mastermind', sokoban: 'sokoban', battleship: 'battleship',
    bytestack: 'bytestack', sectorcrawl: 'sectorcrawl', solitaire: 'solitaire',
};
export const PLAYDATE_META = {
    label: "🤝 Playdate",
    key: 'playdate',
    configKey: 'playdate',
    implemented: true,
    desc: "Invite up to three of your pets over, share snacks, play tag, tell stories or start a debate. Every visit builds friendships and leaves a memory to look back on.",
    controls: "1-4 Activities  |  Type + Enter Talk  |  Ctrl+U Clear  |  Esc End",
    reward: "200 pts + 3 per line, 50 Bond XP each, and 2 to 6 friendship per visit.",
    unlockCondition: "Unlock: Hatch at least 2 companions",
};
// All 21 games, in the same order as the Omarchy panel's [6] ARCADE tab.
export const ALL_GAMES = [
    // ── Core 5 — always unlocked ─────────────────────────────────────────────
    {
        label: "🍎 Snack Catcher", key: 'snack', configKey: 'snack', implemented: true,
        desc: "Catch falling snacks by moving left and right. Miss one and the run is over! Speed ramps up the longer you last — how many can you grab?",
        controls: "← → or A / D Move  |  Shift Slow  |  P Pause  |  Esc Quit",
        reward: describeRunRule('snack'),
    },
    {
        label: "⌨️ Speed Typer", key: 'typing', configKey: 'typing', implemented: true,
        desc: "Type letters, words, and sentences before the timer bar drains. Mistypes flash red without wiping your progress. Chain hits to build your streak and rack up bonus points.",
        controls: "Type the highlighted character  |  Esc Quit",
        reward: describeRunRule('typing'),
    },
    {
        label: "💃 Dance Party", key: 'dance', configKey: 'dance', implemented: true,
        desc: "Arrows scroll down four rhythm lanes — press the matching key when they reach the [brackets] at the bottom. Chain hits for streaks; you have 3 lives!",
        controls: "← ↓ ↑ → or A S W D Match  |  P Pause  |  Esc Quit",
        reward: describeRunRule('dance'),
    },
    {
        label: "🐛 Worm Racing", key: 'racing', configKey: 'wormtrack', implemented: true,
        desc: "Bet on your favorite worms from the seasonal stable. Background simulations decide the winners. Place a wager to win big payouts!",
        controls: "1/2/3/Tab Tabs  |  ↑↓ Nav  |  ←→/AD Worm  |  W Wager  |  Enter Bet",
        reward: "Bet 100–2,500 pts. 1st pays the odds, 2nd returns your bet, 3rd returns half.",
    },
    {
        label: "🧱 Pet Bash", key: 'breakout', configKey: 'breakout', implemented: true,
        desc: "Bounce the ball using your pet to break blocks! Angle shots off paddle edges and catch falling treats (@) for bonus points.",
        controls: "← → or A / D Move  |  Shift Slow  |  Space Launch  |  P Pause  |  Esc Quit",
        reward: describeRunRule('breakout'),
    },
    // ── Unlockable games ─────────────────────────────────────────────────────
    {
        label: "🔤 Hangman", key: 'hangman', configKey: 'hangman', implemented: true,
        desc: "Guess the hidden word one letter at a time. Seven wrong guesses end the run. Solved words add up over time.",
        controls: "A–Z Guess letter  |  Esc Quit",
        reward: describeRunRule('hangman'),
        unlockCondition: "Unlock: Silver on Snack Catcher, Speed Typer, Dance Party & Pet Bash + 50 worm bets (Arcade Master)",
    },
    {
        label: "🐍 Snake", key: 'snake', configKey: 'snake', implemented: true,
        desc: "Guide your companion through a grid, eating snacks to grow longer. Don't hit the walls or your own tail — the longer you survive, the higher your score!",
        controls: "↑ ↓ ← → or W A S D Steer  |  P Pause  |  Esc Quit",
        reward: describeRunRule('snake'),
        unlockCondition: "Unlock: Snack Catcher Silver (25 catches)",
    },
    {
        label: "🃏 Memory Match", key: 'memory', configKey: 'memory', implemented: true,
        desc: "Flip tiles to find matching pairs of companion faces. The board resets each round with fresh tiles. How sharp is your memory?",
        controls: "↑ ↓ ← → or W A S D Move  |  Space / Enter Flip  |  Esc Quit",
        reward: describeRunRule('memory'),
        unlockCondition: `Unlock: ${MEMORY_UNLOCK}`,
    },
    {
        label: "🃏 Blackjack", key: 'blackjack', configKey: 'blackjack', implemented: true,
        desc: "Play cards against the house using your global points as currency. Hit, stand, or double down — beat the dealer without going over 21.",
        controls: "↑↓/Shift Wager  M Max  |  H Hit  S Stand  D Double  |  Space/Enter Deal",
        reward: "Wager 15–500 pts. A win pays 1:1, a blackjack 3:2.",
        unlockCondition: "Unlock: Place 10 worm race bets (WormTrack Bronze)",
    },
    {
        label: "💣 Minesweeper", key: 'minesweeper', configKey: 'minesweeper', implemented: true,
        desc: "Reveal tiles on a grid without detonating mines. Use number clues to flag danger zones, and press Reveal on satisfied numbers to quick-clear neighbors!",
        controls: "↑↓←→ / WASD Move  |  Space/Enter Reveal/Chord  |  F Flag  |  Esc Quit",
        reward: describeRunRule('minesweeper'),
        unlockCondition: "Unlock: Pet Bash Silver (score 800)",
    },
    {
        label: "🔢 2048", key: 'tiles', configKey: 'tiles', implemented: true,
        desc: "Slide numbered tiles to merge matching pairs. Combine tiles to reach 2048 — or higher. Simple rules, deep strategy.",
        controls: "↑ ↓ ← → or W A S D Slide tiles  |  Esc Quit",
        reward: describeRunRule('tiles'),
        unlockCondition: "Unlock: Snack Catcher Bronze (10 catches)",
    },
    {
        label: "🔐 BitCipher", key: 'bitcipher', configKey: 'bitcipher', implemented: true,
        desc: "Decrypt a hidden 5-letter word in 6 tries. Solid green double-box = right letter, right spot. Yellow single-box = right letter, wrong spot. Solved ciphers add up over time.",
        controls: "A–Z Type  |  Backspace Delete  |  Enter Submit  |  Esc Quit",
        reward: describeRunRule('bitcipher'),
        unlockCondition: "Unlock: Speed Typer Silver (score 20)",
    },
    {
        label: "🎯 Sigil Cracker", key: 'mastermind', configKey: 'mastermind', implemented: true,
        desc: "Crack a hidden sequence of symbols in limited attempts. Black pegs mean right position, white pegs mean right symbol wrong place. Logic is your weapon.",
        controls: "1–6 Pick symbol  |  ←→/AD Slot  ↑↓/WS Cycle  |  Enter Submit  |  Esc Quit",
        reward: describeRunRule('mastermind'),
        unlockCondition: "Unlock: Reach Bond Level 10 with any companion",
    },
    {
        label: "🎵 Parrot Protocol", key: 'simon', configKey: 'simon', implemented: true,
        desc: "Watch a growing sequence of symbols and repeat it back. Each round adds one more step — how long can your memory hold?",
        controls: "↑ ↓ ← → or W A S D Repeat  |  Esc Quit",
        reward: describeRunRule('simon'),
        unlockCondition: "Unlock: Dance Party Silver (score 15)",
    },
    {
        label: "📦 Cargo Kernel", key: 'sokoban', configKey: 'sokoban', implemented: true,
        desc: "Push boxes onto target squares without getting them stuck. Every puzzle is solvable and open from the start, so skip any that stumps you and come back later.",
        controls: "↑↓←→ / WASD Push  |  U Undo  |  R Restart  |  N Skip  |  L Puzzles  |  Esc Quit",
        reward: describeRunRule('sokoban'),
        unlockCondition: "Unlock: Arcade Master title",
    },
    {
        label: "🚢 Packet Armada", key: 'battleship', configKey: 'battleship', implemented: true,
        desc: "Pick a square and fire to sink the enemy ships before they sink yours. Your pet cheers every hit.",
        controls: "↑↓←→ / WASD Aim  |  Space / Enter Fire  |  Esc Quit",
        reward: describeRunRule('battleship'),
        unlockCondition: "Unlock: Place 50 worm race bets (WormTrack Silver)",
    },
    {
        label: "🎰 Slot Machine", key: 'slots', configKey: 'slots', implemented: true,
        desc: "Pull the lever and hope the reels align. Wager your points for a chance at a jackpot. Lady luck decides the rest.",
        controls: "Enter/Space Spin  |  ↑↓/Shift Wager  M Max  |  Esc Quit",
        reward: "Wager 15–500 pts. Any pair pays 2x, triples pay 4x to 50x.",
        unlockCondition: "Unlock: Reach Tycoon wealth title (100k lifetime pts)",
    },
    {
        label: "🧱 ByteStack", key: 'bytestack', configKey: 'bytestack', implemented: true,
        desc: "Sort fragmented data blocks to help your companion maintain the terminal database. Clear lines to score points and help your Co-Processor.",
        controls: "←→/AD Move  ↑/W/X Spin  Z CCW  ↓/S Soft  Space Drop  C Hold  P Pause",
        reward: `${describeRunRule('bytestack')} Lines also give Bond XP.`,
        unlockCondition: "Unlock: Purchase Arcade Expansion Pack from Shop OR have 2 companions reach Bond Level 8",
    },
    {
        label: "🧭 Sector Crawl", key: 'sectorcrawl', configKey: 'sectorcrawl', implemented: true,
        desc: "Take your pet into a broken memory sector. Walk into an enemy and a battle begins: attack, use skills, guard or run. Three Acts, three bosses, and a beacon if you want out. Close the window any time: the run waits for you.",
        controls: "↑↓←→ / WASD Move, Fight  |  . Wait  F Scan  I Heal  G EMP  B Blink  E Use  X Look  |  Esc Menu",
        reward: describeRunRule('sectorcrawl'),
        unlockCondition: `Unlock: ${SECTOR_CRAWL_UNLOCK}`,
    },
    {
        label: "🎴 Solitaire", key: 'solitaire', configKey: 'solitaire', implemented: true,
        desc: "The classic card game, with the mouse or the number keys: 5 2 moves cards from column 5 to column 2. Every deal can be won, undo and hints are free, and a deal waits for you when you close the window.",
        controls: "1-7 or Mouse Pick, Drop  |  E Draw  T Waste  F Home  U Undo  H Hint  |  Esc Menu",
        reward: describeRunRule('solitaire'),
        unlockCondition: `Unlock: ${SOLITAIRE_UNLOCK}`,
    },
    PLAYDATE_META,
];
export function getGameMeta(key) {
    if (key === 'playdate')
        return PLAYDATE_META;
    return ALL_GAMES.find(g => g.key === key);
}
export function GameSelection({ onSelect, onCancel }) {
    const [selected, setSelected] = useState(0);
    const [lockedMsg, setLockedMsg] = useState('');
    const config = getGlobalConfig();
    const isOpen = (game) => isUnlocked(game.key, game.configKey, config);
    const unlockText = (game) => unlockHintWithProgress(game.key, game.unlockCondition ?? 'Keep playing to unlock!', config);
    const highScores = config.highScores || {};
    const highScoreTimes = config.highScoreTimes || {};
    const total = ALL_GAMES.length;
    // The 22-row bordered pane holds 19 games and one row that says how many are out of sight.
    const LIST_HEIGHT = 19;
    const scrollOffset = Math.max(0, Math.min(selected - Math.floor(LIST_HEIGHT / 2), Math.max(0, total - LIST_HEIGHT)));
    const below = total - scrollOffset - LIST_HEIGHT;
    useInput((input, key) => {
        const lower = input.toLowerCase();
        if (key.upArrow || lower === 'w' || lower === 'k') {
            setSelected(s => (s - 1 + total) % total);
            setLockedMsg('');
        }
        if (key.downArrow || lower === 's' || lower === 'j') {
            setSelected(s => (s + 1) % total);
            setLockedMsg('');
        }
        if (key.pageUp) {
            setSelected(s => Math.max(0, s - 5));
            setLockedMsg('');
        }
        if (key.pageDown) {
            setSelected(s => Math.min(total - 1, s + 5));
            setLockedMsg('');
        }
        if (key.escape && !key.isRepeat) {
            onCancel();
            return;
        }
        if ((key.return || input === ' ') && !key.isRepeat) {
            const game = ALL_GAMES[selected];
            if (!isOpen(game)) {
                setLockedMsg(`🔒 ${unlockText(game)}`);
                return;
            }
            if (!game.implemented) {
                setLockedMsg('🚧 Coming soon! Check back after the next update.');
                return;
            }
            onSelect(game.key);
        }
    });
    const current = ALL_GAMES[selected];
    const currentOpen = isOpen(current);
    const bestScore = highScores[GAME_SCORE_KEYS[current.key] ?? ''];
    const goalKey = GAME_SCORE_KEYS[current.key] ?? current.key;
    const goal = nextMedal(goalKey, highScores[goalKey]);
    const bestTime = highScoreTimes[GAME_SCORE_KEYS[current.key] ?? ''];
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1, alignItems: "center" },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "COGNITIVE_SIM_EXE", width: 94, padding: 0, borderColor: "cyan", headerVariant: "menu", footerVariant: "menu" },
            React.createElement(Box, { flexDirection: "row", marginTop: 0 },
                React.createElement(Box, { flexDirection: "column", width: 40, height: 22, flexShrink: 0, borderStyle: "round", borderColor: "cyan", paddingX: 1, overflow: "hidden" },
                    ALL_GAMES.slice(scrollOffset, scrollOffset + LIST_HEIGHT).map((g, vi) => {
                        const i = scrollOffset + vi;
                        const unlocked = isOpen(g);
                        const score = highScores[GAME_SCORE_KEYS[g.key] ?? ''];
                        const time = highScoreTimes[GAME_SCORE_KEYS[g.key] ?? ''];
                        const isSelected = i === selected;
                        return (React.createElement(Box, { key: i, width: "100%", flexDirection: "row", justifyContent: "space-between", flexShrink: 0 },
                            React.createElement(Text, { color: isSelected ? 'cyan' : unlocked ? 'white' : 'gray' }, `${isSelected ? '▶' : ' '} ${g.label.substring(g.label.indexOf(' ') + 1)}`),
                            React.createElement(Text, { color: isSelected ? 'cyan' : unlocked ? 'white' : 'gray' }, unlocked ? (score !== undefined ? (time ? `${score} · ${formatSolveTime(time)}` : String(score)) : '') : '[locked]')));
                    }),
                    React.createElement(Text, { dimColor: true }, [
                        scrollOffset > 0 && `▲ ${scrollOffset} above`,
                        below > 0 && `▼ ${below} more`,
                    ].filter(Boolean).map(note => `  ${note}`).join(''))),
                React.createElement(Box, { flexDirection: "column", marginLeft: 2, width: 50, height: 22, borderStyle: "round", borderColor: currentOpen ? 'gray' : 'red', paddingX: 1, overflow: "hidden" },
                    React.createElement(Text, { bold: true, color: currentOpen ? 'cyan' : 'red' },
                        current.label.substring(current.label.indexOf(' ') + 1),
                        currentOpen && !current.implemented ? '  🚧' : ''),
                    bestScore !== undefined && currentOpen && !['racing', 'blackjack', 'slots'].includes(current.key) && (React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { color: "yellow" }, "\uD83C\uDFC6 Best score: "),
                        React.createElement(Text, { color: "white" }, bestScore),
                        bestTime ? React.createElement(Text, { color: "yellow" }, '  ⏱ Best time: ') : null,
                        bestTime ? React.createElement(Text, { color: "white" }, formatSolveTime(bestTime)) : null)),
                    currentOpen && current.key === 'racing' && (React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { color: "yellow" }, "\uD83C\uDFC6 Lifetime Net: "),
                        React.createElement(Text, { color: (config.totalBetWinnings || 0) - (config.totalWormTrackWagered || 0) >= 0 ? 'green' : 'red' },
                            ((config.totalBetWinnings || 0) - (config.totalWormTrackWagered || 0)) >= 0 ? '+' : '',
                            (config.totalBetWinnings || 0) - (config.totalWormTrackWagered || 0),
                            " pts"))),
                    currentOpen && current.key === 'blackjack' && (React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { color: "yellow" }, "\uD83C\uDFC6 Lifetime Net: "),
                        React.createElement(Text, { color: (config.totalBlackjackWon || 0) - (config.totalBlackjackWagered || 0) >= 0 ? 'green' : 'red' },
                            ((config.totalBlackjackWon || 0) - (config.totalBlackjackWagered || 0)) >= 0 ? '+' : '',
                            (config.totalBlackjackWon || 0) - (config.totalBlackjackWagered || 0),
                            " pts"))),
                    currentOpen && current.key === 'slots' && (React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { color: "yellow" }, "\uD83C\uDFC6 Lifetime Net: "),
                        React.createElement(Text, { color: (config.totalSlotsWon || 0) - (config.totalSlotsWagered || 0) >= 0 ? 'green' : 'red' },
                            ((config.totalSlotsWon || 0) - (config.totalSlotsWagered || 0)) >= 0 ? '+' : '',
                            (config.totalSlotsWon || 0) - (config.totalSlotsWagered || 0),
                            " pts"))),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { dimColor: !currentOpen }, current.desc)),
                    currentOpen ? (React.createElement(React.Fragment, null,
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "CONTROLS"),
                            React.createElement(Text, { dimColor: true }, current.controls)),
                        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                            React.createElement(Text, { bold: true, dimColor: true }, "REWARDS"),
                            React.createElement(Text, { dimColor: true }, current.reward),
                            goal && (React.createElement(Text, null,
                                "Next: ",
                                goal.left.toLocaleString('en-US'),
                                " more for ",
                                React.createElement(Text, { color: "cyan" }, goal.name),
                                " (",
                                goal.prize,
                                ")"))))) : (React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                        React.createElement(Text, { color: "yellow", bold: true }, "LOCKED"),
                        React.createElement(Text, { dimColor: true }, unlockText(current)))),
                    lockedMsg !== '' && (React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { color: "yellow" }, lockedMsg))))),
            React.createElement(Box, { justifyContent: "space-between", marginTop: 0 },
                React.createElement(Text, { dimColor: true }, "[\u2191\u2193/WS] Select"),
                React.createElement(Text, { dimColor: true }, "[Enter/Space] Play  [Esc] Exit"))),
        React.createElement(Box, { flexGrow: 1 })));
}
