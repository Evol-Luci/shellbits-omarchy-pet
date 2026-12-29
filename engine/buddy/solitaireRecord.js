export function solitaireRecord({ solitaire, highScores }) {
    // Saves from before the phone app only have the high score
    return { badges: {}, ...solitaire, totalClears: Math.max(solitaire?.totalClears ?? 0, highScores?.solitaire ?? 0) };
}
export const SOLITAIRE_BADGES = {
    three: { name: 'Three at a Time', text: 'Clear a Draw 3 deal in Solitaire.' },
    quick: { name: 'Quick Sort', text: 'Clear a Solitaire deal in under 3 minutes.' },
    notakebacks: { name: 'No Take-Backs', text: 'Clear a Solitaire deal without undo, hints or starting over.' },
    second: { name: 'Second Look', text: 'Clear a Solitaire deal that you started over.' },
};
export const SOLITAIRE_BADGE_IDS = Object.keys(SOLITAIRE_BADGES);
