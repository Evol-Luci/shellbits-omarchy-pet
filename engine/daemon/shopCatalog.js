import { BASIC_POOL, DIAMOND_POOL, SPECIALTY_POOL } from '../buddy/generation.js';
import { collectedPets } from '../buddy/meadow.js';
import { AUTO_FEEDER_COST, CRON_CARETAKER_COST, CRON_CARETAKER_MIN_PETS, SANITATION_COST, SANITATION_MIN_BOND, SANITATION_MIN_PETS, careRemaining, } from '../buddy/selfCare.js';
import { GOLDEN_RAM_LEVEL, careItemBlock, isCronCaretakerUnlocked, isSanitationUnlocked } from '../buddy/shop.js';
import { RARITIES, RARITY_WEIGHTS, HATS, SHOP_HATS } from '../buddy/types.js';
/** From this price, or half of what the player owns, a purchase asks twice. */
export const CONFIRM_COST = 5000;
function percent(share) {
    const p = share * 100;
    return `${p < 10 ? Math.round(p * 10) / 10 : Math.round(p)}%`;
}
/** Rarity chances from the same weights the hatch rolls with. */
export function rarityOdds(minimum) {
    const total = RARITIES.reduce((sum, r) => sum + RARITY_WEIGHTS[r], 0);
    const from = minimum ? RARITIES.indexOf(minimum) : 0;
    return RARITIES
        .map((r, i) => {
        if (i < from)
            return null;
        // Rolls below the minimum are lifted up to it.
        const weight = i === from
            ? RARITIES.slice(0, i + 1).reduce((sum, x) => sum + RARITY_WEIGHTS[x], 0)
            : RARITY_WEIGHTS[r];
        return `${r} ${percent(weight / total)}`;
    })
        .filter(Boolean)
        .join(', ');
}
const SHINY_ODDS = ['1%', '5%', '7%', '10%'];
export function shopCatalog(config, companion, now = Date.now()) {
    const points = config.globalPoints ?? 0;
    const items = config.unlockedShopItems ?? [];
    const hats = config.unlockedHats ?? ['none'];
    const pets = config.companions ?? [];
    const collected = collectedPets(config);
    const species = new Set(collected.map((c) => c.species));
    const isBasic = (c) => BASIC_POOL.includes(c.species);
    const bestBond = (list) => list.reduce((best, c) => Math.max(best, c.bondLevel ?? 1), 0);
    const found = (pool) => {
        const have = pool.filter((s) => species.has(s)).length;
        return have === pool.length
            ? `You have found all ${pool.length} species in here.`
            : `${pool.length} species, ${pool.length - have} still new to you.`;
    };
    const shiny = `Shiny chance ${SHINY_ODDS[config.shinyCharmTier ?? 0] ?? '1%'}.`;
    const left = (base, ms) => {
        if (ms <= 0)
            return base;
        const h = Math.floor(ms / 3_600_000);
        const m = Math.floor((ms % 3_600_000) / 60_000);
        return `${base} Active: ${h > 0 ? `${h}h ${m}m` : `${m}m`} left.`;
    };
    const shopHatsLeft = SHOP_HATS.filter((h) => !hats.includes(h)).length;
    const arcadePack = config.unlockedGames?.includes('bytestack') ?? false;
    const sanitation = Boolean(config.sanitationSubroutine);
    const lifetime = config.lifetimePoints ?? 0;
    const list = [
        {
            id: 'mystery', name: 'Mystery Egg', group: 'EGGS', kind: 'egg', cost: 1500,
            description: 'A friendly everyday ShellBit.',
            odds: [found(BASIC_POOL), `Rarity: ${rarityOdds()}.`, shiny],
            unlocked: true, owned: false, lockReason: '', lockProgress: null, blockReason: '',
        },
        {
            id: 'prism', name: 'Prism Egg', group: 'EGGS', kind: 'egg', cost: 5000,
            description: 'Species you cannot get from a Mystery Egg.',
            odds: [found(SPECIALTY_POOL), `Rarity: ${rarityOdds()}.`, shiny],
            unlocked: items.includes('prism-egg'), owned: false,
            lockReason: 'Reach Bond Level 10 with a pet from a Mystery Egg.',
            lockProgress: { cur: Math.min(10, bestBond(collected.filter(isBasic))), max: 10 }, blockReason: '',
        },
        {
            id: 'ancient', name: 'Ancient Egg', group: 'EGGS', kind: 'egg', cost: 15000,
            description: 'The Prism Egg species, always Epic or better.',
            odds: [found(SPECIALTY_POOL), `Rarity: ${rarityOdds('epic')}.`, shiny],
            unlocked: items.includes('ancient-egg'), owned: false,
            lockReason: 'Reach Bond Level 10 with a pet that did not come from a Mystery Egg.',
            lockProgress: { cur: Math.min(10, bestBond(collected.filter((c) => !isBasic(c)))), max: 10 }, blockReason: '',
        },
        {
            id: 'moth', name: 'Silk Egg', group: 'EGGS', kind: 'egg', cost: 25000,
            description: 'The Moth. Always Legendary and always shiny.',
            odds: [species.has('moth') ? 'You already have a Moth.' : '1 species, new to you.'],
            unlocked: items.includes('moth-egg'), owned: false,
            lockReason: 'Collect 18 different species, or hold 50,000 points at once.',
            lockProgress: species.size / 18 >= points / 50_000
                ? { cur: Math.min(18, species.size), max: 18 }
                : { cur: Math.min(50_000, points), max: 50_000 },
            blockReason: '',
        },
        {
            id: 'diamond', name: 'Diamond Egg', group: 'EGGS', kind: 'egg', cost: 50000,
            description: 'Rare hardware spirits with high stats.',
            odds: [found(DIAMOND_POOL), 'Prismatic 80%, Transcendent 20% (always shiny).'],
            unlocked: items.includes('diamond-egg'), owned: false,
            lockReason: 'Earn 500,000 points in total.',
            lockProgress: { cur: Math.min(500_000, lifetime), max: 500_000 }, blockReason: '',
        },
        {
            id: 'auto-feeder', name: 'Auto-Feeder Daemon', group: 'CARE', kind: 'care', cost: AUTO_FEEDER_COST,
            description: left('Looks after the on-screen ShellBit for 4h.', companion ? careRemaining(companion, { caretakerAllUntil: 0 }, now).caretakerMs : 0),
            odds: [], unlocked: true, owned: false, lockReason: '', lockProgress: null,
            blockReason: careItemBlock('auto-feeder', config, companion, now),
        },
        {
            id: 'cron-caretaker', name: 'Cron Caretaker', group: 'CARE', kind: 'care', cost: CRON_CARETAKER_COST,
            description: left('Looks after every ShellBit for 8h.', Math.max(0, (config.caretakerAllUntil ?? 0) - now)),
            odds: [], unlocked: isCronCaretakerUnlocked(config), owned: false,
            lockReason: `Own ${CRON_CARETAKER_MIN_PETS} ShellBits.`,
            lockProgress: { cur: Math.min(pets.length, CRON_CARETAKER_MIN_PETS), max: CRON_CARETAKER_MIN_PETS },
            blockReason: careItemBlock('cron-caretaker', config, companion, now),
        },
        {
            id: 'golden-ram', name: 'Golden RAM', group: 'CARE', kind: 'consumable', cost: 500,
            description: 'Fills Health and Happiness at once.',
            odds: [], unlocked: items.includes('golden-ram'), owned: false,
            lockReason: `Reach Level ${GOLDEN_RAM_LEVEL} in ByteStack.`,
            lockProgress: { cur: Math.min(config.bytestackMaxLevel ?? 0, GOLDEN_RAM_LEVEL), max: GOLDEN_RAM_LEVEL },
            blockReason: careItemBlock('golden-ram', config, companion, now),
        },
        {
            id: 'arcade-pack', name: 'Arcade Expansion', group: 'UPGRADES', kind: 'upgrade', cost: 2000,
            description: arcadePack ? 'ByteStack is unlocked.' : 'Unlocks the ByteStack game.',
            odds: [], unlocked: !arcadePack, owned: arcadePack, lockReason: 'Already owned (ByteStack unlocked).',
            lockProgress: null, blockReason: '',
        },
        {
            id: 'sanitation', name: 'Sanitation Subroutine', group: 'UPGRADES', kind: 'upgrade', cost: SANITATION_COST,
            description: sanitation ? 'Installed: every ShellBit cleans up after itself.' : 'Permanent: every ShellBit cleans up after itself.',
            odds: [], unlocked: !sanitation && isSanitationUnlocked(config), owned: sanitation,
            lockReason: sanitation ? 'Already installed.' : `Own ${SANITATION_MIN_PETS} ShellBits or reach Bond Level ${SANITATION_MIN_BOND}.`,
            lockProgress: pets.length / SANITATION_MIN_PETS >= bestBond(pets) / SANITATION_MIN_BOND
                ? { cur: Math.min(pets.length, SANITATION_MIN_PETS), max: SANITATION_MIN_PETS }
                : { cur: Math.min(bestBond(pets), SANITATION_MIN_BOND), max: SANITATION_MIN_BOND },
            blockReason: '',
        },
        {
            id: 'hat-box', name: 'Mystery Hat Box', group: 'STYLE', kind: 'hat-box',
            cost: config.unlockedTitles?.includes('Tycoon') ? 400 : 500,
            description: shopHatsLeft > 0
                ? 'A hat you do not own yet, never a duplicate.'
                : 'You own every hat from the box. The rest are earned.',
            odds: shopHatsLeft > 0 ? [`${shopHatsLeft} of ${SHOP_HATS.length} box hats left, equal chance each.`] : [],
            unlocked: shopHatsLeft > 0, owned: shopHatsLeft === 0,
            lockReason: 'You own every hat from the box. The rest are earned.', lockProgress: null, blockReason: '',
        },
    ];
    return list.map((entry) => ({
        ...entry,
        affordable: points >= entry.cost,
        confirm: entry.cost >= CONFIRM_COST || entry.cost > points / 2,
        lockReason: entry.unlocked ? '' : entry.lockReason,
        lockProgress: entry.unlocked || entry.owned ? null : entry.lockProgress,
    }));
}
/** How far along a locked hat is, where there is a number to show. */
export function hatProgress(hat, config) {
    const best = config.highScores ?? {};
    const collected = collectedPets(config);
    const bond = (pets) => pets.reduce((top, c) => Math.max(top, c.bondLevel ?? 1), 0);
    const counters = {
        propeller: [['duck', 'goose', 'owl'].filter((s) => collected.some((c) => c.species === s)).length, 3],
        crown: [best.typing ?? 0, 20],
        headset: [best.dance ?? 0, 50],
        viking: [best.simon ?? 0, 30],
        kabuto: [best.simon ?? 0, 50],
        pirate: [best.battleship ?? 0, 15],
        harddrive: [config.totalLinesCleared ?? 0, 100],
        soul: [bond(collected), 20],
        spacehelmet: [bond(collected.filter((c) => c.species === 'robot')), 20],
        birthday: [Math.floor(collected.reduce((top, c) => Math.max(top, c.ageMs ?? 0), 0) / 86_400_000), 365],
        thorns: [collected.reduce((sum, c) => sum + (c.recoveryCount ?? 0), 0), 50],
        chef: [config.totalFeeds ?? 0, 500],
        froggy: [config.totalCleans ?? 0, 100],
        catears: [config.totalPets ?? 0, 500],
        mining: [config.lifetimePoints ?? 0, 500_000],
        deerstalker: [config.traitsDiscovered?.length ?? 0, 10],
        paperboat: [config.totalShipsSunk ?? 0, 100],
        cowboy: [config.totalRaceWins ?? 0, 50],
        glitch: [config.totalAnomalyDismissals ?? 0, 10],
    };
    const pair = counters[hat];
    return pair ? { cur: Math.min(pair[0], pair[1]), max: pair[1] } : null;
}
const HAT_DISPLAY_NAMES = {
    none: 'None',
    crown: 'Crown',
    tophat: 'Top Hat',
    propeller: 'Propeller',
    halo: 'Halo',
    wizard: 'Wizard Hat',
    beanie: 'Beanie',
    tinyduck: 'Tiny Duck',
    soul: 'Soul',
    harddrive: 'Hard Drive',
    chef: 'Chef Toque',
    cowboy: 'Cowboy Hat',
    viking: 'Viking Helm',
    deerstalker: 'Deerstalker',
    spacehelmet: 'Space Helmet',
    pirate: 'Pirate Hat',
    froggy: 'Froggy Hat',
    kabuto: 'Kabuto',
    birthday: 'Birthday Hat',
    headset: 'Headset',
    paperboat: 'Paper Boat',
    thorns: 'Crown of Thorns',
    mining: 'Mining Helm',
    catears: 'Cat Ears',
    glitch: 'Glitch Crown',
};
const HAT_UNLOCK_HINTS = {
    none: 'Default',
    tophat: 'Mystery Hat Box',
    halo: 'Mystery Hat Box',
    wizard: 'Mystery Hat Box',
    beanie: 'Mystery Hat Box',
    tinyduck: 'Mystery Hat Box',
    propeller: 'Avian Trio (collect duck, goose, owl)',
    crown: 'Gamer or Rhythm Master (Speed Typer 20 / Dance Party 15)',
    headset: 'Dance Party score 50',
    viking: 'Parrot Protocol sequence 30',
    kabuto: 'Parrot Protocol sequence 50',
    pirate: 'Fleet Commander (15 Packet Armada wins)',
    harddrive: 'ByteStack (100 total lines cleared)',
    soul: 'Soulbound (Bond Level 20)',
    spacehelmet: 'Robot companion Bond Level 20',
    birthday: 'Companion reaches 365 days of uptime (Bio on)',
    thorns: 'Death-Cheater (50 deep sleep recoveries)',
    chef: 'Head Chef (500 feeds)',
    froggy: 'Neat Freak (100 cleans)',
    catears: 'Cat Person (500 pets)',
    mining: 'Mogul (500,000 lifetime pts)',
    deerstalker: 'Psychologist (all 10 personality traits)',
    paperboat: 'Sink 100 ships in Packet Armada',
    cowboy: 'Win 50 Worm Races',
    glitch: 'Dismiss 10 anomalies',
};
/** Every hat, with how to get the ones that are not here yet. */
export function wardrobeCatalog(config, companion) {
    const owned = config.unlockedHats ?? ['none'];
    return HATS.map((id) => ({
        id,
        name: HAT_DISPLAY_NAMES[id],
        unlocked: owned.includes(id),
        equipped: (companion?.hat ?? 'none') === id,
        hint: HAT_UNLOCK_HINTS[id],
        progress: owned.includes(id) ? null : hatProgress(id, config),
    }));
}
