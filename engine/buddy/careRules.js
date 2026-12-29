// Single source of truth for when a care action is allowed. The game logic
// (feedBuddy, /play, the TUI action hints) and the AI system prompt both read
// these, so the pet never asks for something the game will then refuse.
/** feedBuddy refuses below this hunger value ("I'm still full!"). */
export const FEED_FULL_BELOW = 10;
/** feedBuddy refuses at this many messes ("too messy here"). */
export const FEED_MESSY_AT = 3;
/** /play refuses above this hunger value. */
export const PLAY_TOO_HUNGRY_ABOVE = 50;
export function isTooFullToEat(c) {
    return (c.hunger ?? 0) < FEED_FULL_BELOW;
}
export function isTooMessyToEat(c) {
    return (c.poopCount ?? 0) >= FEED_MESSY_AT;
}
export function canFeed(c) {
    return !c.isDeepSleep && !isTooMessyToEat(c) && !isTooFullToEat(c);
}
export function canClean(c) {
    return (c.poopCount ?? 0) > 0;
}
export function canHeal(c) {
    return !!c.isDeepSleep || !!c.isSick || (c.health ?? 100) < 100;
}
export function playRefusal(c) {
    if (c.isDeepSleep)
        return null;
    if (c.isSick)
        return 'sick';
    if ((c.hunger ?? 0) > PLAY_TOO_HUNGRY_ABOVE)
        return 'hungry';
    return null;
}
/**
 * Plain-language lines for the AI prompt saying what the pet can and cannot
 * want right now, matching the refusals above exactly.
 */
export function describeCareLimits(c) {
    const hunger = Math.round(c.hunger ?? 0);
    const lines = [];
    if (isTooFullToEat(c)) {
        lines.push('Food: your belly is FULL. Feeding would be refused right now, so do NOT ask for food or snacks and do NOT say you are hungry or starving.');
    }
    else if (isTooMessyToEat(c)) {
        lines.push('Food: your space is too messy to eat in. Ask to be cleaned up before asking for food.');
    }
    else if (hunger >= 80) {
        lines.push('Food: you are very hungry and really want a meal.');
    }
    else if (hunger >= 50) {
        lines.push('Food: you are hungry and would like to eat.');
    }
    else {
        lines.push('Food: you are not hungry. You could nibble a snack if offered, but do not beg for food.');
    }
    if (!canClean(c)) {
        lines.push('Cleaning: your space is spotless. Do not complain about mess or ask to be cleaned.');
    }
    else {
        lines.push('Cleaning: there is a mess in your space that you would like cleaned.');
    }
    if (c.isSick) {
        lines.push('Medicine: you are sick and would like medicine.');
    }
    else if (!canHeal(c)) {
        lines.push('Medicine: you are perfectly healthy. Do not ask for medicine or say you feel sick.');
    }
    else {
        lines.push('Medicine: you are a little worn down but not sick.');
    }
    const refusal = playRefusal(c);
    if (refusal === 'sick') {
        lines.push('Games: you are too sick to play. Do not invite games.');
    }
    else if (refusal === 'hungry') {
        lines.push('Games: you are too hungry to play. Do not invite games; food comes first.');
    }
    else {
        lines.push('Games: you are up for playing.');
    }
    return lines;
}
