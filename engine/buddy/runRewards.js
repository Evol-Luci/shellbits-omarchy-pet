export const RUN_RULES = {
    snack: { points: 6, per: 1, cap: 300, unit: ['catch', 'catches'] },
    typing: { points: 10, per: 1, cap: 400, unit: ['word', 'words'] },
    dance: { points: 6, per: 1, cap: 300, unit: ['step', 'steps'] },
    breakout: { points: 1, per: 5, cap: 400, unit: ['score', 'score'] },
    hangman: { points: 25, per: 1, cap: 400, unit: ['word', 'words'], lifetime: true },
    snake: { points: 6, per: 1, cap: 300, unit: ['snack', 'snacks'] },
    memory: { points: 8, per: 1, cap: 400, unit: ['pair', 'pairs'] },
    minesweeper: { points: 1, per: 1, cap: 100, unit: ['safe tile', 'safe tiles'], finishBonus: 150 },
    tiles: { points: 1, per: 25, cap: 500, unit: ['score', 'score'], finishBonus: 250 },
    bitcipher: { points: 40, per: 1, cap: 400, unit: ['cipher', 'ciphers'], lifetime: true },
    mastermind: { points: 50, per: 1, cap: 400, unit: ['code', 'codes'], lifetime: true },
    simon: { points: 10, per: 1, cap: 300, unit: ['round', 'rounds'] },
    sokoban: { points: 50, per: 1, cap: 500, unit: ['new puzzle', 'new puzzles'], lifetime: true },
    battleship: { points: 75, per: 1, cap: 450, unit: ['victory', 'victories'], lifetime: true },
    // One Act takes about as long as another game and pays about as much (330). All three clear at about 3,400.
    sectorcrawl: { points: 1, per: 3, cap: 1000, unit: ['score', 'score'] },
    solitaire: { points: 2, per: 1, cap: 104, unit: ['card home', 'cards home'], finishBonus: 150, lifetime: true },
    bytestack: { points: 1, per: 20, cap: 500, unit: ['score', 'score'] },
};
/** From this many base points a run counts as a good one. */
export const GOOD_RUN_POINTS = 50;
export const RECORD_MULTIPLIER = 1.5;
export function runPayout({ game, score, finished, newHighScore }) {
    const rule = RUN_RULES[game];
    const units = Math.max(0, Math.floor(Number(score) || 0));
    if (!rule || units === 0)
        return { tier: 'none', base: 0, happiness: 0, record: false, scoreText: '' };
    const record = Boolean(newHighScore) && !rule.lifetime;
    let base = Math.min(rule.cap, Math.floor((units * rule.points) / rule.per));
    if (finished && rule.finishBonus)
        base += rule.finishBonus;
    if (record)
        base = Math.floor(base * RECORD_MULTIPLIER);
    // Any run that scored pays something.
    base = Math.max(1, base);
    const good = record || Boolean(finished && rule.finishBonus) || base >= GOOD_RUN_POINTS;
    return {
        tier: good ? 'good' : 'ok',
        base,
        happiness: good ? 15 : 5,
        record,
        scoreText: `${units.toLocaleString('en-US')} ${rule.unit[units === 1 ? 0 : 1]}`,
    };
}
/** One-line rule for the arcade menu, e.g. "10 pts per word, up to 400 a run." */
export function describeRunRule(game) {
    const rule = RUN_RULES[game];
    if (!rule)
        return '';
    const unit = rule.unit[0] === 'score' ? 'score' : rule.unit[0];
    const rate = rule.per === 1
        ? `${rule.points} ${rule.points === 1 ? 'pt' : 'pts'} per ${unit}`
        : `${rule.points} pt per ${rule.per} ${unit}`;
    let text = `${rate}, up to ${rule.cap} a run.`;
    if (rule.finishBonus)
        text += ` Full clear +${rule.finishBonus}.`;
    if (!rule.lifetime)
        text += ' New best pays 1.5x.';
    return text;
}
