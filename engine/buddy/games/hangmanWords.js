/** The rules of Hangman. */
const WORDS = [
    'apple', 'snack', 'happy', 'sleep', 'dream', 'cloud', 'heart', 'smile', 'treat', 'fuzzy',
    'ghost', 'ocean', 'magic', 'flame', 'frost', 'bloom', 'bliss', 'charm', 'cheer', 'crown',
    'dance', 'eagle', 'ember', 'feast', 'fluff', 'gleam', 'glide', 'goose', 'hatch', 'honey',
    'hover', 'jolly', 'jumpy', 'leafy', 'light', 'loyal', 'lucky', 'maple', 'merry', 'misty',
    'mossy', 'muddy', 'nifty', 'nutty', 'otter', 'pansy', 'patch', 'peach', 'perch', 'plump',
    'plush', 'poppy', 'prowl', 'pudgy', 'puppy', 'purrs', 'quail', 'quiet', 'rainy', 'rapid',
    'raven', 'regal', 'robin', 'rocky', 'round', 'royal', 'rusty', 'sandy', 'shiny', 'silky',
    'sleek', 'slime', 'sloth', 'slugs', 'snowy', 'soapy', 'solar', 'spiky', 'squid', 'stern',
    'sweet', 'swift', 'swirl', 'talon', 'tawny', 'tender', 'tiger', 'timid', 'tired', 'toast',
    'total', 'tough', 'trout', 'tuffy', 'tumble', 'tummy', 'twirl', 'ultra', 'vapid', 'vivid',
];
/** The picture for each wrong letter so far. */
export const GALLOWS = [
    // 0 wrong — empty frame
    ['       ', '       ', '       ', '       ', '       ', '       '],
    // 1 wrong — base
    ['       ', '       ', '       ', '       ', '       ', '======='],
    // 2 wrong — pole
    ['  |    ', '  |    ', '  |    ', '  |    ', '  |    ', '======='],
    // 3 wrong — beam
    ['  |----', '  |    ', '  |    ', '  |    ', '  |    ', '======='],
    // 4 wrong — head
    ['  |----', '  | O  ', '  |    ', '  |    ', '  |    ', '======='],
    // 5 wrong — body
    ['  |----', '  | O  ', '  | |  ', '  |    ', '  |    ', '======='],
    // 6 wrong — arms
    ['  |----', '  | O  ', '  |/|\\', '  |    ', '  |    ', '======='],
    // 7 wrong — legs (dead)
    ['  |----', '  | O  ', '  |/|\\', '  |/ \\', '  |    ', '======='],
];
export const MAX_WRONG = 7;
export function pickHangmanWord(exclude) {
    const words = WORDS.filter(word => word !== exclude);
    return words[Math.floor(Math.random() * words.length)];
}
export const newHangmanRun = () => ({ word: pickHangmanWord(), guessed: [], wrong: 0, wins: 0 });
export function guessLetter(s, letter) {
    if (s.guessed.includes(letter))
        return 'again';
    s.guessed.push(letter);
    if (!s.word.includes(letter)) {
        s.wrong++;
        return s.wrong >= MAX_WRONG ? 'dead' : 'miss';
    }
    if (![...s.word].every(c => s.guessed.includes(c)))
        return 'hit';
    s.wins++;
    return 'solved';
}
export function nextHangmanWord(s) {
    s.word = pickHangmanWord(s.word);
    s.guessed = [];
    s.wrong = 0;
}
