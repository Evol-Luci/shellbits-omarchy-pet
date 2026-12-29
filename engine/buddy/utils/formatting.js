import stringWidth from '../../vendor/string-width.js';
// Fixed-width column logic to prevent borders from "jumping"
// when text length changes
/**
 * Pads or truncates text to exact width with spaces
 */
export function formatLine(text, width) {
    const visualWidth = stringWidth(text);
    if (visualWidth >= width) {
        // Basic truncation that respects characters but might be off by 1 visual cell
        let truncated = text;
        while (stringWidth(truncated) > width && truncated.length > 0) {
            truncated = truncated.slice(0, -1);
        }
        return truncated;
    }
    return text + ' '.repeat(width - visualWidth);
}
/**
 * Centers text within a fixed width
 */
export function centerText(text, width) {
    const visualWidth = stringWidth(text);
    if (visualWidth >= width)
        return text.slice(0, width);
    const padding = width - visualWidth;
    const left = Math.floor(padding / 2);
    const right = padding - left;
    return ' '.repeat(left) + text + ' '.repeat(right);
}
/**
 * Creates a filled row with left and right sections
 */
export function createRow(left, right, width, separator = ' ') {
    const visualLeft = stringWidth(left);
    const available = width - visualLeft - stringWidth(separator);
    if (available <= 0)
        return formatLine(left, width);
    return left + separator + formatLine(right, available);
}
/**
 * Creates a diagnostic row with dot padding (e.g. HUNGER...........[ 08% ])
 */
export function createDiagnosticRow(label, value, width, padChar = '.') {
    const visualLabel = stringWidth(label);
    const visualValue = stringWidth(value);
    const paddingLength = width - visualLabel - visualValue;
    if (paddingLength <= 0)
        return `${label} ${value}`;
    return `${label}${padChar.repeat(paddingLength)}${value}`;
}
/**
 * Creates a decorative separator line
 */
/**
 * Returns a string of `char` repeated `width` times.
 */
export function separator(char, width) {
    return char.repeat(width);
}
/**
 * Creates a bordered box with title
 */
export function createGachonBox(lines, width, title, borderColor = '─', cornerChars = { tl: '┌', tr: '┐', bl: '└', br: '┘' }) {
    const result = [];
    // Top border
    if (title) {
        const titleText = ` ${title} `;
        const visualTitleWidth = stringWidth(titleText);
        const sideWidth = Math.floor((width - 2 - visualTitleWidth) / 2);
        result.push(cornerChars.tl +
            borderColor.repeat(sideWidth) +
            titleText +
            borderColor.repeat(width - 2 - sideWidth - visualTitleWidth) +
            cornerChars.tr);
    }
    else {
        result.push(cornerChars.tl + borderColor.repeat(width - 2) + cornerChars.tr);
    }
    // Content lines
    for (const line of lines) {
        const padded = formatLine(line, width - 2);
        result.push(`│${padded}│`);
    }
    // Bottom border
    result.push(cornerChars.bl + borderColor.repeat(width - 2) + cornerChars.br);
    return result;
}
