import { givePoints } from './points.js';
import { hasMemoryUptime } from './gameUnlocks.js';
import { collectedPets } from './meadow.js';
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { isSolitaireUnlocked } from './gameUnlocks.js';
import { AGE_EYES_BASIC, AGE_EYES_SPECIALTY, AGE_EYES_MOTH, AGE_EYES_SHINY, BASH_TITLE, PARROT_TITLE, SHOP_HATS } from './types.js';
import { BASIC_POOL, SPECIALTY_POOL } from './generation.js';
import { getSeasonalEvent } from '../utils/events.js';
// ─── helpers ──────────────────────────────────────────────────────────────────
function hasTitle(config, title) {
    return config.unlockedTitles?.includes(title) ?? false;
}
function giveTitle(config, title) {
    if (!config.unlockedTitles)
        config.unlockedTitles = [];
    if (!config.unlockedTitles.includes(title))
        config.unlockedTitles.push(title);
}
function hasPerk(companion, perk) {
    return companion.perks?.includes(perk) ?? false;
}
function givePerk(companion, perk) {
    if (!companion.perks)
        companion.perks = [];
    if (!companion.perks.includes(perk))
        companion.perks.push(perk);
}
/** `reason` names what it is for, so it counts once (see points.ts). */
function unlockHat(config, reason) {
    const locked = SHOP_HATS.filter(h => !config.unlockedHats?.includes(h));
    if (locked.length > 0) {
        if (!config.unlockedHats)
            config.unlockedHats = ['none'];
        config.unlockedHats.push(locked[0]);
    }
    else {
        givePoints(config, 500, reason);
    }
}
function unlockGame(config, gameKey, label) {
    if (!config.unlockedGames)
        config.unlockedGames = ['snack', 'typing', 'dance', 'breakout', 'wormtrack'];
    if (!config.unlockedGames.includes(gameKey)) {
        config.unlockedGames.push(gameKey);
        return `\n🎮 NEW GAME UNLOCKED: ${label}! `;
    }
    return '';
}
// ─── existing functions (kept, expanded) ──────────────────────────────────────
export function checkSpecialtyMastery() {
    const config = getGlobalConfig();
    if (hasTitle(config, 'Grandmaster'))
        return '';
    const specs = new Set(config.companions.map((c) => c.specialty));
    if (specs.has('social') && specs.has('play') && specs.has('gourmet') && specs.has('cleaner')) {
        givePoints(config, 5000, 'title:Grandmaster');
        giveTitle(config, 'Grandmaster');
        saveGlobalConfig(config);
        return "\n🏆 SPECTRUM MASTER! Every specialty collected! +5,000 pts & 'Grandmaster' title unlocked!";
    }
    return '';
}
export function checkCollectorSets() {
    const config = getGlobalConfig();
    const roster = collectedPets(config);
    const species = new Set(roster.map((c) => c.species));
    const shinies = roster.filter((c) => c.shiny);
    let msg = '';
    if (species.has('duck') && species.has('goose') && species.has('owl')) {
        if (!config.unlockedHats?.includes('propeller')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('propeller');
            givePoints(config, 2000, 'hat:propeller');
            msg += '\n🐦 AVIAN TRIO! Propeller Hat unlocked! +2,000 pts!';
        }
    }
    if (species.has('octopus') && species.has('axolotl') && species.has('snail')) {
        if (!hasTitle(config, 'Deep Sea')) {
            giveTitle(config, 'Deep Sea');
            givePoints(config, 2000, 'title:Deep Sea');
            msg += "\n🌊 DEEP SEA SQUAD! 'Deep Sea' title unlocked! +2,000 pts!";
        }
    }
    if (species.has('robot') && shinies.length > 0) {
        if (!hasTitle(config, 'Silicon')) {
            giveTitle(config, 'Silicon');
            msg += "\n🤖 BOT COLONY! 'Silicon' title unlocked! Decay slowed by 10%!";
        }
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
// Private helper — called inside updateHighScore and checkWormBetMilestones
function checkArcadeMaster(config) {
    if (hasTitle(config, 'Arcade Master'))
        return '';
    const hs = config.highScores || {};
    const gamesOk = (hs['typing'] || 0) >= 20
        && (hs['dance'] || 0) >= 15
        && (hs['snack'] || 0) >= 25
        && (hs['breakout'] || 0) >= 800
        && (config.totalBetsPlaced || 0) >= 50;
    if (!gamesOk)
        return '';
    giveTitle(config, 'Arcade Master');
    givePoints(config, 5000, 'title:Arcade Master');
    let msg = "\n🕹️ ARCADE MASTER! All games Silver+ beaten! +5,000 pts!";
    msg += unlockGame(config, 'hangman', 'Hangman');
    msg += unlockGame(config, 'sokoban', 'Cargo Kernel');
    return msg;
}
export { formatSolveTime } from '../utils/formatTime.js';
/**
 * Saves a solve time alongside a game's high score. The stored time is the
 * fastest one on record: it is replaced only when `timeMs` beats it (or when
 * none is stored yet). Returns whether the time was saved and the previous best.
 */
export function updateHighScoreTime(game, timeMs) {
    if (!Number.isFinite(timeMs) || timeMs <= 0)
        return { isNewBestTime: false, previousBestTime: null };
    const config = getGlobalConfig();
    if (!config.highScoreTimes)
        config.highScoreTimes = {};
    const prev = config.highScoreTimes[game];
    const previousBestTime = typeof prev === 'number' && prev > 0 ? prev : null;
    if (previousBestTime !== null && timeMs >= previousBestTime)
        return { isNewBestTime: false, previousBestTime };
    config.highScoreTimes[game] = Math.round(timeMs);
    saveGlobalConfig(config);
    return { isNewBestTime: true, previousBestTime };
}
export function updateHighScore(game, score) {
    const config = getGlobalConfig();
    if (!config.highScores)
        config.highScores = {};
    const currentBest = config.highScores[game] || 0;
    if (score <= currentBest)
        return { milestoneMsg: '', isNewHighScore: false, previousBest: currentBest };
    const hadSolitaire = isSolitaireUnlocked(config);
    config.highScores[game] = score;
    let msg = '';
    if (game === 'typing') {
        if (score >= 10 && currentBest < 10) {
            givePoints(config, 500, `score:${game}:10`);
            msg += '🥉 Speed Typer Bronze! +500 pts! ';
        }
        if (score >= 20 && currentBest < 20) {
            if (!hasTitle(config, 'Gamer')) {
                giveTitle(config, 'Gamer');
                if (!config.unlockedHats?.includes('crown')) {
                    if (!config.unlockedHats)
                        config.unlockedHats = ['none'];
                    config.unlockedHats.push('crown');
                }
                msg += "🎮 ARCADE LEGEND! 'Gamer' title and Crown unlocked! ";
            }
            msg += unlockGame(config, 'bitcipher', 'BitCipher');
        }
        if (score >= 40 && !hasTitle(config, 'Speed Demon')) {
            giveTitle(config, 'Speed Demon');
            givePoints(config, 2000, 'title:Speed Demon');
            msg += "⚡ SPEED DEMON! +2,000 pts! ";
        }
    }
    if (game === 'dance') {
        if (score >= 8 && currentBest < 8) {
            givePoints(config, 500, `score:${game}:8`);
            msg += '🥉 Dance Party Bronze! +500 pts! ';
        }
        if (score >= 15 && currentBest < 15) {
            if (!hasTitle(config, 'Rhythm')) {
                giveTitle(config, 'Rhythm');
                if (!hasTitle(config, 'Gamer')) {
                    giveTitle(config, 'Gamer');
                    if (!config.unlockedHats?.includes('crown')) {
                        if (!config.unlockedHats)
                            config.unlockedHats = ['none'];
                        config.unlockedHats.push('crown');
                    }
                    msg += "💃 RHYTHM MASTER! 'Rhythm' + 'Gamer' titles and Crown unlocked! ";
                }
                else {
                    msg += "💃 RHYTHM MASTER! 'Rhythm' title unlocked! ";
                }
            }
            msg += unlockGame(config, 'simon', 'Parrot Protocol');
        }
        if (score >= 30 && !hasTitle(config, 'Choreographer')) {
            giveTitle(config, 'Choreographer');
            givePoints(config, 2000, 'title:Choreographer');
            msg += "🎭 CHOREOGRAPHER! +2,000 pts! ";
        }
        if (score >= 50 && !config.unlockedHats?.includes('headset')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('headset');
            msg += '🎧 Headset hat unlocked! ';
        }
    }
    if (game === 'snack') {
        if (score >= 10 && currentBest < 10) {
            givePoints(config, 300, `score:${game}:10`);
            msg += '🥉 Snack Catcher Bronze! +300 pts! ';
            msg += unlockGame(config, 'tiles', '2048');
        }
        if (score >= 25 && currentBest < 25) {
            if (!hasTitle(config, 'Snacker')) {
                giveTitle(config, 'Snacker');
                givePoints(config, 800, 'title:Snacker');
                msg += "🍪 SNACKER! +800 pts! ";
            }
            msg += unlockGame(config, 'snake', 'Snake');
        }
        if (score >= 50 && !hasTitle(config, 'Bottomless Pit')) {
            giveTitle(config, 'Bottomless Pit');
            givePoints(config, 1500, 'title:Bottomless Pit');
            msg += "🕳️ BOTTOMLESS PIT! +1,500 pts! ";
        }
    }
    if (game === 'breakout') {
        if (score >= 300 && currentBest < 300) {
            givePoints(config, 500, `score:${game}:300`);
            msg += '🥉 Pet Bash Bronze! +500 pts! ';
        }
        if (score >= 800 && currentBest < 800) {
            if (!hasTitle(config, 'Smasher')) {
                giveTitle(config, 'Smasher');
                givePoints(config, 1000, 'title:Smasher');
                msg += "💥 SMASHER! +1,000 pts! ";
            }
            msg += unlockGame(config, 'minesweeper', 'Minesweeper');
        }
        if (score >= 2000 && !hasTitle(config, BASH_TITLE)) {
            giveTitle(config, BASH_TITLE);
            givePoints(config, 3000, `title:${BASH_TITLE}`);
            msg += "👑 BASH KING! +3,000 pts! ";
        }
    }
    if (game === 'hangman') {
        if (score >= 3 && currentBest < 3) {
            givePoints(config, 300, `score:${game}:3`);
            msg += '🥉 Hangman Bronze! +300 pts! ';
        }
        if (score >= 8 && !hasTitle(config, 'Wordsmith')) {
            giveTitle(config, 'Wordsmith');
            givePoints(config, 1000, 'title:Wordsmith');
            msg += "🔤 WORDSMITH! 8 words solved! +1,000 pts! ";
        }
        if (score >= 15 && !hasTitle(config, 'Lexicographer')) {
            giveTitle(config, 'Lexicographer');
            givePoints(config, 3000, 'title:Lexicographer');
            msg += "📖 LEXICOGRAPHER! 15 words! +3,000 pts! ";
        }
    }
    if (game === 'simon') {
        if (score >= 5 && currentBest < 5) {
            givePoints(config, 300, `score:${game}:5`);
            msg += '🥉 Parrot Protocol Bronze! +300 pts! ';
        }
        if (score >= 10 && !hasTitle(config, PARROT_TITLE)) {
            giveTitle(config, PARROT_TITLE);
            givePoints(config, 1000, `title:${PARROT_TITLE}`);
            msg += "🎵 PARROT WHISPERER! +1,000 pts! ";
        }
        if (score >= 20 && !hasTitle(config, 'Mnemonist')) {
            giveTitle(config, 'Mnemonist');
            givePoints(config, 3000, 'title:Mnemonist');
            msg += "🧠 MNEMONIST! Sequence of 20! +3,000 pts! ";
        }
        if (score >= 30 && !config.unlockedHats?.includes('viking')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('viking');
            msg += '🪖 Viking Helm hat unlocked! ';
        }
        if (score >= 50 && !config.unlockedHats?.includes('kabuto')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('kabuto');
            msg += '⛩️ Kabuto hat unlocked! ';
        }
    }
    if (game === 'snake') {
        if (score >= 10 && currentBest < 10) {
            givePoints(config, 300, `score:${game}:10`);
            msg += '🥉 Snake Bronze! +300 pts! ';
        }
        if (score >= 25 && !hasTitle(config, 'Slitherer')) {
            giveTitle(config, 'Slitherer');
            givePoints(config, 1000, 'title:Slitherer');
            msg += "🐍 SLITHERER! 25 snacks! +1,000 pts! ";
        }
        if (score >= 50 && !hasTitle(config, 'Serpent')) {
            giveTitle(config, 'Serpent');
            givePoints(config, 3000, 'title:Serpent');
            msg += "🐉 SERPENT! 50 snacks! +3,000 pts! ";
        }
    }
    if (game === 'memory') {
        if (score >= 8 && currentBest < 8) {
            givePoints(config, 300, `score:${game}:8`);
            msg += '🥉 Memory Match Bronze! +300 pts! ';
        }
        if (score >= 16 && !hasTitle(config, 'Sharp Mind')) {
            giveTitle(config, 'Sharp Mind');
            givePoints(config, 1500, 'title:Sharp Mind');
            msg += "🧩 SHARP MIND! Full board clear! +1,500 pts! ";
        }
        if (score >= 32 && !hasTitle(config, 'Eidetic')) {
            giveTitle(config, 'Eidetic');
            givePoints(config, 3000, 'title:Eidetic');
            msg += "🌟 EIDETIC! 2 full clears! +3,000 pts! ";
        }
    }
    if (game === 'minesweeper') {
        if (score >= 20 && currentBest < 20) {
            givePoints(config, 300, `score:${game}:20`);
            msg += '🥉 Minesweeper Bronze! +300 pts! ';
        }
        if (score >= 40 && !hasTitle(config, 'Mine Expert')) {
            giveTitle(config, 'Mine Expert');
            givePoints(config, 1500, 'title:Mine Expert');
            msg += "💣 MINE EXPERT! Near-full clear! +1,500 pts! ";
        }
        if (score >= 80 && !hasTitle(config, 'Demolitionist')) {
            giveTitle(config, 'Demolitionist');
            givePoints(config, 3000, 'title:Demolitionist');
            msg += "💥 DEMOLITIONIST! +3,000 pts! ";
        }
    }
    if (game === 'tiles') {
        if (score >= 256 && currentBest < 256) {
            givePoints(config, 500, `score:${game}:256`);
            msg += '🥉 2048 Bronze! Tile 256! +500 pts! ';
        }
        if (score >= 512 && !hasTitle(config, 'Mathematician')) {
            giveTitle(config, 'Mathematician');
            givePoints(config, 1500, 'title:Mathematician');
            msg += "🔢 MATHEMATICIAN! Tile 512! +1,500 pts! ";
        }
        if (score >= 2048 && !hasTitle(config, 'Transcendent')) {
            giveTitle(config, 'Transcendent');
            givePoints(config, 10000, 'title:Transcendent');
            msg += "✨ TRANSCENDENT! Tile 2048! +10,000 pts! ";
        }
    }
    if (game === 'bitcipher') {
        if (score >= 3 && currentBest < 3) {
            givePoints(config, 300, `score:${game}:3`);
            msg += '🥉 BitCipher Bronze! +300 pts! ';
        }
        if (score >= 10 && !hasTitle(config, 'Lexicon')) {
            giveTitle(config, 'Lexicon');
            givePoints(config, 1500, 'title:Lexicon');
            msg += "📝 LEXICON! 10 ciphers solved! +1,500 pts! ";
        }
        if (score >= 25 && !hasTitle(config, 'Verbivore')) {
            giveTitle(config, 'Verbivore');
            givePoints(config, 3000, 'title:Verbivore');
            msg += "🌟 VERBIVORE! 25 ciphers! +3,000 pts! ";
        }
    }
    if (game === 'mastermind') {
        if (score >= 3 && currentBest < 3) {
            givePoints(config, 500, `score:${game}:3`);
            msg += '🥉 Sigil Cracker Bronze! +500 pts! ';
        }
        if (score >= 10 && !hasTitle(config, 'Code Breaker')) {
            giveTitle(config, 'Code Breaker');
            givePoints(config, 1500, 'title:Code Breaker');
            msg += "🎯 CODE BREAKER! 10 wins! +1,500 pts! ";
        }
        if (score >= 25 && !hasTitle(config, 'Cryptanalyst')) {
            giveTitle(config, 'Cryptanalyst');
            givePoints(config, 3000, 'title:Cryptanalyst');
            msg += "🔐 CRYPTANALYST! 25 wins! +3,000 pts! ";
        }
    }
    if (game === 'sokoban') {
        if (score >= 2 && currentBest < 2) {
            givePoints(config, 500, `score:${game}:2`);
            msg += '🥉 Cargo Kernel Bronze! +500 pts! ';
        }
        if (score >= 5 && !hasTitle(config, 'Puzzle Master')) {
            giveTitle(config, 'Puzzle Master');
            givePoints(config, 2000, 'title:Puzzle Master');
            msg += "📦 PUZZLE MASTER! 5 puzzles solved! +2,000 pts! ";
        }
        if (score >= 10 && !hasTitle(config, 'Grand Puzzler')) {
            giveTitle(config, 'Grand Puzzler');
            givePoints(config, 5000, 'title:Grand Puzzler');
            msg += "🏆 GRAND PUZZLER! 10 puzzles solved! +5,000 pts! ";
        }
    }
    if (game === 'battleship') {
        if (score >= 1 && currentBest < 1) {
            givePoints(config, 300, `score:${game}:1`);
            msg += '🥉 Packet Armada Bronze! First victory! +300 pts! ';
        }
        if (score >= 5 && !hasTitle(config, 'Admiral')) {
            giveTitle(config, 'Admiral');
            givePoints(config, 1500, 'title:Admiral');
            msg += "⚓ ADMIRAL! 5 fleet victories! +1,500 pts! ";
        }
        if (score >= 15 && !hasTitle(config, 'Fleet Commander')) {
            giveTitle(config, 'Fleet Commander');
            givePoints(config, 3000, 'title:Fleet Commander');
            msg += "🚢 FLEET COMMANDER! +3,000 pts! ";
        }
        if (score >= 15 && !config.unlockedHats?.includes('pirate')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('pirate');
            msg += '🏴‍☠️ Pirate hat unlocked! ';
        }
    }
    if (game === 'blackjack') {
        if (score >= 5 && currentBest < 5) {
            givePoints(config, 500, `score:${game}:5`);
            msg += "🥉 Beginner's Luck! 5 blackjack wins! +500 pts! ";
        }
        if (score >= 25 && !hasTitle(config, 'Card Sharp')) {
            giveTitle(config, 'Card Sharp');
            givePoints(config, 1500, 'title:Card Sharp');
            msg += "🃏 CARD SHARP! 25 blackjack wins! +1,500 pts! ";
        }
        if (score >= 100 && !hasTitle(config, 'Cardshark')) {
            giveTitle(config, 'Cardshark');
            givePoints(config, 3000, 'title:Cardshark');
            msg += "♠️ CARDSHARK! 100 blackjack wins! +3,000 pts! ";
        }
    }
    if (game === 'slots') {
        if (score >= 1 && currentBest < 1) {
            givePoints(config, 300, `score:${game}:1`);
            msg += '🎰 First Jackpot! +300 pts! ';
        }
        if (score >= 5 && !hasTitle(config, 'Lucky')) {
            giveTitle(config, 'Lucky');
            givePoints(config, 1000, 'title:Lucky');
            msg += "⭐ LUCKY! 5 jackpots hit! +1,000 pts! ";
        }
        if (score >= 20 && !hasTitle(config, 'One-Armed Bandit')) {
            giveTitle(config, 'One-Armed Bandit');
            givePoints(config, 3000, 'title:One-Armed Bandit');
            msg += "💎 ONE-ARMED BANDIT! 20 jackpots! +3,000 pts! ";
        }
    }
    if (game === 'bytestack') {
        if (score >= 1000 && currentBest < 1000 && !hasTitle(config, 'Junior Sorter')) {
            giveTitle(config, 'Junior Sorter');
            givePoints(config, 300, 'title:Junior Sorter');
            msg += "🧱 JUNIOR SORTER! Score 1000 reached! +300 pts! ";
        }
        if (score >= 50000 && !hasTitle(config, 'Byte Lord')) {
            giveTitle(config, 'Byte Lord');
            givePoints(config, 5000, 'title:Byte Lord');
            msg += "👑 BYTE LORD! 50k points! +5,000 pts! ";
        }
    }
    if (game === 'sectorcrawl') {
        if (score >= 300 && currentBest < 300) {
            givePoints(config, 400, `score:${game}:300`);
            msg += '🥉 Sector Crawl Bronze! +400 pts! ';
        }
        if (score >= 800 && !hasTitle(config, 'Cache Runner')) {
            giveTitle(config, 'Cache Runner');
            givePoints(config, 1500, 'title:Cache Runner');
            msg += '💾 CACHE RUNNER! +1,500 pts! ';
        }
        if (score >= 1100 && !hasTitle(config, 'Houndmaster')) {
            giveTitle(config, 'Houndmaster');
            givePoints(config, 3000, 'title:Houndmaster');
            msg += '🐕 HOUNDMASTER! +3,000 pts! ';
        }
        if (score >= 2000 && !hasTitle(config, 'Shieldbreaker')) {
            giveTitle(config, 'Shieldbreaker');
            givePoints(config, 4000, 'title:Shieldbreaker');
            msg += '🛡 SHIELDBREAKER! +4,000 pts! ';
        }
        if (score >= 3300 && !hasTitle(config, 'Kernel Voyager')) {
            giveTitle(config, 'Kernel Voyager');
            givePoints(config, 6000, 'title:Kernel Voyager');
            msg += '🌌 KERNEL VOYAGER! +6,000 pts! ';
        }
    }
    if (game === 'solitaire') {
        if (score >= 1 && currentBest < 1) {
            givePoints(config, 400, `score:${game}:1`);
            msg += '🥉 Solitaire Bronze! First deal cleared! +400 pts! ';
        }
        if (score >= 5 && !hasTitle(config, 'Card Sorter')) {
            giveTitle(config, 'Card Sorter');
            givePoints(config, 1500, 'title:Card Sorter');
            msg += '🃏 CARD SORTER! 5 deals cleared! +1,500 pts! ';
        }
        if (score >= 15 && !hasTitle(config, 'Full Deck')) {
            giveTitle(config, 'Full Deck');
            givePoints(config, 3000, 'title:Full Deck');
            msg += '🎴 FULL DECK! 15 deals cleared! +3,000 pts! ';
        }
    }
    if (!hadSolitaire && isSolitaireUnlocked(config))
        msg += '\n🎮 NEW GAME UNLOCKED: Solitaire! ';
    msg += checkArcadeMaster(config);
    saveGlobalConfig(config);
    return { milestoneMsg: msg, isNewHighScore: true, previousBest: currentBest };
}
/** Level and total-line goals. Checked after every ByteStack run, record or not. */
export function checkBytestackProgress() {
    const config = getGlobalConfig();
    let msg = '';
    if ((config.bytestackMaxLevel || 0) >= 10 && !hasTitle(config, 'Stack Master')) {
        giveTitle(config, 'Stack Master');
        givePoints(config, 1500, 'title:Stack Master');
        msg += "🏗️ STACK MASTER! Reached Level 10! +1,500 pts! ";
    }
    if ((config.totalLinesCleared || 0) >= 100) {
        if (!config.unlockedHats)
            config.unlockedHats = ['none'];
        if (!config.unlockedHats.includes('harddrive')) {
            config.unlockedHats.push('harddrive');
            msg += "💾 DEFRAGMENTER! 100 total lines cleared! 'Hard Drive Cap' added to wardrobe. ";
        }
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
/** Call when the player clears 4 lines at once in ByteStack. One-time 500 pts award. */
export function checkBytestackTetris() {
    const config = getGlobalConfig();
    if (!hasTitle(config, 'Buffer Overflow')) {
        giveTitle(config, 'Buffer Overflow');
        givePoints(config, 500, 'title:Buffer Overflow');
        saveGlobalConfig(config);
        return '⚡ BUFFER OVERFLOW! 4 lines at once! +500 pts!';
    }
    return 'BUFFER OVERFLOW! 4 lines cleared!';
}
// ─── bond milestones ───────────────────────────────────────────────────────────
export function checkBondMilestones(companion, config) {
    let msg = '';
    const level = companion.bondLevel;
    if (level === 5) {
        givePoints(config, 500, `bond:${companion.id}:5`);
        msg += `💛 ${companion.name} reached Bond Level 5! +500 pts!`;
    }
    if (level === 8) {
        const atLevel8Plus = (config.companions || []).filter((c) => (c.bondLevel || 0) >= 8).length;
        if (atLevel8Plus >= 2) {
            msg += unlockGame(config, 'bytestack', 'ByteStack');
        }
    }
    if (level === 10) {
        const isBasic = BASIC_POOL.includes(companion.species);
        if (isBasic) {
            if (!config.unlockedShopItems.includes('prism-egg'))
                config.unlockedShopItems.push('prism-egg');
        }
        else {
            if (!config.unlockedShopItems.includes('ancient-egg'))
                config.unlockedShopItems.push('ancient-egg');
        }
        givePoints(config, 5000, `bond:${companion.id}:10`);
        msg += `\n🥚 Bond Level 10! ${isBasic ? 'Prism' : 'Ancient'} Egg unlocked! +5,000 pts!`;
        msg += unlockGame(config, 'mastermind', 'Sigil Cracker');
        // Per-companion care quality check
        const critTotal = (companion.criticalHungerEvents || 0) + (companion.criticalHealthEvents || 0);
        if (critTotal === 0 && !hasTitle(config, 'Perfect Parent')) {
            giveTitle(config, 'Perfect Parent');
            givePerk(companion, 'perfect_parent');
            givePoints(config, 2000, 'title:Perfect Parent');
            msg += `\n🌟 PERFECT PARENT! ${companion.name} raised flawlessly! +2,000 pts!`;
        }
        else if (critTotal <= 3 && !hasTitle(config, 'Attentive')) {
            giveTitle(config, 'Attentive');
            givePerk(companion, 'attentive');
            givePoints(config, 1000, 'title:Attentive');
            msg += `\n💚 ATTENTIVE! Great care for ${companion.name}! +1,000 pts!`;
        }
        else if (critTotal >= 20 && !hasTitle(config, 'Survivalist')) {
            giveTitle(config, 'Survivalist');
            givePoints(config, 500, 'title:Survivalist');
            msg += `\n🪨 SURVIVALIST! ${companion.name} made it against all odds! +500 pts!`;
        }
    }
    if (level === 15) {
        const milestoneIdx = companion.lastAgeMilestone ?? 0;
        if (milestoneIdx < 1) {
            let eye;
            if (companion.species === 'moth') {
                eye = AGE_EYES_MOTH[0];
            }
            else if (companion.shiny) {
                eye = AGE_EYES_SHINY[0];
            }
            else if (SPECIALTY_POOL.includes(companion.species)) {
                eye = AGE_EYES_SPECIALTY[0];
            }
            else {
                eye = AGE_EYES_BASIC[0];
            }
            companion.eye = eye;
            companion.lastAgeMilestone = 1;
            givePoints(config, 2000, `bond:${companion.id}:15`);
            msg += `\n👁️ Bond Level 15! ${companion.name}'s eyes evolved to ${eye}! +2,000 pts!`;
        }
        else {
            givePoints(config, 2000, `bond:${companion.id}:15`);
            msg += `\n💎 Bond Level 15! +2,000 pts!`;
        }
    }
    if (level === 20) {
        if (!hasTitle(config, 'Soulbound'))
            giveTitle(config, 'Soulbound');
        companion.isSoulbound = true;
        if (!config.unlockedHats?.includes('soul')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('soul');
        }
        givePoints(config, 10000, `bond:${companion.id}:20`);
        msg += `\n✨ SOULBOUND! ${companion.name} has reached max bond! +10,000 pts! 'Soul' hat unlocked! Future companions gain +25% XP!`;
        if (companion.species === 'robot' && !config.unlockedHats?.includes('spacehelmet')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('spacehelmet');
            msg += `\n🚀 SPACE CADET! ${companion.name} the Robot reached max bond! Space Helmet hat unlocked!`;
        }
    }
    saveGlobalConfig(config);
    return msg;
}
// ─── age milestones ────────────────────────────────────────────────────────────
const DAY_MS = 86_400_000;
function getAgeProgression(companion) {
    if (companion.species === 'moth') {
        return { eyes: AGE_EYES_MOTH, thresholds: [7 * DAY_MS, 30 * DAY_MS, 100 * DAY_MS] };
    }
    if (companion.shiny) {
        return { eyes: AGE_EYES_SHINY, thresholds: [7 * DAY_MS, 30 * DAY_MS, 100 * DAY_MS, 365 * DAY_MS] };
    }
    if (SPECIALTY_POOL.includes(companion.species)) {
        return { eyes: AGE_EYES_SPECIALTY, thresholds: [30 * DAY_MS, 100 * DAY_MS, 365 * DAY_MS] };
    }
    return { eyes: AGE_EYES_BASIC, thresholds: [30 * DAY_MS, 100 * DAY_MS, 365 * DAY_MS] };
}
/** Does not save: a sync also runs it on copies of a save. */
export function checkAgeMilestones(companion, config) {
    const idx = companion.lastAgeMilestone ?? 0;
    const { eyes, thresholds } = getAgeProgression(companion);
    let msg = '';
    if (!config.unlockedGames?.includes('memory') && hasMemoryUptime(companion)) {
        msg += unlockGame(config, 'memory', 'Memory Match');
    }
    if ((companion.ageMs || 0) >= 365 * DAY_MS && !config.unlockedHats?.includes('birthday')) {
        if (!config.unlockedHats)
            config.unlockedHats = ['none'];
        config.unlockedHats.push('birthday');
        msg += `\n🎂 HAPPY BIRTHDAY! ${companion.name} has 1 year of uptime! Birthday hat unlocked!`;
    }
    if (idx >= thresholds.length || (companion.ageMs || 0) < thresholds[idx])
        return msg;
    companion.eye = eyes[idx];
    companion.lastAgeMilestone = idx + 1;
    let pts = 0;
    if (idx === 0) {
        pts = 2000;
        msg += `👁️ ${companion.name}'s eyes shimmer — evolved to ${eyes[idx]}! +${pts} pts!`;
    }
    else if (idx === 1) {
        pts = 5000;
        msg += `👁️ ${companion.name} grows wiser — eyes deepen to ${eyes[idx]}! +${pts} pts!`;
    }
    else if (idx === 2) {
        pts = 10000;
        msg += `👁️ ${companion.name}'s eyes glow with ${eyes[idx]} — truly ancient! +${pts} pts!`;
        if (!hasTitle(config, 'Veteran')) {
            giveTitle(config, 'Veteran');
            msg += " 'Veteran' title unlocked!";
        }
    }
    else {
        pts = 15000;
        msg += `✺ ${companion.name} radiates pure brilliance — ${eyes[idx]}! +${pts} pts!`;
        if (!hasTitle(config, 'Veteran')) {
            giveTitle(config, 'Veteran');
            msg += " 'Veteran' title unlocked!";
        }
    }
    givePoints(config, pts, `age:${companion.id}:${idx + 1}`);
    return msg;
}
// ─── deep sleep milestones ─────────────────────────────────────────────────────
/** Called when medicine wakes a pet from deep sleep. */
export function checkDeepSleepMilestones(companion, config) {
    let msg = '';
    const count = companion.recoveryCount || 0;
    if (count === 1 && !hasPerk(companion, 'came_back')) {
        givePerk(companion, 'came_back');
        givePoints(config, 200, `recovery:${companion.id}:${count}`);
        msg += `💔 ${companion.name} came back from the brink... +200 pts`;
    }
    if (count === 3 && !hasPerk(companion, 'resilient')) {
        givePerk(companion, 'resilient');
        givePoints(config, 500, `recovery:${companion.id}:${count}`);
        msg += `\n🦾 RESILIENT! ${companion.name} grows stronger from hardship. +500 pts`;
    }
    if (count === 10 && !hasPerk(companion, 'unkillable')) {
        givePerk(companion, 'unkillable');
        givePoints(config, 1000, `recovery:${companion.id}:${count}`);
        msg += `\n💀 UNKILLABLE! Nothing keeps ${companion.name} down. +1,000 pts`;
    }
    if (count === 25 && !hasPerk(companion, 'undying')) {
        givePerk(companion, 'undying');
        givePoints(config, 2000, `recovery:${companion.id}:${count}`);
        msg += `\n👻 UNDYING! ${companion.name} transcends mortality. +2,000 pts`;
    }
    const globalTotal = collectedPets(config).reduce((s, c) => s + (c.recoveryCount || 0), 0);
    if (globalTotal >= 50 && !hasTitle(config, 'Death-Cheater')) {
        giveTitle(config, 'Death-Cheater');
        givePoints(config, 5000, 'title:Death-Cheater');
        msg += `\n☠️ DEATH-CHEATER! 50 total recoveries! +5,000 pts & title unlocked!`;
        if (!config.unlockedHats?.includes('thorns')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('thorns');
            msg += ' Thorns hat unlocked!';
        }
    }
    saveGlobalConfig(config);
    return msg;
}
// ─── care milestones ───────────────────────────────────────────────────────────
export function checkCareMilestones(config) {
    let msg = '';
    if (config.totalFeeds >= 100 && !config.hasGourmetTreats) {
        config.hasGourmetTreats = true;
        msg += '🍖 GOURMET TREATS! Feeding now fills more hunger! ';
    }
    if (config.totalFeeds >= 200 && !hasTitle(config, 'Sous Chef')) {
        giveTitle(config, 'Sous Chef');
        msg += '👨‍🍳 SOUS CHEF! Feed fill upgraded again! ';
    }
    if (config.totalFeeds >= 500 && !hasTitle(config, 'Head Chef')) {
        giveTitle(config, 'Head Chef');
        givePoints(config, 3000, 'title:Head Chef');
        msg += '🍳 HEAD CHEF! +3,000 pts! ';
        if (!config.unlockedHats?.includes('chef')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('chef');
            msg += "👨‍🍳 Chef's Toque hat unlocked! ";
        }
    }
    if (config.totalFeeds >= 1000 && !hasTitle(config, 'Glutton Warden')) {
        giveTitle(config, 'Glutton Warden');
        msg += '🏴‍☠️ GLUTTON WARDEN! Hunger decay reduced! ';
    }
    if (config.totalCleans >= 50 && !hasTitle(config, 'Janitor')) {
        giveTitle(config, 'Janitor');
        msg += '🧺 JANITOR! Clean rewards doubled! ';
    }
    if (config.totalCleans >= 100 && !hasTitle(config, 'Neat Freak')) {
        giveTitle(config, 'Neat Freak');
        msg += '🧹 NEAT FREAK! Cleaning now restores health! ';
        if (!config.unlockedHats?.includes('froggy')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('froggy');
            msg += '🐸 Froggy hat unlocked! ';
        }
    }
    if (config.totalCleans >= 500 && !hasTitle(config, 'Spotless')) {
        giveTitle(config, 'Spotless');
        msg += '✨ SPOTLESS! Cleaning gives bonus happiness! ';
    }
    if (config.totalPets >= 200 && !hasTitle(config, 'Gentle')) {
        giveTitle(config, 'Gentle');
        msg += '🤲 GENTLE! Petting gives double happiness! ';
    }
    if (config.totalPets >= 500 && !hasTitle(config, 'Cat Person')) {
        giveTitle(config, 'Cat Person');
        if (!config.unlockedHats?.includes('catears')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('catears');
            msg += '🐱 Cat Ears hat unlocked! ';
        }
    }
    if (config.totalPets >= 1000 && !hasTitle(config, 'Beloved')) {
        giveTitle(config, 'Beloved');
        msg += '💖 BELOVED! All companions gain passive happiness! ';
    }
    if (config.totalHeals >= 50 && !hasTitle(config, 'Field Medic')) {
        giveTitle(config, 'Field Medic');
        msg += '💊 FIELD MEDIC! Healing now restores more health! ';
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
// ─── roster milestones ─────────────────────────────────────────────────────────
export function checkRosterMilestones(config) {
    let msg = '';
    const total = config.totalCompanionsEverHatched || 0;
    const living = (config.companions || []).filter((c) => !c.isDeepSleep).length;
    if (total >= 3 && !hasTitle(config, 'Collector')) {
        giveTitle(config, 'Collector');
        givePoints(config, 300, 'title:Collector');
        msg += '🗂️ COLLECTOR! 3 companions hatched! +300 pts! ';
    }
    if (total >= 5 && !hasTitle(config, 'Breeder')) {
        giveTitle(config, 'Breeder');
        givePoints(config, 500, 'title:Breeder');
        msg += '🌱 BREEDER! 5 companions hatched! +500 pts! ';
    }
    if (total >= 10 && !hasTitle(config, 'Kennel Master')) {
        giveTitle(config, 'Kennel Master');
        givePoints(config, 1000, 'title:Kennel Master');
        msg += '🏠 KENNEL MASTER! 10 companions! +1,000 pts! ';
    }
    if (total >= 15 && !hasTitle(config, 'Pioneer')) {
        giveTitle(config, 'Pioneer');
        givePoints(config, 3000, 'title:Pioneer');
        msg += '🎖️ PIONEER! 15 companions hatched! +3,000 pts! ';
    }
    if (total >= 30 && !hasTitle(config, 'Veteran Breeder')) {
        giveTitle(config, 'Veteran Breeder');
        msg += '🏆 VETERAN BREEDER! 30 companions hatched! ';
    }
    if (living >= 5 && !hasTitle(config, 'Zoo Keeper')) {
        giveTitle(config, 'Zoo Keeper');
        unlockHat(config, 'title:Zoo Keeper');
        msg += '🦁 ZOO KEEPER! 5 active companions! Hat unlocked! ';
    }
    if (living >= 10 && !hasTitle(config, 'Wrangler')) {
        giveTitle(config, 'Wrangler');
        givePoints(config, 2000, 'title:Wrangler');
        msg += '🤠 WRANGLER! 10 active companions! +2,000 pts! ';
    }
    if (living >= 18 && !hasTitle(config, 'Completionist')) {
        giveTitle(config, 'Completionist');
        givePoints(config, 10000, 'title:Completionist');
        if (!config.unlockedShopItems.includes('moth-egg'))
            config.unlockedShopItems.push('moth-egg');
        msg += '🌟 COMPLETIONIST! Full roster active! +10,000 pts and Moth Egg unlocked! ';
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
// ─── shiny milestones ──────────────────────────────────────────────────────────
export function checkShinyMilestones(companion, config) {
    let msg = '';
    if (!config.seenShinySpecies)
        config.seenShinySpecies = [];
    if (!config.seenShinySpecies.includes(companion.species))
        config.seenShinySpecies.push(companion.species);
    const total = config.totalShiniesEver || 0;
    if (total >= 1 && (config.shinyCharmTier || 0) < 1) {
        config.shinyCharmTier = 1;
        config.hasShinyCharm = true;
        msg += '✨ Shiny Charm activated! Shiny odds boosted to 5%! ';
    }
    if (total >= 3) {
        if ((config.shinyCharmTier || 0) < 2)
            config.shinyCharmTier = 2;
        if (!hasTitle(config, 'Shimmer')) {
            giveTitle(config, 'Shimmer');
            msg += '✨ SHIMMER! Shiny Charm upgraded to 7%! ';
        }
    }
    if (total >= 5 && !hasTitle(config, 'Glimmer')) {
        giveTitle(config, 'Glimmer');
        givePoints(config, 500, 'title:Glimmer');
        msg += '💎 GLIMMER! +500 pts per shiny going forward! ';
    }
    if (total >= 10) {
        if ((config.shinyCharmTier || 0) < 3) {
            config.shinyCharmTier = 3;
            config.hasShinyCharm = true;
        }
        if (!hasTitle(config, 'Shiny Hunter')) {
            giveTitle(config, 'Shiny Hunter');
            msg += '🌈 SHINY HUNTER! Charm upgraded to 10%! ';
        }
    }
    if (total >= 20 && !hasTitle(config, 'Radiant')) {
        giveTitle(config, 'Radiant');
        msg += '⭐ RADIANT! All shinies gain +20% bond XP! ';
    }
    if (config.seenShinySpecies.length >= 19 && !hasTitle(config, 'Prismatic')) {
        giveTitle(config, 'Prismatic');
        givePoints(config, 20000, 'title:Prismatic');
        msg += '🌈 PRISMATIC! One shiny of every species collected! +20,000 pts! ';
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
// ─── wealth tiers ──────────────────────────────────────────────────────────────
export function checkWealthTiers(config) {
    let msg = '';
    const life = config.lifetimePoints || 0;
    if (life >= 10_000 && !hasTitle(config, 'Saver')) {
        giveTitle(config, 'Saver');
        givePoints(config, 500, 'title:Saver');
        msg += "💰 SAVER! 10k lifetime pts! +500 pts! ";
    }
    if (life >= 50_000 && !hasTitle(config, 'Investor')) {
        giveTitle(config, 'Investor');
        msg += "📈 INVESTOR! 50k pts! Passive income unlocked! ";
    }
    if ((config.globalPoints || 0) >= 50_000 && !config.unlockedShopItems?.includes('moth-egg')) {
        if (!config.unlockedShopItems)
            config.unlockedShopItems = [];
        config.unlockedShopItems.push('moth-egg');
        msg += "🦋 AMASSED WEALTH! Silk Egg unlocked! ";
    }
    if (life >= 100_000 && !hasTitle(config, 'Tycoon')) {
        giveTitle(config, 'Tycoon');
        msg += "🏦 TYCOON! 100k pts! Hat Box discounted! ";
        msg += unlockGame(config, 'slots', 'Slot Machine');
    }
    if (life >= 500_000 && !hasTitle(config, 'Mogul')) {
        giveTitle(config, 'Mogul');
        if (!config.unlockedShopItems.includes('diamond-egg'))
            config.unlockedShopItems.push('diamond-egg');
        msg += "💎 MOGUL! 500k pts! Diamond Egg unlocked! ";
        if (!config.unlockedHats?.includes('mining')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('mining');
            msg += 'Mining Helm hat unlocked! ';
        }
    }
    if (life >= 1_000_000 && !hasTitle(config, 'Millionaire')) {
        giveTitle(config, 'Millionaire');
        msg += "🤑 MILLIONAIRE! 1M lifetime pts! Legendary status! ";
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
// ─── personality discovery ─────────────────────────────────────────────────────
export function checkPersonalityDiscovery(companion, config) {
    let msg = '';
    // Parse trait and interest from personality string: "A ${trait} ${species} who loves ${interest}."
    const words = companion.personality.split(' ');
    const trait = words[1] ?? '';
    const interest = companion.interest
        ?? (companion.personality.split('who loves ')[1]?.replace('.', '').trim() ?? '');
    if (!config.traitsDiscovered)
        config.traitsDiscovered = [];
    if (!config.interestsDiscovered)
        config.interestsDiscovered = [];
    if (!config.specialtiesDiscovered)
        config.specialtiesDiscovered = [];
    if (!config.seenSpeciesSpecialtyCombos)
        config.seenSpeciesSpecialtyCombos = [];
    if (trait && !config.traitsDiscovered.includes(trait))
        config.traitsDiscovered.push(trait);
    if (interest && !config.interestsDiscovered.includes(interest))
        config.interestsDiscovered.push(interest);
    if (companion.specialty && !config.specialtiesDiscovered.includes(companion.specialty))
        config.specialtiesDiscovered.push(companion.specialty);
    const comboKey = `${companion.species}:${companion.specialty}`;
    if (!config.seenSpeciesSpecialtyCombos.includes(comboKey))
        config.seenSpeciesSpecialtyCombos.push(comboKey);
    const tLen = config.traitsDiscovered.length;
    const iLen = config.interestsDiscovered.length;
    if (tLen >= 5 && !hasTitle(config, 'Observer')) {
        giveTitle(config, 'Observer');
        givePoints(config, 500, 'title:Observer');
        msg += "🔍 OBSERVER! 5 personality traits discovered! +500 pts! ";
    }
    if (tLen >= 10 && !hasTitle(config, 'Psychologist')) {
        giveTitle(config, 'Psychologist');
        givePoints(config, 2000, 'title:Psychologist');
        msg += "🧠 PSYCHOLOGIST! All traits discovered! +2,000 pts! ";
        if (!config.unlockedHats?.includes('deerstalker')) {
            if (!config.unlockedHats)
                config.unlockedHats = ['none'];
            config.unlockedHats.push('deerstalker');
            msg += '🕵️ Deerstalker hat unlocked! ';
        }
    }
    if (iLen >= 4 && !hasTitle(config, 'Curious')) {
        giveTitle(config, 'Curious');
        givePoints(config, 300, 'title:Curious');
        msg += "🤔 CURIOUS! 4 interests discovered! +300 pts! ";
    }
    if (iLen >= 8 && !hasTitle(config, 'Chronicler')) {
        giveTitle(config, 'Chronicler');
        givePoints(config, 2000, 'title:Chronicler');
        msg += "📖 CHRONICLER! All interests discovered! +2,000 pts! ";
    }
    if (hasTitle(config, 'Psychologist') && hasTitle(config, 'Chronicler') && !hasTitle(config, 'Anthropologist')) {
        giveTitle(config, 'Anthropologist');
        givePoints(config, 5000, 'title:Anthropologist');
        msg += "🏛️ ANTHROPOLOGIST! Full personality mastery! +5,000 pts! ";
    }
    if (config.seenSpeciesSpecialtyCombos.length >= 95 && !hasTitle(config, 'The Archivist')) {
        giveTitle(config, 'The Archivist');
        givePoints(config, 50000, 'title:The Archivist');
        msg += "📚 THE ARCHIVIST! Every species/specialty combination discovered! +50,000 pts! ";
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
// ─── event stamps ──────────────────────────────────────────────────────────────
export function checkEventStamp(config) {
    const event = getSeasonalEvent();
    if (!event.name)
        return '';
    const yr = new Date().getFullYear();
    const key = `${event.name}-${yr}`;
    if (!config.eventStamps)
        config.eventStamps = [];
    if (config.eventStamps.includes(key))
        return '';
    config.eventStamps.push(key);
    let msg = `📅 Event stamp collected: ${event.name}!`;
    const total = config.eventStamps.length;
    if (total >= 3 && !hasTitle(config, 'Regular')) {
        giveTitle(config, 'Regular');
        givePoints(config, 500, 'title:Regular');
        msg += " 'Regular' title unlocked! +500 pts!";
    }
    if (total >= 5 && !hasTitle(config, 'Holidaymaker')) {
        giveTitle(config, 'Holidaymaker');
        givePoints(config, 1500, 'title:Holidaymaker');
        msg += " 'Holidaymaker' title! +1,500 pts!";
    }
    if (total >= 10 && !hasTitle(config, 'Seasonal')) {
        giveTitle(config, 'Seasonal');
        msg += " 'Seasonal' title! Bonus event multiplier unlocked!";
    }
    if (total >= 30 && !hasTitle(config, 'Perennial')) {
        giveTitle(config, 'Perennial');
        givePoints(config, 5000, 'title:Perennial');
        msg += " 'Perennial' title! +5,000 pts!";
    }
    const NAMED_EVENTS = ["New Year's Eve", "New Year's Day", "Halloween", "Winter Holidays",
        "Valentine's Day", "April Fools", "Spring", "Summer", "Autumn"];
    const yearCount = NAMED_EVENTS.filter(n => config.eventStamps.includes(`${n}-${yr}`)).length;
    if (yearCount >= 9) {
        if (!hasTitle(config, 'Full Calendar')) {
            giveTitle(config, 'Full Calendar');
            givePoints(config, 5000, 'title:Full Calendar');
            msg += " 'Full Calendar' complete! +5,000 pts!";
        }
        if (!hasTitle(config, 'Devotee')) {
            giveTitle(config, 'Devotee');
            msg += " 'Devotee' title unlocked!";
        }
    }
    saveGlobalConfig(config);
    return msg;
}
// ─── worm bet milestones ───────────────────────────────────────────────────────
/** Awards for how many bets there were. Also for a total that the phone and the PC reached together. */
export function checkWormBetCounts(config) {
    let msg = '';
    if ((config.totalBetsPlaced || 0) >= 10 && !hasTitle(config, 'Gambler')) {
        giveTitle(config, 'Gambler');
        givePoints(config, 300, 'title:Gambler');
        msg += '🎲 GAMBLER! 10 bets placed! +300 pts! ';
        msg += unlockGame(config, 'blackjack', 'Blackjack');
    }
    if ((config.totalBetsPlaced || 0) >= 50 && !hasTitle(config, 'Track Regular')) {
        giveTitle(config, 'Track Regular');
        givePoints(config, 1500, 'title:Track Regular');
        msg += '🏇 TRACK REGULAR! 50 bets! +1,500 pts! ';
        msg += unlockGame(config, 'battleship', 'Packet Armada');
        msg += checkArcadeMaster(config);
    }
    if ((config.totalBetsPlaced || 0) >= 100 && !hasTitle(config, 'Whale')) {
        giveTitle(config, 'Whale');
        givePoints(config, 3000, 'title:Whale');
        msg += '🐋 WHALE! 100 bets placed! +3,000 pts! Payout bonus unlocked! ';
    }
    return msg;
}
export function checkWormBetMilestones(config, won, payout) {
    let msg = '';
    config.totalBetsPlaced = (config.totalBetsPlaced || 0) + 1;
    if (won) {
        config.wormWinStreak = (config.wormWinStreak || 0) + 1;
        config.currentBetLossStreak = 0;
        if (config.wormWinStreak > (config.bestBetWinStreak || 0))
            config.bestBetWinStreak = config.wormWinStreak;
        if (payout)
            config.totalBetWinnings = (config.totalBetWinnings || 0) + payout;
    }
    else {
        config.currentBetLossStreak = (config.currentBetLossStreak || 0) + 1;
        config.wormWinStreak = 0;
    }
    // First bet ever
    if (config.totalBetsPlaced === 1) {
        givePoints(config, 100, 'bet:first');
        msg += '🩸 First Blood! First bet placed! +100 pts! ';
    }
    msg += checkWormBetCounts(config);
    // Win streaks
    const streak = config.wormWinStreak || 0;
    if (streak === 3 && !hasTitle(config, 'Hot Streak')) {
        giveTitle(config, 'Hot Streak');
        givePoints(config, 500, 'title:Hot Streak');
        msg += '🔥 HOT STREAK! 3 wins in a row! +500 pts! ';
    }
    if (streak === 5 && !hasTitle(config, 'Bookie')) {
        giveTitle(config, 'Bookie');
        givePoints(config, 1500, 'title:Bookie');
        msg += '📒 BOOKIE! 5-win streak! +1,500 pts! ';
    }
    if (streak === 10 && !hasTitle(config, 'Oracle')) {
        giveTitle(config, 'Oracle');
        givePoints(config, 3000, 'title:Oracle');
        msg += '🔮 ORACLE! 10-win streak! +3,000 pts! Payout bonus unlocked! ';
    }
    if (streak === 15 && !hasTitle(config, 'Legendary Bookie')) {
        giveTitle(config, 'Legendary Bookie');
        givePoints(config, 5000, 'title:Legendary Bookie');
        unlockHat(config, 'hat:Legendary Bookie');
        msg += '🌟 LEGENDARY BOOKIE! 15-win streak! +5,000 pts! Hat unlocked! ';
    }
    // Best streak milestone
    if ((config.bestBetWinStreak || 0) >= 10 && !hasTitle(config, 'Forecaster')) {
        giveTitle(config, 'Forecaster');
        givePoints(config, 1000, 'title:Forecaster');
        msg += '📊 FORECASTER! Best streak of 10+! +1,000 pts! ';
    }
    // Loss streak consolation
    if (config.currentBetLossStreak === 5 && !hasTitle(config, "Gambler's Ruin")) {
        giveTitle(config, "Gambler's Ruin");
        givePoints(config, 50, "title:Gambler's Ruin");
        msg += "😞 GAMBLER'S RUIN! 5 losses in a row... +50 pts sympathy. ";
    }
    // High Roller
    if ((config.totalBetWinnings || 0) >= 20_000 && !hasTitle(config, 'High Roller')) {
        giveTitle(config, 'High Roller');
        givePoints(config, 2000, 'title:High Roller');
        msg += '💸 HIGH ROLLER! 20,000 pts won from bets! +2,000 pts! ';
    }
    saveGlobalConfig(config);
    return msg;
}
// ─── social / playdate milestones ──────────────────────────────────────────────
export function checkPlaydateMilestones(config) {
    let msg = '';
    // First playdate
    if ((config.totalPlaydates || 0) >= 1 && !hasTitle(config, 'First Contact')) {
        givePoints(config, 200, 'title:First Contact');
        config.unlockedTitles = config.unlockedTitles || [];
        if (!config.unlockedTitles.includes('First Contact'))
            config.unlockedTitles.push('First Contact');
        msg += '[FIRST CONTACT] First playdate hosted! +200 pts! ';
    }
    // 5 playdates — Social Director title
    if ((config.totalPlaydates || 0) >= 5 && !hasTitle(config, 'Social Director')) {
        giveTitle(config, 'Social Director');
        msg += '[PLAYDATE!] 5 playdates hosted! "Social Director" title unlocked! ';
    }
    // 10 playdates — hat unlock
    if ((config.totalPlaydates || 0) >= 10 && !hasTitle(config, 'Companion Keeper')) {
        giveTitle(config, 'Companion Keeper');
        unlockHat(config, 'title:Companion Keeper');
        msg += '[COMPANION KEEPER] 10 playdates! Hat unlocked! ';
    }
    // Fight-based milestones (totalPlaydateFights tracks heated exchanges)
    if ((config.totalPlaydateFights || 0) >= 5 && !hasTitle(config, 'Instigator')) {
        giveTitle(config, 'Instigator');
        msg += '[SCRAPPER] 5 heated playdate exchanges! "Instigator" title unlocked! ';
    }
    if ((config.totalPlaydateFights || 0) >= 10 && !hasTitle(config, 'Debate Club')) {
        config.unlockedTitles = config.unlockedTitles || [];
        if (!config.unlockedTitles.includes('Debate Club'))
            config.unlockedTitles.push('Debate Club');
        givePoints(config, 300, 'title:Debate Club');
        msg += '[DEBATE CLUB] 10 heated exchanges! +300 pts! ';
    }
    if ((config.totalPlaydateFights || 0) >= 25 && !hasTitle(config, 'Chaos Theory')) {
        config.unlockedTitles = config.unlockedTitles || [];
        if (!config.unlockedTitles.includes('Chaos Theory'))
            config.unlockedTitles.push('Chaos Theory');
        givePoints(config, 150, 'title:Chaos Theory');
        msg += '[CHAOS THEORY] 25 heated exchanges! +150 pts! ';
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
export function checkSocialMilestones(config) {
    let msg = '';
    // First DM
    if ((config.totalDMExchanges || 0) >= 1 && !hasTitle(config, 'You\'ve Got Mail')) {
        config.unlockedTitles = config.unlockedTitles || [];
        if (!config.unlockedTitles.includes('You\'ve Got Mail'))
            config.unlockedTitles.push('You\'ve Got Mail');
        givePoints(config, 100, 'title:You\'ve Got Mail');
        msg += '[YOU\'VE GOT MAIL] First DM exchange! +100 pts! ';
    }
    // 10 DMs — Pen Pals
    if ((config.totalDMExchanges || 0) >= 10 && !hasTitle(config, 'Pen Pals')) {
        config.unlockedTitles = config.unlockedTitles || [];
        if (!config.unlockedTitles.includes('Pen Pals'))
            config.unlockedTitles.push('Pen Pals');
        givePoints(config, 200, 'title:Pen Pals');
        msg += '[PEN PALS] 10 DM exchanges! +200 pts! ';
    }
    // First friendship (any level)
    const friendships = config.friendships || [];
    if (friendships.length >= 1 && !hasTitle(config, 'Making Friends')) {
        config.unlockedTitles = config.unlockedTitles || [];
        if (!config.unlockedTitles.includes('Making Friends'))
            config.unlockedTitles.push('Making Friends');
        givePoints(config, 100, 'title:Making Friends');
        msg += '[MAKING FRIENDS] First friendship formed! +100 pts! ';
    }
    // First BFF — check if any companion has a bestFriendId set
    const companions = config.companions || [];
    const hasBFF = companions.some((c) => c.bestFriendId);
    if (hasBFF && !hasTitle(config, 'Keeper')) {
        giveTitle(config, 'Keeper');
        msg += '[BEST FRIENDS FOREVER] First BFF bond formed! "Keeper" title unlocked! ';
    }
    if (msg)
        saveGlobalConfig(config);
    return msg;
}
/** Every playdate, DM and friendship award that is due. Cheap when there is none. */
export function awardSocialMilestones() {
    const config = getGlobalConfig();
    return (checkPlaydateMilestones(config) + checkSocialMilestones(config)).trim();
}
// ─── diamond egg ───────────────────────────────────────────────────────────────
export function checkDiamondHatch(companion, config) {
    let msg = '';
    if (companion.diamondTier === 'transcendent' && !hasTitle(config, 'Legacy Keeper')) {
        giveTitle(config, 'Legacy Keeper');
        givePoints(config, 3000, 'title:Legacy Keeper');
        msg += '💎 LEGACY KEEPER! First Transcendent unit hatched! +3,000 pts!';
        saveGlobalConfig(config);
    }
    return msg;
}
