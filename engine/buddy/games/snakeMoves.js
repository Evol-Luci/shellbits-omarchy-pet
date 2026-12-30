const MAX_TURN_QUEUE = 2;
const OPPOSITE_DIR = {
    up: 'down',
    down: 'up',
    left: 'right',
    right: 'left',
};
/** Starts with three segments on their way to the right. */
export const newSnakeRun = (head = { x: 10, y: 6 }, food = { x: 15, y: 4 }) => ({
    snake: [head, { ...head, x: head.x - 1 }, { ...head, x: head.x - 2 }], dir: 'right', turns: [], food, score: 0,
});
export const snakeStepMs = (score) => Math.max(80, 200 - score * 5);
/**
 * Buffers up to 2 crisp upcoming turns while discarding duplicate repeats
 * and illegal 180-degree reversals relative to the last planned heading.
 */
export function enqueueSnakeDirection(queue, currentDir, nextDir) {
    const lastPlanned = queue.length > 0 ? queue[queue.length - 1] : currentDir;
    if (nextDir === lastPlanned || nextDir === OPPOSITE_DIR[lastPlanned]) {
        return queue;
    }
    if (queue.length >= MAX_TURN_QUEUE) {
        // Replace the second buffered turn so rapid corrections feel responsive
        const updated = [...queue];
        updated[MAX_TURN_QUEUE - 1] = nextDir;
        return updated;
    }
    return [...queue, nextDir];
}
function randomFood(snake, w, h) {
    const empties = [];
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!snake.some(seg => seg.x === x && seg.y === y))
                empties.push({ x, y });
        }
    }
    return empties[Math.floor(Math.random() * empties.length)] ?? { x: 0, y: 0 };
}
/** One step on a field of `w` by `h`. */
export function crawl(s, w, h) {
    const next = s.turns.shift();
    if (next && OPPOSITE_DIR[next] !== s.dir)
        s.dir = next;
    const head = { ...s.snake[0] };
    if (s.dir === 'up')
        head.y--;
    if (s.dir === 'down')
        head.y++;
    if (s.dir === 'left')
        head.x--;
    if (s.dir === 'right')
        head.x++;
    if (head.x < 0 || head.x >= w || head.y < 0 || head.y >= h)
        return 'crashed';
    const eats = head.x === s.food.x && head.y === s.food.y;
    // The tail moves away, so its tile is free unless the snake grows
    const body = eats ? s.snake : s.snake.slice(0, -1);
    if (body.some(p => p.x === head.x && p.y === head.y))
        return 'crashed';
    s.snake.unshift(head);
    if (!eats) {
        s.snake.pop();
        return 'moved';
    }
    s.score++;
    s.food = randomFood(s.snake, w, h);
    return 'ate';
}
