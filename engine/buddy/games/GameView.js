import React, { useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { useAppState, useSetAppState } from '../../state/AppState.js';
import { SnackCatcher } from './SnackCatcher.js';
import { TypingGame } from './TypingGame.js';
import { DanceParty } from './DanceParty.js';
import { WormTrack } from './WormTrack.js';
import { BreakOut } from './BreakOut.js';
import { HangmanGame } from './HangmanGame.js';
import { ParrotProtocol } from './ParrotProtocol.js';
import { BlackjackGame } from './BlackjackGame.js';
import { SnakeGame } from './SnakeGame.js';
import { MemoryMatch } from './MemoryMatch.js';
import { MinesweeperGame } from './MinesweeperGame.js';
import { TilesGame } from './TilesGame.js';
import { BitCipherGame } from './BitCipherGame.js';
import { SigilCrackerGame } from './SigilCrackerGame.js';
import { SokobanGame } from './SokobanGame.js';
import { PacketArmadaGame } from './PacketArmadaGame.js';
import { SlotMachine } from './SlotMachine.js';
import { ByteStack } from './ByteStack.js';
import { SectorCrawl } from './SectorCrawl.js';
import { Solitaire } from './Solitaire.js';
import { PlaydateGame } from './PlaydateGame.js';
import { GameSelection, GAME_SCORE_KEYS, getGameMeta } from './GameSelection.js';
import { GachonBox } from '../components/GachonBox.js';
import { getGlobalConfig } from '../../utils/config.js';
function GameStartGate({ gameKey, onStart, onCancel, }) {
    const meta = getGameMeta(gameKey);
    const config = getGlobalConfig();
    const scoreKey = GAME_SCORE_KEYS[gameKey];
    const bestScore = scoreKey ? config.highScores?.[scoreKey] : undefined;
    const rawLabel = meta?.label ?? gameKey.toUpperCase();
    const spaceIdx = rawLabel.indexOf(' ');
    const displayTitle = spaceIdx >= 0 ? rawLabel.slice(spaceIdx + 1) : rawLabel;
    const exeTitle = displayTitle.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    useInput((input, key) => {
        if (input === ' ' || key.return) {
            onStart();
            return;
        }
        if (key.escape) {
            onCancel();
        }
    }, { ignoreRepeats: true });
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: exeTitle, width: 86, borderColor: "cyan", headerVariant: "game", footerVariant: "game", padding: 0 },
            React.createElement(Box, { flexDirection: "column", alignItems: "center", paddingX: 2, paddingY: 1 },
                React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "cyan", paddingX: 3, paddingY: 1, width: 76 },
                    React.createElement(Box, { justifyContent: "space-between", width: "100%" },
                        React.createElement(Text, { bold: true, color: "cyan" }, rawLabel),
                        bestScore !== undefined && (React.createElement(Text, { color: "yellow", bold: true },
                            "\uD83C\uDFC6 Best: ",
                            bestScore))),
                    meta?.desc && (React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { color: "white" }, meta.desc))),
                    meta?.controls && (React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "cyan" }, "CONTROLS"),
                        React.createElement(Text, { dimColor: true }, meta.controls))),
                    meta?.reward && (React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "yellow" }, "REWARDS"),
                        React.createElement(Text, { dimColor: true }, meta.reward)))),
                React.createElement(Box, { marginTop: 1, flexDirection: "column", alignItems: "center", borderStyle: "single", borderColor: "yellow", paddingX: 4, paddingY: 0 },
                    React.createElement(Text, { bold: true, color: "cyan" }, "Press [Space] or [Enter] to initialize!"),
                    React.createElement(Text, { dimColor: true }, "[Esc] Return to Arcade Menu")))),
        React.createElement(Box, { flexGrow: 1 })));
}
const OWN_FRONT_DOOR = new Set(['racing', 'snack', 'sectorcrawl', 'solitaire']);
export function GameView({ onEnd, onCancel, onMilestone, onSettled, runNonce = 0 }) {
    const activeGame = useAppState(s => s.activeGame);
    const setAppState = useSetAppState();
    const [startedToken, setStartedToken] = useState(null);
    // Every game except Worm Racing ('racing') requires an explicit button press to begin.
    // Snack Catcher has its own ready gate inside its playfield, Sector Crawl and Solitaire their own lobby.
    const currentToken = activeGame ? `${activeGame}:${runNonce}` : null;
    if (activeGame && !OWN_FRONT_DOOR.has(activeGame) && startedToken !== currentToken) {
        return (React.createElement(GameStartGate, { gameKey: activeGame, onStart: () => setStartedToken(currentToken), onCancel: onCancel }));
    }
    if (activeGame === 'snack')
        return React.createElement(SnackCatcher, { key: currentToken, onEnd: onEnd, onCancel: onCancel, onMilestone: onMilestone });
    if (activeGame === 'typing')
        return React.createElement(TypingGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'dance')
        return React.createElement(DanceParty, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'racing')
        return React.createElement(WormTrack, { key: currentToken, onEnd: onEnd });
    if (activeGame === 'breakout')
        return React.createElement(BreakOut, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'hangman')
        return React.createElement(HangmanGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'simon')
        return React.createElement(ParrotProtocol, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'blackjack')
        return React.createElement(BlackjackGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'snake')
        return React.createElement(SnakeGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'memory')
        return React.createElement(MemoryMatch, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'minesweeper')
        return React.createElement(MinesweeperGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'tiles')
        return React.createElement(TilesGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'bitcipher')
        return React.createElement(BitCipherGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'mastermind')
        return React.createElement(SigilCrackerGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'sokoban')
        return React.createElement(SokobanGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'battleship')
        return React.createElement(PacketArmadaGame, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'slots')
        return React.createElement(SlotMachine, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'bytestack')
        return React.createElement(ByteStack, { key: currentToken, onEnd: onEnd, onMilestone: onMilestone });
    if (activeGame === 'sectorcrawl')
        return React.createElement(SectorCrawl, { key: currentToken, onExit: onCancel, onSettled: onSettled });
    if (activeGame === 'solitaire') {
        const { controls = '', reward = '' } = getGameMeta('solitaire') ?? {};
        return React.createElement(Solitaire, { key: currentToken, onEnd: onEnd, onCancel: onCancel, onMilestone: onMilestone, onSettled: onSettled, controls: controls, reward: reward });
    }
    if (activeGame === 'playdate')
        return React.createElement(PlaydateGame, { key: currentToken, onDone: onCancel });
    // Selecting a game goes straight to its start gate (or straight into
    // Worm Racing / Snack Catcher): no fake loading splash, no timers to leak.
    return React.createElement(GameSelection, { onCancel: onCancel, onSelect: (game) => {
            setAppState((prev) => ({ ...prev, activeGame: game }));
        } });
}
