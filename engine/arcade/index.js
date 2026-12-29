import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import React, { useEffect, useRef, useState } from '../vendor/react.js';
import { render } from '../vendor/ink.js';
import { Box, Text, useApp, useInput } from '../ink.js';
import { enableEnhancedKeyboard, disableEnhancedKeyboard } from '../utils/keyboard.js';
import { nextMedal } from '../buddy/games/medals.js';
import { RUN_RULES, runPayout } from '../buddy/runRewards.js';
import { formatSolveTime } from '../utils/formatTime.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
/** Width of the next-award bar on the end screen. */
const MEDAL_BAR = 40;
const VALID_GAMES = new Set([
    'snack',
    'typing',
    'dance',
    'racing',
    'breakout',
    'hangman',
    'simon',
    'blackjack',
    'snake',
    'memory',
    'minesweeper',
    'tiles',
    'bitcipher',
    'mastermind',
    'sokoban',
    'battleship',
    'slots',
    'bytestack',
    'sectorcrawl',
    'solitaire',
    'playdate',
]);
function normalizeGameId(raw) {
    const trimmed = raw.trim();
    const mapped = (trimmed === 'wordle' ? 'bitcipher' : trimmed);
    return VALID_GAMES.has(mapped) ? mapped : undefined;
}
function parseGameArg(argv) {
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--game' && i + 1 < argv.length) {
            const candidate = normalizeGameId(argv[i + 1]);
            if (candidate)
                return candidate;
        }
        else if (arg.startsWith('--game=')) {
            const candidate = normalizeGameId(arg.slice('--game='.length));
            if (candidate)
                return candidate;
        }
    }
    return undefined;
}
async function notifyDaemonExit() {
    const port = process.env.SHELLBITS_PORT || '40440';
    try {
        await fetch(`http://127.0.0.1:${port}/api/arcade/notify-exit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
            signal: AbortSignal.timeout(1000),
        });
    }
    catch {
        // Best-effort: daemon might not be running
    }
}
function reopenOmarchyArcadePanel() {
    if (process.env.SHELLBITS_NO_REOPEN_PANEL === '1')
        return;
    try {
        const child = spawn('omarchy-shell', ['io.github.evol-luci.shellbits', 'openPanel'], {
            detached: true,
            stdio: 'ignore',
        });
        child.on('error', () => { });
        child.unref();
    }
    catch {
        // Best-effort: ignore if omarchy-shell is unavailable (e.g. unit tests)
    }
}
async function main() {
    // Pin static asset and user data directories BEFORE dynamically importing
    // GameView / BitCipherGame / SokobanGame (which resolve paths at module load time).
    if (!process.env.BUDDY_APP_DIR) {
        process.env.BUDDY_APP_DIR = REPO_ROOT;
    }
    if (!process.env.BUDDY_DATA_DIR) {
        process.env.SHELLBITS_USE_USER_DATA = '1';
        process.env.BUDDY_DATA_DIR = path.join(os.homedir(), '.config', 'buddy-desktop-widget');
    }
    const [{ initConfig, getGlobalConfig }, { initRacingConfig, autoResolveRaces }, { setThemeConfigGetter }, { AppStateProvider, useAppState, useSetAppState }, { GameView }, { GAME_SCORE_KEYS, getGameMeta }, { GachonBox }, { playBuddy }, { getCompanion }, { getPetContext, savePetContext }, { awardSocialMilestones }, { ArcadeViewport, MIN_STAGE }, { PetPose }, { isUnlocked },] = await Promise.all([
        import('../utils/config.js'),
        import('../utils/racing.js'),
        import('../buddy/theme/palette.js'),
        import('../state/AppState.js'),
        import('../buddy/games/GameView.js'),
        import('../buddy/games/GameSelection.js'),
        import('../buddy/components/GachonBox.js'),
        import('../buddy/rewards.js'),
        import('../buddy/roster.js'),
        import('../utils/pet-context.js'),
        import('../buddy/achievements.js'),
        import('../buddy/components/ArcadeViewport.js'),
        import('../buddy/components/PetPanel.js'),
        import('../buddy/gameUnlocks.js'),
    ]);
    await initConfig();
    setThemeConfigGetter(getGlobalConfig);
    const cfg = getGlobalConfig();
    initRacingConfig(cfg);
    autoResolveRaces().catch(() => { });
    const requestedGame = parseGameArg(process.argv.slice(2));
    const canLaunchRequested = requestedGame !== undefined
        && isUnlocked(requestedGame, getGameMeta(requestedGame)?.configKey ?? requestedGame, cfg);
    const initialActiveGame = canLaunchRequested ? requestedGame : undefined;
    // The menu and these games are wider than a single game board.
    const WIDE_STAGE = { columns: 98, rows: 34 };
    const WIDE_GAMES = new Set(['racing', 'sectorcrawl', 'solitaire']);
    function GameOverScreen({ summary, onPlayAgain, onReturnToMenu, }) {
        const [inputReady, setInputReady] = useState(false);
        // Brief cooldown prevents a held movement/typing key at the moment of death
        // from immediately dismissing the Game Over screen before the player sees it.
        useEffect(() => {
            const t = setTimeout(() => setInputReady(true), 450);
            return () => clearTimeout(t);
        }, []);
        useInput((input, key) => {
            if (!inputReady || key.isRepeat || key.isRelease)
                return;
            if (input === 'r' || input === 'R') {
                onPlayAgain();
                return;
            }
            onReturnToMenu();
        }, { ignoreRepeats: true });
        const borderColor = summary.newHighScore ? 'yellow' : (summary.success ? 'green' : 'red');
        const headingText = summary.newHighScore
            ? '★ GAME OVER — NEW HIGH SCORE! ★'
            : (summary.success ? '[ SIMULATION COMPLETE ]' : '[ GAME OVER ]');
        const headingColor = summary.newHighScore ? 'yellow' : (summary.success ? 'green' : 'red');
        const rewardLines = summary.rewardMsg
            ? summary.rewardMsg.split('\n').map(l => l.trim()).filter(Boolean)
            : [];
        let extraStatLine = '';
        if (summary.runText) {
            extraStatLine = `This run: ${summary.runText}`;
        }
        else if (summary.raceCtx && summary.raceCtx.score !== undefined && summary.raceCtx.result !== 'no_bet' && summary.raceCtx.result !== 'bytestack') {
            const prefix = summary.raceCtx.result === 'win' ? '+' : '-';
            extraStatLine = `Session Net: ${prefix}${summary.raceCtx.score} pts`;
        }
        const milestoneDisplay = summary.milestoneMsg.length > 116
            ? `${summary.milestoneMsg.slice(0, 113)}...`
            : summary.milestoneMsg;
        const medalKey = GAME_SCORE_KEYS[summary.gameKey] ?? summary.gameKey;
        const medal = nextMedal(medalKey, getGlobalConfig().highScores?.[medalKey]);
        const medalCells = medal ? Math.min(MEDAL_BAR - 1, Math.round(medal.progress * MEDAL_BAR)) : 0;
        const delighted = summary.newHighScore || summary.success;
        const bestLine = summary.bestScore === undefined
            ? ''
            : `${summary.lifetimeTotal ? 'Total so far' : 'Best'}: ${summary.bestScore.toLocaleString('en-US')}${summary.bestTimeMs ? `   Best time: ${formatSolveTime(summary.bestTimeMs)}` : ''}`;
        return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
            React.createElement(Box, { flexGrow: 1 }),
            React.createElement(GachonBox, { title: "SIMULATION_TERMINATED", width: 86, borderColor: borderColor, headerVariant: "game", footerVariant: "game", padding: 0 },
                React.createElement(Box, { flexDirection: "column", alignItems: "center", paddingX: 2, paddingY: 1 },
                    React.createElement(Text, { bold: true, color: headingColor }, headingText),
                    React.createElement(Text, { bold: true, color: "cyan" }, summary.gameLabel),
                    React.createElement(Box, { marginTop: 1, borderStyle: "round", borderColor: borderColor, paddingX: 2, width: 76 },
                        React.createElement(Box, { width: 18, flexShrink: 0, justifyContent: "center", alignItems: "center" },
                            React.createElement(PetPose, { reaction: delighted ? 'won' : 'lost', line: summary.newHighScore ? 'A new best!' : delighted ? 'We did it!' : 'Good try!' })),
                        React.createElement(Box, { flexDirection: "column", marginLeft: 2, flexGrow: 1, flexShrink: 1, justifyContent: "center" },
                            extraStatLine !== '' && React.createElement(Text, { bold: true, color: "yellow" }, extraStatLine),
                            bestLine !== '' && React.createElement(Text, null, bestLine),
                            rewardLines.slice(0, 2).map((line, i) => (React.createElement(Text, { key: i, color: summary.success ? 'green' : 'white', wrap: "truncate-end" }, line))),
                            React.createElement(Text, { dimColor: true },
                                "You have ",
                                summary.globalPoints.toLocaleString('en-US'),
                                " pts"))),
                    milestoneDisplay !== '' && (React.createElement(Box, { marginTop: 1, width: 76, justifyContent: "center" },
                        React.createElement(Text, { bold: true, color: "yellow" }, milestoneDisplay))),
                    medal && (React.createElement(Box, { marginTop: 1, flexDirection: "column", alignItems: "center" },
                        React.createElement(Text, null,
                            medal.left.toLocaleString('en-US'),
                            " more for ",
                            React.createElement(Text, { bold: true, color: "cyan" }, medal.name),
                            " (",
                            medal.prize,
                            ")"),
                        React.createElement(Text, { color: "cyan" },
                            '█'.repeat(medalCells),
                            React.createElement(Text, { color: "gray" }, '░'.repeat(MEDAL_BAR - medalCells))))),
                    React.createElement(Box, { marginTop: 1, flexDirection: "column", alignItems: "center", borderStyle: "single", borderColor: inputReady ? 'cyan' : 'gray', paddingX: 4, paddingY: 0 }, inputReady ? (React.createElement(React.Fragment, null,
                        React.createElement(Text, { bold: true, color: "cyan" }, "Press any key to go back"),
                        React.createElement(Text, { dimColor: true }, "[R] Play Again"))) : (React.createElement(Text, { dimColor: true }, "One moment..."))))),
            React.createElement(Box, { flexGrow: 1 })));
    }
    function ArcadeApp() {
        const { exit } = useApp();
        const activeGame = useAppState(s => s.activeGame);
        const setAppState = useSetAppState();
        const [lastBanner, setLastBanner] = useState('');
        const [gameOverSummary, setGameOverSummary] = useState(null);
        const [runNonce, setRunNonce] = useState(0);
        const lastBannerRef = useRef('');
        const sessionEndedRef = useRef(false);
        const returnToArcadeMenu = () => {
            if (initialActiveGame) {
                notifyDaemonExit().finally(() => {
                    reopenOmarchyArcadePanel();
                    exit();
                });
            }
            else {
                // Playdates settle on their own screen, so tell the panel here too
                notifyDaemonExit().catch(() => { });
                sessionEndedRef.current = false;
                lastBannerRef.current = '';
                setLastBanner('');
                setGameOverSummary(null);
                setAppState((prev) => ({ ...prev, activeGame: undefined }));
            }
        };
        const playAgain = () => {
            sessionEndedRef.current = false;
            lastBannerRef.current = '';
            setLastBanner('');
            setGameOverSummary(null);
            setRunNonce(n => n + 1);
        };
        if (gameOverSummary) {
            return (React.createElement(ArcadeViewport, null,
                React.createElement(GameOverScreen, { summary: gameOverSummary, onPlayAgain: playAgain, onReturnToMenu: returnToArcadeMenu })));
        }
        // The milestone banner takes one row off the stage so the frame below it
        // still fits the window instead of pushing its last row off-screen.
        return (React.createElement(Box, { flexDirection: "column" },
            lastBanner ? (React.createElement(Box, { justifyContent: "center", height: 1, overflow: "hidden" },
                React.createElement(Text, { color: "yellow", bold: true, wrap: "truncate-end" }, lastBanner))) : null,
            React.createElement(ArcadeViewport, { reservedRows: lastBanner ? 1 : 0, min: !activeGame || WIDE_GAMES.has(activeGame) ? WIDE_STAGE : MIN_STAGE },
                React.createElement(GameView, { runNonce: runNonce, onCancel: () => {
                        returnToArcadeMenu();
                    }, onSettled: () => { notifyDaemonExit().catch(() => { }); }, onMilestone: (msg) => {
                        if (msg) {
                            lastBannerRef.current = lastBannerRef.current
                                ? `${lastBannerRef.current} | ${msg}`
                                : msg;
                            setLastBanner(msg);
                        }
                    }, onEnd: (success, newHighScore, raceCtx, runScore) => {
                        if (sessionEndedRef.current)
                            return;
                        sessionEndedRef.current = true;
                        const currentGame = activeGame || initialActiveGame || 'snack';
                        const buddy = getCompanion();
                        if (buddy?.id) {
                            const pctx = getPetContext(buddy.id);
                            pctx.lastPlayed = Date.now();
                            pctx.lastInteraction = Date.now();
                            savePetContext(pctx);
                        }
                        let rewardMsg = '';
                        let rewardMilestone = '';
                        const run = { game: currentGame, score: runScore ?? 0, finished: success, newHighScore };
                        let goodRun = success;
                        if (!raceCtx || raceCtx.result === 'bytestack') {
                            const res = playBuddy(run);
                            rewardMsg = res.msg;
                            goodRun = res.success;
                            if (res.milestone)
                                rewardMilestone = res.milestone;
                        }
                        rewardMilestone = [rewardMilestone, awardSocialMilestones()].filter(Boolean).join(' ');
                        // Sync scores/points immediately to the live daemon even while Game Over stays open.
                        notifyDaemonExit().catch(() => { });
                        // Worm Racing is a betting/replay hub rather than a game-over arcade run.
                        if (currentGame === 'racing') {
                            returnToArcadeMenu();
                            return;
                        }
                        const freshCfg = getGlobalConfig();
                        const meta = getGameMeta(currentGame);
                        const scoreKey = GAME_SCORE_KEYS[currentGame];
                        const bestScore = scoreKey ? freshCfg.highScores?.[scoreKey] : undefined;
                        const bestTimeMs = scoreKey ? freshCfg.highScoreTimes?.[scoreKey] : undefined;
                        const combinedMilestone = [lastBannerRef.current, rewardMilestone]
                            .map(s => s.trim())
                            .filter(Boolean)
                            .join(' | ');
                        setGameOverSummary({
                            gameKey: currentGame,
                            gameLabel: meta?.label ?? currentGame.toUpperCase(),
                            success: goodRun,
                            newHighScore: Boolean(newHighScore) && !RUN_RULES[currentGame]?.lifetime,
                            runText: runPayout(run).scoreText,
                            lifetimeTotal: Boolean(RUN_RULES[currentGame]?.lifetime),
                            bestScore,
                            bestTimeMs,
                            rewardMsg,
                            milestoneMsg: combinedMilestone,
                            globalPoints: freshCfg.globalPoints || 0,
                            raceCtx,
                        });
                    } }))));
    }
    let exiting = false;
    const cleanupAndExit = async () => {
        if (exiting)
            return;
        exiting = true;
        disableEnhancedKeyboard();
        await notifyDaemonExit();
    };
    enableEnhancedKeyboard();
    const instance = render(React.createElement(AppStateProvider, { initialState: { activeGame: initialActiveGame, isPlaying: true } },
        React.createElement(ArcadeApp, null)), { exitOnCtrlC: true });
    const handleSignal = async () => {
        instance.unmount();
        await cleanupAndExit();
        process.exit(0);
    };
    process.on('SIGINT', handleSignal);
    process.on('SIGTERM', handleSignal);
    await instance.waitUntilExit();
    await cleanupAndExit();
    process.exit(0);
}
main().catch((err) => {
    console.error('[Arcade] Fatal error:', err);
    process.exit(1);
});
