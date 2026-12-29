/** The rules of Pet Bash. Distances are in columns and rows. */
export const FIELD_WIDTH = 34;
export const FIELD_HEIGHT = 16;
export const PADDLE_WIDTH = 5;
/** Columns per second. */
export const PADDLE_SPEED_NORMAL = 30;
export function newBashRun() {
    const s = {
        ballX: 16, ballY: FIELD_HEIGHT - 2, dx: 0.75, dy: -1, paddleX: 14, blocks: [], fallingTreats: [],
        lives: 3, score: 0, level: 1, gameOver: false, waiting: true, ballAccumMs: 0,
    };
    buildLevel(s);
    return s;
}
/** Puts the ball back on the paddle. */
export function holdBall(s) {
    s.ballX = Math.round(s.paddleX) + Math.floor(PADDLE_WIDTH / 2);
    s.ballY = FIELD_HEIGHT - 2;
}
function buildLevel(s) {
    s.blocks = [];
    const rows = Math.min(8, 2 + s.level);
    for (let y = 1; y <= rows; y++) {
        for (let x = 2; x < FIELD_WIDTH - 2; x += 4) {
            if (Math.random() < 0.8)
                s.blocks.push({ x, y, broken: false });
        }
    }
    // Guarantee at least one block exists even on unlucky RNG rolls
    if (s.blocks.length === 0)
        s.blocks.push({ x: Math.floor(FIELD_WIDTH / 2) - 1, y: 2, broken: false });
    holdBall(s);
    s.ballAccumMs = 0;
    s.waiting = true;
}
export function launchBall(s, direction) {
    s.waiting = false;
    s.dx = direction * 0.75;
    s.dy = -1;
    s.ballAccumMs = 0;
}
export const ballStepMs = (level) => Math.max(52, 105 - (level - 1) * 8);
/** Lets the ball fly for a moment. The paddle must be in its place already. */
export function fly(s, dtMs) {
    if (s.waiting) {
        holdBall(s);
        return;
    }
    const stepMs = ballStepMs(s.level);
    s.ballAccumMs += dtMs;
    while (s.ballAccumMs >= stepMs && !s.gameOver && !s.waiting) {
        s.ballAccumMs -= stepMs;
        stepBall(s);
    }
}
function stepBall(s) {
    const paddleLeft = Math.round(s.paddleX);
    let nextX = s.ballX + s.dx;
    let nextY = s.ballY + s.dy;
    // Side walls
    if (nextX <= 0) {
        s.dx = Math.abs(s.dx);
        nextX = 0;
    }
    else if (nextX >= FIELD_WIDTH - 1) {
        s.dx = -Math.abs(s.dx);
        nextX = FIELD_WIDTH - 1;
    }
    // Ceiling
    if (nextY <= 0) {
        s.dy = Math.abs(s.dy);
        nextY = 0;
    }
    // Paddle row
    if (nextY >= FIELD_HEIGHT - 1) {
        const hitCol = Math.round(nextX);
        if (hitCol >= paddleLeft - 1 && hitCol <= paddleLeft + PADDLE_WIDTH) {
            // 5-zone directional bounce for genuine aiming control
            const rel = (nextX - (paddleLeft + (PADDLE_WIDTH - 1) / 2)) / (PADDLE_WIDTH / 2);
            s.dy = -1;
            if (rel <= -0.65)
                s.dx = -1.15;
            else if (rel <= -0.2)
                s.dx = -0.75;
            else if (rel >= 0.65)
                s.dx = 1.15;
            else if (rel >= 0.2)
                s.dx = 0.75;
            else
                s.dx = (s.dx >= 0 ? 1 : -1) * 0.55;
            nextY = FIELD_HEIGHT - 2;
        }
        else {
            // Missed — lose a life, enter waiting state
            s.lives -= 1;
            if (s.lives <= 0) {
                s.gameOver = true;
                return;
            }
            s.waiting = true;
            holdBall(s);
            s.ballAccumMs = 0;
            return;
        }
    }
    // Block collision
    const roundedX = Math.round(nextX);
    const roundedY = Math.round(nextY);
    const hitBlock = s.blocks.find(b => !b.broken && roundedX >= b.x && roundedX <= b.x + 1 && Math.abs(b.y - roundedY) <= 0.5);
    if (hitBlock) {
        hitBlock.broken = true;
        // Reflect horizontally if hitting the side of a block, vertically otherwise
        if (Math.round(s.ballY) === hitBlock.y)
            s.dx *= -1;
        else
            s.dy *= -1;
        s.score += 10;
        if (Math.random() < 0.3)
            s.fallingTreats.push({ x: hitBlock.x, y: hitBlock.y });
    }
    s.ballX = nextX;
    s.ballY = nextY;
    // Falling treats
    s.fallingTreats.forEach(t => { t.y += 0.5; });
    const isCaught = (t) => t.y >= FIELD_HEIGHT - 1 && Math.round(t.x) >= paddleLeft && Math.round(t.x) <= paddleLeft + PADDLE_WIDTH;
    s.score += s.fallingTreats.filter(isCaught).length * 25;
    s.fallingTreats = s.fallingTreats.filter(t => t.y < FIELD_HEIGHT && !isCaught(t));
    if (s.blocks.every(b => b.broken)) {
        s.level += 1;
        buildLevel(s);
    }
}
