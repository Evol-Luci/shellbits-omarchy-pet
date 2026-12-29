/**
 * Draws a QR code, so that no other program is needed for it. Bytes only, error
 * correction M, versions 1 to 9: up to 180 bytes, which any pairing link fits.
 */
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292];
const CHECK = [10, 16, 26, 18, 24, 16, 18, 22, 22];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5];
const MARKS = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];
const MASKS = [
    (x, y) => (x + y) % 2 === 0,
    (_x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
/** The rows of the code, '1' for dark, without the empty border it needs. Null when the text is too long. */
export function qrRows(text) {
    const data = Buffer.from(text, 'utf8');
    const index = TOTAL.findIndex((total, i) => data.length + 2 <= total - CHECK[i] * BLOCKS[i]);
    if (index < 0)
        return null;
    const bits = withChecks(data, index);
    const size = 21 + index * 4;
    const cells = Array.from({ length: size }, () => Array(size).fill(false));
    const fixed = Array.from({ length: size }, () => Array(size).fill(false));
    const set = (x, y, dark) => {
        if (x < 0 || y < 0 || x >= size || y >= size)
            return;
        cells[y][x] = dark;
        fixed[y][x] = true;
    };
    for (let i = 0; i < size; i++) {
        set(6, i, i % 2 === 0);
        set(i, 6, i % 2 === 0);
    }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
        for (let y = -4; y <= 4; y++)
            for (let x = -4; x <= 4; x++) {
                const ring = Math.max(Math.abs(x), Math.abs(y));
                set(cx + x, cy + y, ring !== 2 && ring !== 4);
            }
    }
    const marks = MARKS[index];
    const last = marks[marks.length - 1];
    for (const cx of marks)
        for (const cy of marks) {
            // The three corners belong to the finder squares
            if ((cx === 6 && cy === 6) || (cx === 6 && cy === last) || (cx === last && cy === 6))
                continue;
            for (let y = -2; y <= 2; y++)
                for (let x = -2; x <= 2; x++)
                    set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
        }
    if (index >= 6) {
        const version = index + 1;
        const info = (version << 12) | remainder(version, 12, 0x1f25);
        for (let i = 0; i < 18; i++) {
            const [a, b] = [size - 11 + (i % 3), Math.floor(i / 3)];
            set(a, b, Boolean((info >> i) & 1));
            set(b, a, Boolean((info >> i) & 1));
        }
    }
    const format = (mask) => {
        // Level M is 00, so the data is only the mask
        const info = ((mask << 10) | remainder(mask, 10, 0x537)) ^ 0x5412;
        const bit = (i) => Boolean((info >> i) & 1);
        for (let i = 0; i < 6; i++) {
            set(8, i, bit(i));
            set(14 - (i + 9), 8, bit(i + 9));
        }
        set(8, 7, bit(6));
        set(8, 8, bit(7));
        set(7, 8, bit(8));
        for (let i = 0; i < 8; i++)
            set(size - 1 - i, 8, bit(i));
        for (let i = 8; i < 15; i++)
            set(8, size - 15 + i, bit(i));
        set(8, size - 8, true);
    };
    format(0);
    let next = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6)
            right = 5;
        const up = ((right + 1) & 2) === 0;
        for (let i = 0; i < size; i++)
            for (const x of [right, right - 1]) {
                const y = up ? size - 1 - i : i;
                if (!fixed[y][x])
                    cells[y][x] = bits[next++] === 1;
            }
    }
    let best = null;
    MASKS.forEach((mask, id) => {
        format(id);
        const rows = cells.map((row, y) => row.map((dark, x) => (dark !== (!fixed[y][x] && mask(x, y)) ? '1' : '0')).join(''));
        const cost = penalty(rows);
        if (!best || cost < best.cost)
            best = { rows, cost };
    });
    return best.rows;
}
/** The data in its blocks with their check bytes, interleaved, as bits. */
function withChecks(data, index) {
    const room = TOTAL[index] - CHECK[index] * BLOCKS[index];
    const bits = [];
    const put = (value, count) => { for (let i = count - 1; i >= 0; i--)
        bits.push((value >> i) & 1); };
    put(4, 4);
    put(data.length, 8);
    for (const byte of data)
        put(byte, 8);
    put(0, 4);
    const bytes = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
    for (let pad = 0xec; bytes.length < room; pad ^= 0xec ^ 0x11)
        bytes.push(pad);
    const count = BLOCKS[index];
    const short = Math.floor(room / count);
    const longFrom = count - (room % count);
    const blocks = [];
    for (let i = 0, at = 0; i < count; i++) {
        const length = short + (i >= longFrom ? 1 : 0);
        blocks.push(bytes.slice(at, at + length));
        at += length;
    }
    const checks = blocks.map((block) => checkBytes(block, CHECK[index]));
    const out = [];
    for (let i = 0; i <= short; i++)
        for (const block of blocks)
            if (i < block.length)
                out.push(block[i]);
    for (let i = 0; i < CHECK[index]; i++)
        for (const check of checks)
            out.push(check[i]);
    return out.flatMap((byte) => Array.from({ length: 8 }, (_, i) => (byte >> (7 - i)) & 1));
}
function multiply(a, b) {
    let out = 0;
    for (let i = 7; i >= 0; i--)
        out = ((out << 1) ^ ((out >> 7) * 0x11d)) ^ (((b >> i) & 1) * a);
    return out;
}
function checkBytes(block, count) {
    const divisor = [...Array(count - 1).fill(0), 1];
    for (let i = 0, root = 1; i < count; i++, root = multiply(root, 2)) {
        for (let j = 0; j < count; j++)
            divisor[j] = multiply(divisor[j], root) ^ (divisor[j + 1] ?? 0);
    }
    const rest = Array(count).fill(0);
    for (const byte of block) {
        const factor = byte ^ rest.shift();
        rest.push(0);
        divisor.forEach((d, i) => { rest[i] ^= multiply(d, factor); });
    }
    return rest;
}
function remainder(value, bits, divisor) {
    let rest = value;
    for (let i = 0; i < bits; i++)
        rest = (rest << 1) ^ ((rest >> (bits - 1)) * divisor);
    return rest;
}
/** How hard a pattern is to read, by the standard's four rules. */
function penalty(rows) {
    const size = rows.length;
    const columns = rows.map((_, x) => rows.map((row) => row[x]).join(''));
    let cost = 0;
    for (const line of [...rows, ...columns]) {
        for (const run of line.match(/0{5,}|1{5,}/g) ?? [])
            cost += run.length - 2;
        cost += 40 * (line.match(/(?=00001011101|10111010000)/g) ?? []).length;
    }
    for (let y = 0; y < size - 1; y++)
        for (let x = 0; x < size - 1; x++) {
            const pair = rows[y].slice(x, x + 2);
            if (pair[0] === pair[1] && pair === rows[y + 1].slice(x, x + 2))
                cost += 3;
        }
    const dark = rows.join('').replace(/0/g, '').length / (size * size);
    return cost + Math.floor(Math.abs(dark - 0.5) * 20) * 10;
}
