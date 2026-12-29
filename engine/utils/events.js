const NO_EVENT = {
    name: "", spriteDecor: null, decorPosition: null,
    bonusMultiplier: 1.0, dialogueHint: null, borderColor: null,
};
export function getSeasonalEvent(date = new Date()) {
    const month = date.getMonth() + 1; // 1-12
    const day = date.getDate();
    // Specific holiday events take priority — ordered by specificity
    if (month === 12 && day === 31)
        return {
            name: "New Year's Eve",
            spriteDecor: "✨", decorPosition: "suffix",
            bonusMultiplier: 2.0,
            dialogueHint: "It's New Year's Eve! You're excited about midnight and feeling celebratory.",
            borderColor: "yellow",
        };
    if (month === 1 && day === 1)
        return {
            name: "New Year's Day",
            spriteDecor: "🎊", decorPosition: "suffix",
            bonusMultiplier: 1.5,
            dialogueHint: "It's a brand-new year! You feel hopeful and refreshed.",
            borderColor: "yellow",
        };
    if (month === 10 && day >= 25 && day <= 31)
        return {
            name: "Halloween",
            spriteDecor: "👻", decorPosition: "prefix",
            bonusMultiplier: 1.5,
            dialogueHint: "It's Halloween! You're feeling spooky, mysterious, and a little mischievous.",
            borderColor: "magenta",
        };
    if (month === 12 && day >= 20 && day <= 26)
        return {
            name: "Winter Holidays",
            spriteDecor: "❄", decorPosition: "suffix",
            bonusMultiplier: 1.3,
            dialogueHint: "It's the winter holiday season. You feel cozy, warm, and generous.",
            borderColor: "cyan",
        };
    if (month === 2 && day === 14)
        return {
            name: "Valentine's Day",
            spriteDecor: "♡", decorPosition: "suffix",
            bonusMultiplier: 1.5,
            dialogueHint: "It's Valentine's Day! You're feeling affectionate and extra fond of the user.",
            borderColor: "magenta",
        };
    if (month === 4 && day === 1)
        return {
            name: "April Fools",
            spriteDecor: "🃏", decorPosition: "prefix",
            bonusMultiplier: 1.0,
            dialogueHint: "It's April Fools' Day! You're playful, mischievous, and want to tease the user gently.",
            borderColor: "yellow",
        };
    // Seasonal backgrounds — no special decor, just multiplier and Ollama hint
    if (month >= 3 && month <= 5)
        return {
            name: "Spring",
            spriteDecor: "🌸", decorPosition: "suffix",
            bonusMultiplier: 1.1,
            dialogueHint: "It's spring! You feel refreshed, energetic, and everything seems new.",
            borderColor: null,
        };
    if (month >= 6 && month <= 8)
        return {
            name: "Summer",
            spriteDecor: null, decorPosition: null,
            bonusMultiplier: 1.0,
            dialogueHint: "It's summer. You're feeling warm, a little lazy, and want to nap in the sun.",
            borderColor: null,
        };
    if (month >= 9 && month <= 11)
        return {
            name: "Autumn",
            spriteDecor: "🍂", decorPosition: "suffix",
            bonusMultiplier: 1.1,
            dialogueHint: "It's autumn. You feel contemplative, cozy, and slightly melancholy.",
            borderColor: null,
        };
    // Winter base (Dec 1-19, Jan 2-31, Feb outside Valentine's)
    return {
        name: "Winter",
        spriteDecor: null, decorPosition: null,
        bonusMultiplier: 1.0,
        dialogueHint: "It's winter. You feel calm, a little sleepy, and want to stay warm.",
        borderColor: null,
    };
}
// Returns a birthday event if today matches the companion's hatch day (month + day only, ignoring year).
// Birthday takes priority over seasonal events — call this first and fall back to getSeasonalEvent().
export function getBuddyBirthdayEvent(hatchedAt, now = new Date()) {
    if (!hatchedAt)
        return null;
    const hatched = new Date(hatchedAt);
    if (hatched.getMonth() !== now.getMonth() || hatched.getDate() !== now.getDate())
        return null;
    const age = now.getFullYear() - hatched.getFullYear();
    // Don't fire on the actual hatch day (age = 0) — that's just the intro, not a birthday
    if (age === 0)
        return null;
    return {
        name: `🎂 Birthday (Age ${age}yr)`,
        spriteDecor: "🎂", decorPosition: "prefix",
        bonusMultiplier: 2.0,
        dialogueHint: `Today is your ${age}-year birthday! You feel incredibly special and want the user to celebrate with you.`,
        borderColor: "yellow",
    };
}
