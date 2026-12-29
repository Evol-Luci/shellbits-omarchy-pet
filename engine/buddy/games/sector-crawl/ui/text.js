/** Text helpers that need no terminal, so the phone app can use them too. */
export function wrapText(text, width) {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
        if (line && line.length + 1 + word.length > width) {
            lines.push(line);
            line = word;
        }
        else
            line = line ? `${line} ${word}` : word;
    }
    if (line)
        lines.push(line);
    return lines;
}
export const bar = (value, max, width) => {
    const full = Math.max(0, Math.min(width, Math.ceil((value / Math.max(1, max)) * width)));
    return '█'.repeat(full) + '░'.repeat(width - full);
};
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
