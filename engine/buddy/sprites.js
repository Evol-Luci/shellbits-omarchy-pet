import { EGG_PETS } from './petArt.js';
// ── Sprite canvas contract ───────────────────────────────────────────────
// Every species has exactly 3 animation frames, and every frame of a species
// has the same number of rows. Rows are authored at most 12 display columns
// wide and padded to exactly 12 at render time.
//
//   row 0      FX slot. Decoration only (sparkles, bubbles, smoke, Zs). It may
//              be blank. It must never hold a body part, because a hat
//              replaces this row in every frame.
//   rows 1..N  Body. Row 1 is the top of the head (ears, horns, cap, antennae
//              count as the head) and is never blank. Hats sit directly on it.
//
// `E` marks an eye slot and is replaced with the companion's eye glyph, so the
// source lines up column-for-column with what is drawn. Never use a literal
// uppercase E in art (write labels in lowercase).
//
// Animation frames only change small details (blink, ear flick, tail, wings,
// tentacles) and keep the head centred on the same columns, so the animal
// always reads and a hat never slides off. tests/sprites.test.mjs enforces this.
export const SPRITE_WIDTH = 12;
const EYE_SLOT = 'E';
const MAX_RENDERED_ROWS = 11; // hat rows + body rows; matches height={12} box (1 row reserved for deep-sleep Z overlay)
const BODIES = {
    ...EGG_PETS,
    moth: [
        [
            '            ',
            '  ,  EwE  , ',
            ' { `>===<` }',
            '  (/     \\) ',
            '   \'     \'  ',
        ],
        [
            '  .  .  .   ',
            '  ,  EwE  , ',
            '  {`>===<`} ',
            '   (/   \\)  ',
            '    \'   \'   ',
        ],
        [
            '            ',
            '  ,  -w-  , ',
            ' { `>===<` }',
            '  (/     \\) ',
            '   \'     \'  ',
        ],
    ],
    sloth: [
        [
            '            ',
            '   ,-~~-.   ',
            '  (-E  E-)  ',
            '  (  \\_/ )  ',
            ' /`------´\\ ',
            '=\\\\======//=',
        ],
        [
            '            ',
            '   ,-~~-.   ',
            '  (--  --)  ',
            '  (  \\_/ )  ',
            ' /`------´\\ ',
            '=\\\\======//=',
        ],
        [
            '         z  ',
            '   ,-~~-.   ',
            '  (-E  E-)  ',
            '  (  \\_/ )  ',
            ' /`------´\\ ',
            '=//======\\\\=',
        ],
    ],
    bat: [
        [
            '            ',
            '   /\\__/\\   ',
            ' _ (E  E) _ ',
            '/ \\( vv )/ \\',
            '\\/\\/`--´\\/\\/',
        ],
        [
            '            ',
            '   /\\__/\\   ',
            ' _ (-  -) _ ',
            '/ \\( vv )/ \\',
            '\\/\\/`--´\\/\\/',
        ],
        [
            '            ',
            '   /\\__/\\   ',
            '\\_ (E  E) _/',
            ' \\\\( vv )// ',
            '  \\/`--´\\/  ',
        ],
    ],
    fox: [
        [
            '            ',
            '  ,\\    /,  ',
            ' /  \\__/  \\ ',
            ' \\  E  E  / ',
            '  >  \\/  <  ',
            '   `-..-´   ',
        ],
        [
            '            ',
            '  ,\\    /,  ',
            ' /  \\__/  \\ ',
            ' \\  -  -  / ',
            '  >  \\/  <  ',
            '   `-..-´   ',
        ],
        [
            '            ',
            '  ,\\    _,  ',
            ' /  \\__/  \\ ',
            ' \\  E  E  / ',
            '  >  \\/  <  ',
            '   `-..-´   ',
        ],
    ],
    bee: [
        [
            '            ',
            '   \\    /   ',
            '    (EE)    ',
            ' /^\\|##|/^\\ ',
            ' \\_/|==|\\_/ ',
            '     \\/     ',
        ],
        [
            '            ',
            '   \\    /   ',
            '    (--)    ',
            ' /^\\|##|/^\\ ',
            ' \\_/|==|\\_/ ',
            '     \\/     ',
        ],
        [
            '  ~      ~  ',
            '   \\    /   ',
            '    (EE)    ',
            ' \\^/|##|\\^/ ',
            ' /_\\|==|/_\\ ',
            '     \\/     ',
        ],
    ],
    jelly: [
        [
            '            ',
            '   ,-~"-.   ',
            '  ; E  E ;  ',
            ' (________) ',
            '  ) )  ( (  ',
            ' ( (    ) ) ',
        ],
        [
            '            ',
            '   ,-~"-.   ',
            '  ; E  E ;  ',
            ' (________) ',
            '  ( (  ) )  ',
            '   ) )( (   ',
        ],
        [
            '       o    ',
            '   ,-~"-.   ',
            '  ; -  - ;  ',
            ' (________) ',
            '  ) )  ( (  ',
            ' ( (    ) ) ',
        ],
    ],
    screen: [
        [
            '            ',
            ' ┌────────┐ ',
            ' │  E  E  │ ',
            ' │   --   │ ',
            ' └──┬──┬──┘ ',
            '   _|__|_   ',
        ],
        [
            '            ',
            ' ┌────────┐ ',
            ' │  _  _  │ ',
            ' │   --   │ ',
            ' └──┬──┬──┘ ',
            '   _|__|_   ',
        ],
        [
            '   ·  ·  ·  ',
            ' ┌────────┐ ',
            ' │  E  E  │ ',
            ' │  \\__/  │ ',
            ' └──┬──┬──┘ ',
            '   _|__|_   ',
        ],
    ],
    disk: [
        [
            '            ',
            '┌──┬────┬──┐',
            '│  │ ▪  │  │',
            '│  └────┘  │',
            '│  E    E  │',
            '│ [ ~~~~ ] │',
            '└──────────┘',
        ],
        [
            '            ',
            '┌──┬────┬──┐',
            '│  │ ▪  │  │',
            '│  └────┘  │',
            '│  -    -  │',
            '│ [ save ] │',
            '└──────────┘',
        ],
        [
            '   ·  ·  ·  ',
            '┌──┬────┬──┐',
            '│  │  ▪ │  │',
            '│  └────┘  │',
            '│  E    E  │',
            '│ [ done ] │',
            '└──────────┘',
        ],
    ],
    tube: [
        [
            '            ',
            '    .--.    ',
            '   /E  E\\   ',
            '   | ][ |   ',
            '   | || |   ',
            '   [____]   ',
            '    ||||    ',
        ],
        [
            '            ',
            '    .--.    ',
            '   /-  -\\   ',
            '   | ][ |   ',
            '   | || |   ',
            '   [____]   ',
            '    ||||    ',
        ],
        [
            '   ·  *  ·  ',
            '    .--.    ',
            '   /E  E\\   ',
            '   | >< |   ',
            '   | || |   ',
            '   [____]   ',
            '    ||||    ',
        ],
    ],
    bulb: [
        [
            '            ',
            '   .-~~-.   ',
            '  : E  E :  ',
            ' (   ww   ) ',
            '  \\  ||  /  ',
            '   [====]   ',
            '    [==]    ',
        ],
        [
            '            ',
            '   .-~~-.   ',
            '  : -  - :  ',
            ' (   ww   ) ',
            '  \\  ||  /  ',
            '   [====]   ',
            '    [==]    ',
        ],
        [
            '  \\  ||  /  ',
            '   .-~~-.   ',
            '  : E  E :  ',
            ' (   WW   ) ',
            '  \\  ||  /  ',
            '   [====]   ',
            '    [==]    ',
        ],
    ],
    cable: [
        [
            '            ',
            '    |  |    ',
            '  .-+--+-.  ',
            '  | E  E |  ',
            '  |  --  |  ',
            '  `-.__.-´  ',
            '     )~~~~~ ',
        ],
        [
            '            ',
            '    |  |    ',
            '  .-+--+-.  ',
            '  | -  - |  ',
            '  |  --  |  ',
            '  `-.__.-´  ',
            '     (~~~~~ ',
        ],
        [
            '   *    *   ',
            '    |  |    ',
            '  .-+--+-.  ',
            '  | E  E |  ',
            '  |  \\/  |  ',
            '  `-.__.-´  ',
            '     )~~~~~ ',
        ],
    ],
    void: [
        [
            '            ',
            '   . ~~ .   ',
            ' ~ .----. ~ ',
            '  (▓E▓▓E▓)  ',
            ' ~ `----´ ~ ',
            '   ´ ~~ `   ',
        ],
        [
            '            ',
            '   ~ .. ~   ',
            ' . .----. . ',
            '  (▓E▓▓E▓)  ',
            ' . `----´ . ',
            '   ~ `´ ~   ',
        ],
        [
            '  (  ()  )  ',
            '   . ~~ .   ',
            ' ~ .----. ~ ',
            '  (▓-▓▓-▓)  ',
            ' ~ `----´ ~ ',
            '   ´ ~~ `   ',
        ],
    ],
    glitchpet: [
        [
            '            ',
            '  ,^.__,^.  ',
            ' [ E   E ]  ',
            '   \\_%#_/ ] ',
            ' <|#&  %|>  ',
            '  "%  #_"   ',
        ],
        [
            '            ',
            '  ,^.__,^.  ',
            ' [ E   E ]  ',
            '  [ \\_#%_/  ',
            ' <|%  #&|>  ',
            '  "%  #_"   ',
        ],
        [
            '  # @ % $ & ',
            '  ,^.__,^.  ',
            ' [ E  #E ]  ',
            '   \\_%#_/ ] ',
            ' <|#&  %|>  ',
            '  "#_  %"   ',
        ],
    ],
    slime: [
        [
            '            ',
            '    .--.    ',
            '  .´    `.  ',
            ' { E    E } ',
            ' (   --   ) ',
            '  `~´`~´`~´ ',
        ],
        [
            '            ',
            '    .--.    ',
            '  .´    `.  ',
            ' { E    E } ',
            ' (   --   ) ',
            '  `´~`´~`´  ',
        ],
        [
            '      o o   ',
            '    .--.    ',
            '  .´    `.  ',
            ' { -    - } ',
            ' (   --   ) ',
            '  `~´`~´`~´ ',
        ],
    ],
    mimic: [
        [
            '            ',
            '  ________  ',
            ' /___()___\\ ',
            ' |vvvvvvvv| ',
            ' | E    E | ',
            ' |^^^^^^^^| ',
            ' |________| ',
        ],
        [
            '            ',
            '  ________  ',
            ' /___()___\\ ',
            ' |vvvvvvvv| ',
            ' | -    - | ',
            ' |^^^^^^^^| ',
            ' |________| ',
        ],
        [
            '     !!!    ',
            '  ________  ',
            ' /___()___\\ ',
            ' |v v  v v| ',
            ' | E    E | ',
            ' |^ ^  ^ ^| ',
            ' |________| ',
        ],
    ],
    star: [
        [
            '            ',
            '     /\\     ',
            '.___/  \\___.',
            ' \\  E  E  / ',
            '  >  --  <  ',
            ' /__/  \\__\\ ',
        ],
        [
            '            ',
            '     /\\     ',
            '.___/  \\___.',
            ' \\  -  -  / ',
            '  >  --  <  ',
            ' /__/  \\__\\ ',
        ],
        [
            '  *       * ',
            '     /\\     ',
            '.___/  \\___.',
            ' \\  E  E  / ',
            '  >  \\/  <  ',
            ' /__/  \\__\\ ',
        ],
    ],
    luna: [
        [
            '            ',
            '   \\\\  //   ',
            '.-.\\(EE)/.-.',
            '(o  )||(  o)',
            ' `-.)||(.-´ ',
            '    )  (    ',
            '   {    }   ',
        ],
        [
            '            ',
            '   \\\\  //   ',
            '.-.\\(--)/.-.',
            '(o  )||(  o)',
            ' `-.)||(.-´ ',
            '    )  (    ',
            '   {    }   ',
        ],
        [
            '     ·      ',
            '   \\\\  //   ',
            '.-.\\(EE)/.-.',
            '(o  )||(  o)',
            ' `-.)||(.-´ ',
            '     )(     ',
            '    (  )    ',
        ],
    ],
    fern: [
        [
            '            ',
            ' \\\\  ||  // ',
            '  \\\\ || //  ',
            '   \\\\||//   ',
            '  [======]  ',
            '  | E  E |  ',
            '   \\____/   ',
        ],
        [
            '            ',
            '  \\\\ || //  ',
            ' \\\\  ||  // ',
            '   \\\\||//   ',
            '  [======]  ',
            '  | E  E |  ',
            '   \\____/   ',
        ],
        [
            '  *  *  *   ',
            ' \\\\  ||  // ',
            '  \\\\ || //  ',
            '   \\\\||//   ',
            '  [======]  ',
            '  | -  - |  ',
            '   \\____/   ',
        ],
    ],
    toad: [
        [
            '            ',
            '   _    _   ',
            '  (E)__(E)  ',
            ' /  ----  \\ ',
            '(  (    )  )',
            ' ^^`----´^^ ',
        ],
        [
            '            ',
            '   _    _   ',
            '  (-)__(-)  ',
            ' /  ----  \\ ',
            '(  (    )  )',
            ' ^^`----´^^ ',
        ],
        [
            '   *    *   ',
            '   _    _   ',
            '  (E)__(E)  ',
            ' /  \\__/  \\ ',
            '(  (    )  )',
            ' ^^`----´^^ ',
        ],
    ],
    spider: [
        [
            '            ',
            '  /\\ __ /\\  ',
            ' /  (EE)  \\ ',
            '/ /-(  )-\\ \\',
            '  / `--´ \\  ',
        ],
        [
            '            ',
            '  /\\ __ /\\  ',
            ' /  (--)  \\ ',
            '/ /-(  )-\\ \\',
            '  / `--´ \\  ',
        ],
        [
            '      |     ',
            '  /\\ __ /\\  ',
            ' |  (EE)  | ',
            '/ /-(  )-\\ \\',
            ' /  `--´  \\ ',
        ],
    ],
    narwhal: [
        [
            '            ',
            '    ,-^-.   ',
            '===( E   `\\ ',
            '    `-.__.> ',
            ' ~~~~~~~~~~ ',
        ],
        [
            '            ',
            '    ,-^-.   ',
            '===( -   `\\ ',
            '    `-.__.< ',
            ' ~~~~~~~~~~ ',
        ],
        [
            '        o   ',
            '    ,-^-.   ',
            '===( E   `\\ ',
            '    `-.__.> ',
            ' ~~~~~~~~~~ ',
        ],
    ],
};
// Each hat is a block of rows listed top→bottom; the last row rests on the
// head. Rows are aligned to each other as written; renderSprite centres the
// whole block over the head, so the block's own left offset does not matter.
const HAT_LINES = {
    none: [],
    crown: ['.  ^  .', '|\\/*\\/|'],
    tophat: [' ___ ', '_|___|_'],
    propeller: ['<=o=>', '\\_|_/'],
    halo: ['.-----.', "'-----'"],
    wizard: ['   /\\   ', '  / *\\  ', '_/____\\_'],
    beanie: [' _o_ ', '{###}'],
    tinyduck: ['  _ ', '_(o>', '\\__)'],
    soul: ['~*~*~'],
    harddrive: ['[=o=]'],
    chef: ['(~~~)', ' |_| '],
    cowboy: ['  _/V\\_  ', "'-------'"],
    viking: ['\\ .-. /', ' {___} '],
    deerstalker: [' _.-._ ', '<_____>'],
    spacehelmet: [' .---. ', '(  *  )'],
    pirate: [' .---. ', '\\_(x)_/'],
    froggy: ['(o)_(o)', '(_____)'],
    kabuto: ['\\_ V _/', ' (===) '],
    birthday: ['  *  ', ' /o\\ ', '/_o_\\'],
    headset: [' ,---. ', '[]   []'],
    paperboat: [' _/\\_ ', '\\____/'],
    thorns: ['v^v^v^v'],
    mining: [' _(o)_ ', '(_____)'],
    catears: ['/\\   /\\'],
    glitch: ['%#[@]&', '_[%]_#'],
};
// Pads (or trims) a row to exactly SPRITE_WIDTH display columns.
function fitRow(row) {
    const chars = Array.from(row);
    if (chars.length >= SPRITE_WIDTH)
        return chars.slice(0, SPRITE_WIDTH).join('');
    return row + ' '.repeat(SPRITE_WIDTH - chars.length);
}
// [first, last] non-space column of a set of rows, or null when all blank.
function inkSpan(rows) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const row of rows) {
        const chars = Array.from(row);
        for (let i = 0; i < chars.length; i++) {
            if (chars[i] !== ' ') {
                lo = Math.min(lo, i);
                hi = Math.max(hi, i);
            }
        }
    }
    return lo === Infinity ? null : [lo, hi];
}
// Centre column of the head top (body row 1) for one frame. Hats centre here.
export function headAnchor(species, frame = 0) {
    const frames = BODIES[species];
    const rows = frames[((frame % frames.length) + frames.length) % frames.length];
    const span = inkSpan([rows[1] ?? '']);
    return span ? (span[0] + span[1]) / 2 : (SPRITE_WIDTH - 1) / 2;
}
// Places a hat block so its centre sits over `anchor`, kept inside the canvas.
function placeHat(hat, anchor) {
    const rows = HAT_LINES[hat] ?? [];
    const span = inkSpan(rows);
    if (!span)
        return [];
    const width = span[1] - span[0] + 1;
    let start = Math.round(anchor - (width - 1) / 2);
    start = Math.max(0, Math.min(SPRITE_WIDTH - width, start));
    return rows.map(row => {
        const ink = Array.from(row).slice(span[0], span[1] + 1).join('');
        return fitRow(' '.repeat(start) + ink.padEnd(width));
    });
}
export function renderSprite(bones, frame = 0, eyeOverride) {
    const frames = BODIES[bones.species];
    const index = ((frame % frames.length) + frames.length) % frames.length;
    const eye = eyeOverride ?? bones.eye;
    const lines = frames[index].map(row => fitRow(row).replaceAll(EYE_SLOT, eye));
    const body = lines.slice(1);
    const hatRows = bones.hat && bones.hat !== 'none'
        ? placeHat(bones.hat, headAnchor(bones.species, index))
        : [];
    if (hatRows.length === 0) {
        // Keep the FX row only when some frame of this species uses it, so the
        // sprite height never changes between frames.
        const usesFx = frames.some(f => (f[0] ?? '').trim() !== '');
        return usesFx ? lines : body;
    }
    // A hat always replaces the FX row, in every frame, so it never flickers.
    const budget = Math.max(1, MAX_RENDERED_ROWS - body.length);
    return [...hatRows.slice(-budget), ...body];
}
/**
 * The part of a pet that fits into `height` rows. Without a hat the feet stay
 * and the top goes. A hat stays with the head and the eyes: the feet go first,
 * then the upper hat rows, then what lies between the head top and the eyes.
 */
export function renderCropped(bones, frame, height, eyeOverride) {
    const rows = renderSprite(bones, frame, eyeOverride);
    if (rows.length <= height)
        return rows;
    if (!bones.hat || bones.hat === 'none')
        return rows.slice(-height);
    const pose = BODIES[bones.species][0];
    const headTop = rows.length - (pose.length - 1);
    const eyes = headTop + pose.findIndex(row => row.includes(EYE_SLOT)) - 1;
    const start = Math.max(0, eyes - height + 1);
    if (start < headTop)
        return rows.slice(start, start + height);
    return [rows[headTop - 1], rows[headTop], ...rows.slice(eyes - height + 3, eyes + 1)];
}
/** The small face in at most `width` columns, giving up the middle first. */
export function renderNarrowFace(bones, width) {
    const face = Array.from(renderFace(bones));
    while (face.length > width)
        face.splice(Math.floor(face.length / 2), 1);
    return face.join('');
}
export function getHatPreview(hat) {
    return [...(HAT_LINES[hat] ?? [])];
}
export function spriteFrameCount(species) {
    return BODIES[species].length;
}
export function renderFace(bones) {
    const eye = bones.eye;
    switch (bones.species) {
        case 'duck':
            return `~${eye}=>`;
        case 'goose':
            return `<=${eye}|`;
        case 'blob':
            return `,${eye}${eye},`;
        case 'cat':
            return `>${eye}v${eye}<`;
        case 'dragon':
            return `^${eye}vv~`;
        case 'octopus':
            return `(${eye}o${eye})`;
        case 'owl':
            return `[${eye}v${eye}]`;
        case 'penguin':
            return `#${eye}^${eye}#`;
        case 'turtle':
            return `(${eye}=##`;
        case 'snail':
            return `${eye}${eye}_&`;
        case 'ghost':
            return `\\${eye}o${eye}/`;
        case 'axolotl':
            return `>${eye}u${eye}<`;
        case 'capybara':
            return `n${eye}__:`;
        case 'cactus':
            return `!${eye}${eye}!`;
        case 'robot':
            return `{${eye}=${eye}}`;
        case 'rabbit':
            return `|${eye}Y${eye}\\`;
        case 'mushroom':
            return `n${eye}${eye}n`;
        case 'chonk':
            return `(${eye}w${eye})`;
        case 'moth':
            return `{${eye}w${eye}}`;
        // Diamond egg species
        case 'sloth':
            return `(${eye}-${eye})`;
        case 'bat':
            return `^${eye}vv${eye}^`;
        case 'fox':
            return `<${eye}ww${eye}>`;
        case 'bee':
            return `=${eye}..${eye}=`;
        case 'jelly':
            return `(${eye}~~${eye})`;
        case 'screen':
            return `[${eye}::${eye}]`;
        case 'disk':
            return `|${eye}..${eye}|`;
        case 'tube':
            return `|${eye}|${eye}|`;
        case 'bulb':
            return `(${eye}**${eye})`;
        case 'cable':
            return `-${eye}==${eye}-`;
        case 'void':
            return `.${eye}..${eye}.`;
        case 'glitchpet':
            return `?${eye}#${eye}?`;
        case 'slime':
            return `~${eye}oo${eye}~`;
        case 'mimic':
            return `[${eye}vv${eye}]`;
        case 'star':
            return `*${eye}*${eye}*`;
        case 'luna':
            return `{${eye}..${eye}}`;
        case 'fern':
            return `(${eye}::${eye})`;
        case 'toad':
            return `(${eye}__${eye})`;
        case 'spider':
            return `:${eye}..${eye}:`;
        case 'narwhal':
            return `|${eye}.${eye}|`;
        default:
            return `(${eye}${eye})`;
    }
}
