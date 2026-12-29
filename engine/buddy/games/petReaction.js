/** How long a cheer or an ouch lasts before the pet goes back to watching. */
export const REACTION_MS = 1400;
/** What just happened between two updates, if anything did. */
export function momentReaction(prev, next) {
    // A drop in lives wins over a point scored in the same moment.
    if (prev.lives !== undefined && next.lives !== undefined && next.lives < prev.lives)
        return 'ouch';
    if (prev.score !== undefined && next.score !== undefined && next.score > prev.score)
        return 'cheer';
    return null;
}
/** The reaction to show: the end of a run first, then the moment, then the mood. */
export function currentReaction(signals, moment) {
    if (signals.phase === 'won')
        return 'won';
    if (signals.phase === 'lost')
        return 'lost';
    if (signals.phase === 'paused')
        return 'paused';
    if (moment)
        return moment;
    return signals.danger ? 'worried' : 'watching';
}
const EYES = {
    cheer: '^',
    won: '^',
    ouch: '>',
    worried: 'O',
    lost: ';',
    paused: '-',
};
export function reactionEye(reaction) {
    return EYES[reaction];
}
/** Short enough for one line of the narrowest side panel. */
const LINES = {
    watching: ['You can do it!', 'I am watching.', 'Nice and steady.', 'Eyes on it.'],
    cheer: ['Yes!', 'Nice one!', 'Again!', 'So good!', 'Woo!'],
    ouch: ['Ouch!', 'Oh no!', 'Shake it off!', 'That stung.'],
    worried: ['Careful now...', 'This is tight!', 'I cannot look!'],
    paused: ['Taking a break.'],
    won: ['We did it!', 'Champions!'],
    lost: ['Good try!', 'Next time!'],
};
export function reactionLine(reaction, seed) {
    const lines = LINES[reaction];
    return lines[Math.abs(Math.floor(seed)) % lines.length];
}
