/** The rules of Snack Catcher. Distances are in columns and rows. */
export const PADDLE_WIDTH = 9;
/** Columns per second. */
export const MAX_SPEED_CPS = 44;
const dropSnack = (width) => ({ x: Math.floor(Math.random() * (width - 2)), y: 0 });
export const newSnackRun = (width) => ({
    buddyX: Math.floor((width - PADDLE_WIDTH) / 2), snack: dropSnack(width), score: 0, snackAccumMs: 0,
});
/** Falling cadence: ramps smoothly from 400ms/row down to 128ms/row. */
export const snackStepMs = (score) => Math.max(128, (25 - Math.floor(score / 3)) * 16);
/** Lets the snack fall for a moment. A missed one ends the run. */
export function fall(s, dtMs, width, height) {
    const stepMs = snackStepMs(s.score);
    s.snackAccumMs += dtMs;
    if (s.snackAccumMs < stepMs)
        return 'falling';
    s.snackAccumMs -= stepMs;
    s.snack.y += 1;
    if (s.snack.y < height - 1)
        return 'falling';
    const snackCenter = s.snack.x + 1; // 🍎 is 2 chars wide, center is x+1
    const paddleStart = Math.round(s.buddyX);
    if (snackCenter < paddleStart || snackCenter > paddleStart + PADDLE_WIDTH + 1)
        return 'missed';
    s.score += 1;
    s.snack = dropSnack(width);
    return 'caught';
}
