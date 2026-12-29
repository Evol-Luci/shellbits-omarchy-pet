export const MEDALS = {
    typing: [
        { at: 10, name: 'Bronze', prize: '+500 pts' },
        { at: 20, name: 'Gamer', prize: 'unlocks BitCipher' },
        { at: 40, name: 'Speed Demon', prize: '+2,000 pts' },
    ],
    dance: [
        { at: 8, name: 'Bronze', prize: '+500 pts' },
        { at: 15, name: 'Rhythm', prize: 'unlocks Parrot Protocol' },
        { at: 30, name: 'Choreographer', prize: '+2,000 pts' },
        { at: 50, name: 'Headset', prize: 'a new hat' },
    ],
    snack: [
        { at: 10, name: 'Bronze', prize: 'unlocks 2048' },
        { at: 25, name: 'Snacker', prize: 'unlocks Snake' },
        { at: 50, name: 'Bottomless Pit', prize: '+1,500 pts' },
    ],
    breakout: [
        { at: 300, name: 'Bronze', prize: '+500 pts' },
        { at: 800, name: 'Smasher', prize: 'unlocks Minesweeper' },
        { at: 2000, name: 'Bash King', prize: '+3,000 pts' },
    ],
    hangman: [
        { at: 3, name: 'Bronze', prize: '+300 pts' },
        { at: 8, name: 'Wordsmith', prize: '+1,000 pts' },
        { at: 15, name: 'Lexicographer', prize: '+3,000 pts' },
    ],
    simon: [
        { at: 5, name: 'Bronze', prize: '+300 pts' },
        { at: 10, name: 'Parrot Whisperer', prize: '+1,000 pts' },
        { at: 20, name: 'Mnemonist', prize: '+3,000 pts' },
        { at: 30, name: 'Viking Helm', prize: 'a new hat' },
        { at: 50, name: 'Kabuto', prize: 'a new hat' },
    ],
    snake: [
        { at: 10, name: 'Bronze', prize: '+300 pts' },
        { at: 25, name: 'Slitherer', prize: '+1,000 pts' },
        { at: 50, name: 'Serpent', prize: '+3,000 pts' },
    ],
    memory: [
        { at: 8, name: 'Bronze', prize: 'unlocks Solitaire' },
        { at: 16, name: 'Sharp Mind', prize: '+1,500 pts' },
        { at: 32, name: 'Eidetic', prize: '+3,000 pts' },
    ],
    minesweeper: [
        { at: 20, name: 'Bronze', prize: '+300 pts' },
        { at: 40, name: 'Mine Expert', prize: '+1,500 pts' },
        { at: 80, name: 'Demolitionist', prize: '+3,000 pts' },
    ],
    tiles: [
        { at: 256, name: 'Bronze', prize: '+500 pts' },
        { at: 512, name: 'Mathematician', prize: '+1,500 pts' },
        { at: 2048, name: 'Transcendent', prize: '+10,000 pts' },
    ],
    bitcipher: [
        { at: 3, name: 'Bronze', prize: '+300 pts' },
        { at: 10, name: 'Lexicon', prize: '+1,500 pts' },
        { at: 25, name: 'Verbivore', prize: '+3,000 pts' },
    ],
    mastermind: [
        { at: 3, name: 'Bronze', prize: '+500 pts' },
        { at: 10, name: 'Code Breaker', prize: '+1,500 pts' },
        { at: 25, name: 'Cryptanalyst', prize: '+3,000 pts' },
    ],
    sokoban: [
        { at: 2, name: 'Bronze', prize: '+500 pts' },
        { at: 5, name: 'Puzzle Master', prize: '+2,000 pts' },
        { at: 10, name: 'Grand Puzzler', prize: '+5,000 pts' },
    ],
    battleship: [
        { at: 1, name: 'Bronze', prize: '+300 pts' },
        { at: 5, name: 'Admiral', prize: '+1,500 pts' },
        { at: 15, name: 'Fleet Commander', prize: '+3,000 pts and a hat' },
    ],
    blackjack: [
        { at: 5, name: "Beginner's Luck", prize: '+500 pts' },
        { at: 25, name: 'Card Sharp', prize: '+1,500 pts' },
        { at: 100, name: 'Cardshark', prize: '+3,000 pts' },
    ],
    slots: [
        { at: 1, name: 'First Jackpot', prize: '+300 pts' },
        { at: 5, name: 'Lucky', prize: '+1,000 pts' },
        { at: 20, name: 'One-Armed Bandit', prize: '+3,000 pts' },
    ],
    sectorcrawl: [
        { at: 300, name: 'Bronze', prize: '+400 pts' },
        { at: 800, name: 'Cache Runner', prize: '+1,500 pts' },
        { at: 1100, name: 'Houndmaster', prize: '+3,000 pts' },
        { at: 2000, name: 'Shieldbreaker', prize: '+4,000 pts' },
        { at: 3300, name: 'Kernel Voyager', prize: '+6,000 pts' },
    ],
    solitaire: [
        { at: 1, name: 'Bronze', prize: '+400 pts' },
        { at: 5, name: 'Card Sorter', prize: '+1,500 pts' },
        { at: 15, name: 'Full Deck', prize: '+3,000 pts' },
    ],
    bytestack: [
        { at: 1000, name: 'Junior Sorter', prize: '+300 pts' },
        { at: 50000, name: 'Byte Lord', prize: '+5,000 pts' },
    ],
};
/** The next award in reach from the stored best, or null once all are won. */
export function nextMedal(game, best) {
    const have = Math.max(0, best ?? 0);
    const medal = MEDALS[game]?.find(m => m.at > have);
    if (!medal)
        return null;
    return { ...medal, left: medal.at - have, progress: have / medal.at };
}
