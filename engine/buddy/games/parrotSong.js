export const PARROT_LABELS = ['↑', '↓', '←', '→'];
export const PARROT_COLORS = ['cyan', 'green', 'yellow', 'magenta'];
/** Before the first one lights up. */
export const SHOW_DELAY_MS = 350;
export const LIT_MS = 540;
export const DARK_MS = 230;
/** How long a pad stays lit after a right press. */
export const PRESS_MS = 240;
export const NEXT_ROUND_MS = 550;
export const newParrotRun = () => addStep({ sequence: [], playerPos: 0, score: 0 });
export function addStep(s) {
    s.sequence.push(Math.floor(Math.random() * 4));
    s.playerPos = 0;
    return s;
}
export function answer(s, pressed) {
    if (pressed !== s.sequence[s.playerPos])
        return 'wrong';
    s.playerPos++;
    if (s.playerPos < s.sequence.length)
        return 'right';
    s.score = s.sequence.length;
    return 'round';
}
