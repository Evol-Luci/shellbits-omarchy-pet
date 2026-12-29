const DAY_MS = 86_400_000;
/** Keys that end in a date are dropped after this many days, so the list stays short. */
const KEEP_DAYS = 60;
function remember(config, key, points) {
    const paid = (config.paidOnce ??= {});
    if (/:\d{4}-\d\d-\d\d$/.test(key)) {
        const oldest = new Date(Date.parse(key.slice(-10)) - KEEP_DAYS * DAY_MS).toISOString().slice(0, 10);
        for (const old of Object.keys(paid))
            if (/:\d{4}-\d\d-\d\d$/.test(old) && old.slice(-10) < oldest)
                delete paid[old];
    }
    paid[key] = points;
}
export function givePoints(config, points, key) {
    config.globalPoints = (config.globalPoints || 0) + points;
    config.lifetimePoints = (config.lifetimePoints || 0) + points;
    remember(config, key, points);
}
/** For what can be bought once: two devices that both bought it get one price back. */
export function payOnce(config, cost, key) {
    config.globalPoints = (config.globalPoints || 0) - cost;
    remember(config, key, -cost);
}
