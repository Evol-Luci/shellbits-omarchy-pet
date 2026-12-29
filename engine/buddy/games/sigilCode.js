/** The rules of Sigil Cracker. */
export const SYMBOLS = ['●', '◆', '▲', '★', '✿', '♥'];
export const COLORS_FOR = ['red', 'yellow', 'cyan', 'magenta', 'green', 'white'];
export const CODE_LEN = 4;
export const MAX_ATTEMPTS = 8;
export function randomCode() {
    return Array.from({ length: CODE_LEN }, () => Math.floor(Math.random() * SYMBOLS.length));
}
/** How many symbols sit in the right slot, and how many others are in the code but in another slot. */
export function scorePegs(guess, code) {
    let blacks = 0;
    const remainG = [...guess];
    const remainC = [...code];
    for (let i = 0; i < CODE_LEN; i++) {
        if (guess[i] === code[i]) {
            blacks++;
            remainG[i] = -1;
            remainC[i] = -1;
        }
    }
    let whites = 0;
    for (let i = 0; i < CODE_LEN; i++) {
        if (remainG[i] === -1)
            continue;
        const j = remainC.indexOf(remainG[i]);
        if (j !== -1) {
            whites++;
            remainC[j] = -1;
        }
    }
    return { blacks, whites };
}
