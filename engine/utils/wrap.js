import stringWidth from '../vendor/string-width.js';
/** Fits words onto lines of at most `width` columns. A longer word gets its own line. */
export function wrap(text, width) {
    return text.split('\n').flatMap((paragraph) => {
        const lines = [];
        let room = 0;
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
            const size = stringWidth(word);
            if (lines.length > 0 && size + 1 <= room) {
                lines[lines.length - 1] += ` ${word}`;
                room -= size + 1;
            }
            else {
                lines.push(word);
                room = width - size;
            }
        }
        return lines;
    });
}
