/** Worst problem first; thresholds match computeAttention in daemon/state.ts. */
export function petMood(c) {
    if (c.isDeepSleep)
        return 'asleep';
    if (c.isSick)
        return 'sick';
    if ((c.health ?? 100) < 50)
        return 'weak';
    if ((c.hunger ?? 0) >= 70)
        return 'hungry';
    if ((c.happiness ?? 100) < 40)
        return 'lonely';
    if ((c.poopCount ?? 0) >= 1)
        return 'messy';
    if ((c.happiness ?? 100) >= 80 && (c.hunger ?? 0) < 40)
        return 'happy';
    return 'okay';
}
/** Eyes per mood. A pet that is fine keeps its own eyes. */
const MOOD_EYES = {
    asleep: 'z',
    sick: 'x',
    weak: '-',
    hungry: 'o',
    lonely: ';',
    messy: '¬',
};
/** Shown for a moment after being fed, petted, cleaned or healed. */
export const JOY_EYE = '^';
export function moodEye(mood) {
    return MOOD_EYES[mood];
}
