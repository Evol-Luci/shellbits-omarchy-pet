const SUITS = ['♠', '♥', '♦', '♣'];
const LABELS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10, 11];
export const MIN_WAGER = 15;
export const MAX_WAGER = 500;
export const STEP = 15;
export function makeDeck() {
    const deck = [];
    for (const suit of SUITS)
        for (let i = 0; i < 13; i++)
            deck.push({ suit, value: VALUES[i], label: LABELS[i] });
    // shuffle
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}
export function handValue(hand) {
    let total = hand.reduce((s, c) => s + c.value, 0);
    let aces = hand.filter(c => c.label === 'A').length;
    while (total > 21 && aces > 0) {
        total -= 10;
        aces--;
    }
    return total;
}
/** Decides a finished round. `payout` is everything returned, the stake included. */
export function settleRound(player, dealer, stake) {
    const pv = handValue(player);
    const dv = handValue(dealer);
    if (pv > 21)
        return { outcome: 'bust', payout: 0 };
    const playerNatural = pv === 21 && player.length === 2;
    const dealerNatural = dv === 21 && dealer.length === 2;
    if (playerNatural && !dealerNatural)
        return { outcome: 'blackjack', payout: Math.floor(stake * 2.5) };
    if (dealerNatural && !playerNatural)
        return { outcome: 'lose', payout: 0 };
    if (dv > 21 || pv > dv)
        return { outcome: 'win', payout: stake * 2 };
    if (pv === dv)
        return { outcome: 'push', payout: stake };
    return { outcome: 'lose', payout: 0 };
}
/** Deals from `s.deck`, or from a new one before it runs out. */
export function dealCard(s) {
    if (s.deck.length < 15)
        s.deck = makeDeck();
    return s.deck.pop();
}
export const DEALER_STANDS = 17;
export function roundText(outcome, stake, net) {
    if (outcome === 'bust')
        return `Bust! You lose ${stake} pts.`;
    if (outcome === 'push')
        return 'Push. Your bet is returned.';
    if (outcome === 'lose')
        return `Dealer wins. You lose ${stake} pts.`;
    return `${outcome === 'blackjack' ? 'Blackjack!' : 'You win!'} +${net} pts.`;
}
