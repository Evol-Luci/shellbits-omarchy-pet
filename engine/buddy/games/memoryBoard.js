/** The board of Memory Match: eight pairs of faces. */
import { getAllCompanions } from '../roster.js';
import { renderFace } from '../sprites.js';
import { EYES, SPECIES } from '../types.js';
export const PAIRS = 8;
const FACE_COLORS = ['yellow', 'green', 'cyan', 'magenta', 'red', 'blue', 'white', 'yellow'];
/**
 * Eight faces that look different from each other: the player's own pets first,
 * then other species.
 */
export function pickFaces(pets, random = Math.random) {
    const shuffled = (list) => [...list]
        .map(value => ({ value, sort: random() }))
        .sort((a, b) => a.sort - b.sort)
        .map(entry => entry.value);
    const others = shuffled(SPECIES).map(species => ({ species, eye: EYES[0] }));
    // Faces differing only in their eyes would be too hard to tell apart.
    const shape = (face) => renderFace({ ...face, eye: 'x' });
    const seen = new Set();
    const faces = [];
    for (const pet of [...shuffled(pets), ...others]) {
        if (faces.length === PAIRS)
            break;
        if (seen.has(shape(pet)))
            continue;
        seen.add(shape(pet));
        faces.push({ text: renderFace(pet), color: FACE_COLORS[faces.length] });
    }
    return faces;
}
/** Every face twice, in a random order. */
export function dealFaces() {
    const faces = pickFaces(getAllCompanions());
    const pairs = [...faces, ...faces];
    for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    return pairs;
}
