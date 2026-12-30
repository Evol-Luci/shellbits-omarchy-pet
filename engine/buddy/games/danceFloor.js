/** The rules of Dance Party. Arrows move down one row per beat. */
/** Standard rhythm lane order: Left, Down, Up, Right (matches ← ↓ ↑ → and A S W D). */
export const LANE_LABELS = ['←', '↓', '↑', '→'];
const LANES = [0, 1, 2, 3];
/** How many rows count as a hit, up to the last one. */
const HIT_ROWS = 3;
export const newDanceRun = () => ({
    arrows: [], lives: 3, score: 0, streak: 0, tickCount: 0, nextId: 0, flashHit: [0, 0, 0, 0], feedback: '', feedbackTicks: 0,
});
export const beatMs = (score) => Math.max(70, 140 - score * 0.75);
function say(s, feedback) {
    s.feedback = feedback;
    s.feedbackTicks = 3;
}
/** One beat. `last` is the bottom row. Returns false when the last life is gone. */
export function beat(s, last) {
    s.tickCount++;
    s.arrows.forEach(a => { if (!a.hit)
        a.y++; });
    const missed = s.arrows.filter(a => a.y > last && !a.hit).length;
    if (missed > 0) {
        s.lives -= missed;
        s.streak = 0;
        say(s, 'MISS!');
    }
    s.arrows = s.arrows.filter(a => a.y <= last && !a.hit);
    s.flashHit = s.flashHit.map(n => Math.max(0, n - 1));
    if (s.feedbackTicks > 0) {
        s.feedbackTicks--;
        if (s.feedbackTicks === 0)
            s.feedback = '';
    }
    if (missed > 0 && s.lives <= 0)
        return false;
    const spawnFreq = Math.max(3, 10 - Math.floor(s.score / 20));
    if (s.tickCount % spawnFreq === 0) {
        const count = (s.score > 50 && Math.random() < 0.3) ? 2 : 1;
        const lanes = [...LANES].sort(() => Math.random() - 0.5).slice(0, count);
        lanes.forEach(lane => { s.arrows.push({ id: s.nextId++, lane, y: 0, hit: false }); });
    }
    return true;
}
/** A step in a lane takes its lowest arrow in the hit zone. */
export function step(s, lane, last) {
    const arrow = s.arrows
        .filter(a => !a.hit && a.lane === lane && a.y > last - HIT_ROWS && a.y <= last)
        .reduce((low, a) => (low && low.y >= a.y ? low : a), null);
    if (!arrow) {
        s.streak = 0;
        say(s, 'MISS!');
        return false;
    }
    arrow.hit = true;
    s.score++;
    s.streak++;
    s.flashHit[lane] = 3;
    say(s, arrow.y >= last - 1 ? 'PERFECT!' : 'GOOD!');
    return true;
}
