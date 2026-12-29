// In‑memory circular buffer for the last 20 ticker entries
const tickerStore = [];
/**
 * Push a new ticker message.
 * Stores the message together with the current timestamp and ensures the
 * store never exceeds 20 entries.
 */
export function pushTicker(msg) {
    const entry = {
        timestamp: Date.now(),
        message: msg,
    };
    tickerStore.push(entry);
    if (tickerStore.length > 20) {
        // Remove oldest entries to keep the size at 20
        tickerStore.splice(0, tickerStore.length - 20);
    }
}
/** HTTP GET handler that returns the current ticker store as JSON */
export function handleTicker(_, res) {
    const payload = JSON.stringify(tickerStore);
    res.setHeader('Content-Type', 'application/json');
    res.writeHead(200);
    res.end(payload);
}
