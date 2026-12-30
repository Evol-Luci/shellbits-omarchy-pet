/** What Speed Typer asks for, and how long there is to type it. */
const WORDS = ['apple', 'snack', 'happy', 'sleep', 'dream', 'cloud', 'star', 'moon', 'smart', 'brave', 'quick', 'fetch', 'treat', 'jump', 'sweet', 'fuzzy', 'warm', 'glow', 'spark', 'heart', 'smile', 'chill', 'drink', 'water', 'clean', 'grass', 'purr', 'bark', 'run', 'play', 'love', 'food', 'soft', 'cozy', 'rest', 'paws', 'tail', 'bone', 'toy', 'ball', 'walk', 'park', 'tree', 'sun', 'friend', 'home', 'care', 'pet', 'good', 'joy'];
const SENTENCES = ['I am your ShellBit', 'Let us play a game', 'Can I have a snack', 'You are my friend', 'What a wonderful day', 'Time for a walk', 'I love to sleep', 'Catch the ball', 'Good boy', 'Fetch the stick', 'Rub my belly', 'I am very hungry', 'Let us take a nap', 'You make me happy', 'A sunny day outside', 'Running in the park', 'Such a good pet', 'Time for dinner', 'Clean my room', 'Sing a song', 'Look at the stars', 'A beautiful morning', 'Let us go explore', 'Where is my toy', 'I need some water'];
const LETTERS = ['f', 'j', 'k', 'd', 's', 'a', 'l', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'z', 'x', 'c', 'v', 'b', 'n', 'm'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
/** Letters first, then words, then sentences. A better record makes the first two last longer. */
export function nextTarget(wins, best) {
    if (wins >= Math.max(20, Math.floor(best * 0.5)))
        return pick(SENTENCES);
    if (wins >= Math.max(5, Math.floor(best * 0.2)))
        return pick(WORDS);
    return pick(LETTERS);
}
export function timeFor(wins, target) {
    const chars = target.length;
    const base = 2500 + chars * 400;
    const speedup = Math.min(1500, wins * 50);
    return Math.max(800 + chars * 150, base - speedup);
}
