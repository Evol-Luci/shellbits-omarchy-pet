/** The reels of the Slot Machine and what they pay. The bets are those of Blackjack. */
// Reel symbols — companion-themed
export const REELS = ['🐤', '🦆', '🐙', '🦉', '🐌', '🌟', '💎', '🎰'];
export const PAYOUTS = {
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
export function spin() {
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
/** Three of a kind. */
export const isJackpot = (slots) => PAYOUTS[slots.join('')] !== undefined;
