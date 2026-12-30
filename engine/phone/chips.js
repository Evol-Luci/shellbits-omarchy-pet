/**
 * Blackjack on the phone is played with chips. They live on one phone only and
 * are never in a sync, so no other device can bet or spend them too. The points
 * for them come from what this phone may spend alone, or else from the PC,
 * together with a sync (see `buy` in protocol.ts).
 */
export const MOST_CHIPS = 3000;
const ITEM = /^chips-([1-9]\d{0,3})$/;
export const chipsItem = (amount) => `chips-${amount}`;
/** How many chips an item in `buy` stands for, or 0 when it is something else. */
export function chipsIn(item) {
    const amount = Number(typeof item === 'string' ? ITEM.exec(item)?.[1] ?? 0 : 0);
    return amount <= MOST_CHIPS ? amount : 0;
}
/** Takes the points for chips. Never more than there are. */
export function payForChips(config, amount) {
    const points = config.globalPoints ?? 0;
    if (!(amount > 0) || points < amount)
        return false;
    config.globalPoints = points - amount;
    return true;
}
/** Puts chips on this phone's table. Changes only `config`. */
export function addChips(config, amount) {
    config.phoneTable = { ...config.phoneTable, chips: (config.phoneTable?.chips ?? 0) + amount };
}
