import { BASH_TITLE, PARROT_TITLE } from '../buddy/types.js';
import { BASIC_POOL, SPECIALTY_POOL, DIAMOND_POOL } from '../buddy/generation.js';
import { collectedPets } from '../buddy/meadow.js';
import { BADGES, BADGE_IDS, sectorCrawlRecord } from '../buddy/sectorCrawlRecord.js';
import { SOLITAIRE_BADGES, SOLITAIRE_BADGE_IDS, solitaireRecord } from '../buddy/solitaireRecord.js';
import { renderFace, renderSprite } from '../buddy/sprites.js';
/** One a year each, in calendar order. The first nine count for Full Calendar. */
const SEASONAL_STAMPS = {
    "New Year's Day": { icon: '🎇', desc: 'Welcomed the dawn of a new year.', how: 'Be here on 1 January' },
    "Valentine's Day": { icon: '💝', desc: 'Shared some digital love.', how: 'Be here on 14 February' },
    'April Fools': { icon: '🃏', desc: 'Was pranked (or was the prankster).', how: 'Be here on 1 April' },
    'Spring': { icon: '🌸', desc: 'Greeted the blooming season.', how: 'Any day from March to May' },
    'Summer': { icon: '☀️', desc: 'Survived peak heat season.', how: 'Any day from June to August' },
    'Autumn': { icon: '🍂', desc: 'Watched the leaves fall.', how: 'Any day from September to 24 October, or in November' },
    'Halloween': { icon: '🎃', desc: 'A visitor from the spooky season.', how: 'Any day from 25 to 31 October' },
    'Winter Holidays': { icon: '🎁', desc: 'Celebrated winter festivities.', how: 'Any day from 20 to 26 December' },
    "New Year's Eve": { icon: '🎆', desc: 'Rang in the New Year together.', how: 'Be here on 31 December' },
    'Winter': { icon: '❄️', desc: 'Stayed cozy through the quiet cold.', how: 'Any other day from December to February' },
};
const FULL_CALENDAR = Object.keys(SEASONAL_STAMPS).filter((name) => name !== 'Winter');
const ANOMALY_STAMPS = {
    'Stargazer': { icon: '✨', desc: 'Decoded a message written in starlight.', how: 'Found during an anomaly' },
    'Glitch-Walker': { icon: '👾', desc: 'Stepped through a hole in the simulation.', how: 'Found during an anomaly' },
    'Composer': { icon: '🎵', desc: 'Caught a tune from deep space.', how: 'Found during an anomaly' },
    'Archivist': { icon: '📜', desc: 'Read a glyph older than the machine.', how: 'Found during an anomaly' },
    'Dimension-Walker': { icon: '🌀', desc: 'Took a walk in another dimension.', how: 'Found during an anomaly' },
    'Self-Aware': { icon: '👁️', desc: 'Found a fragment of its own origin.', how: 'Found during an anomaly' },
    'Dawn-Watcher': { icon: '🌅', desc: 'Watched a sunrise made of pixels.', how: 'Found during an anomaly' },
};
const EGG_SOURCES = [
    {
        species: BASIC_POOL,
        source: { pool: 'Mystery Egg', eggs: 'Mystery Egg', hint: `1 in ${BASIC_POOL.length} from a Mystery Egg`, unlocked: () => true },
    },
    {
        species: SPECIALTY_POOL,
        source: {
            pool: 'Prism / Ancient Egg', eggs: 'Prism or Ancient Egg', hint: `1 in ${SPECIALTY_POOL.length} from a Prism or Ancient Egg`,
            unlocked: (items) => items.includes('prism-egg') || items.includes('ancient-egg'),
        },
    },
    {
        species: ['moth'],
        source: { pool: 'Silk Egg', eggs: 'Silk Egg', hint: 'Always from a Silk Egg', unlocked: (items) => items.includes('moth-egg') },
    },
    {
        species: DIAMOND_POOL,
        source: {
            pool: 'Diamond Egg', eggs: 'Diamond Egg', hint: `1 in ${DIAMOND_POOL.length} from a Diamond Egg`,
            unlocked: (items) => items.includes('diamond-egg'),
        },
    },
];
export function buildNextMilestones(companion, companions, config) {
    if (companion.isDeepSleep) {
        return ['Use Special Meds [M] to wake your ShellBit from Deep Sleep!'];
    }
    const bullets = [];
    const rosterSpeciesSet = new Set(companions.map((c) => c.species));
    const bondLevel = companion.bondLevel ?? 1;
    if (bondLevel < 10 && !config.unlockedShopItems?.includes('prism-egg') && !config.unlockedShopItems?.includes('ancient-egg')) {
        const eggType = BASIC_POOL.includes(companion.species) ? 'Prism' : 'Ancient';
        bullets.push(`Bond ${10 - bondLevel} more levels → ${eggType} Egg + 5k pts`);
    }
    else if (bondLevel < 20 && !companion.isSoulbound) {
        bullets.push(`Bond Lv ${bondLevel} → reach 20 for Soulbound + 10k pts`);
    }
    if (!config.unlockedTitles?.includes('Janitor')) {
        const rem = Math.max(0, 50 - (config.totalCleans || 0));
        if (rem > 0)
            bullets.push(`${rem} more cleans → Janitor title (2× rewards)`);
    }
    if (!config.hasGourmetTreats) {
        const rem = Math.max(0, 100 - (config.totalFeeds || 0));
        if (rem > 0)
            bullets.push(`${rem} more feeds → Gourmet Treats`);
    }
    if (!config.unlockedTitles?.includes('Gamer')) {
        const best = config.highScores?.typing || 0;
        if (best < 20)
            bullets.push(`Speed Typer: ${20 - best} more streak → Gamer + Crown`);
    }
    if (!config.unlockedTitles?.includes('Rhythm')) {
        const best = config.highScores?.dance || 0;
        if (best < 15)
            bullets.push(`Dance Party: ${15 - best} more streak → Rhythm`);
    }
    if (!config.unlockedHats?.includes('propeller')) {
        const missing = ['duck', 'goose', 'owl'].filter((s) => !rosterSpeciesSet.has(s));
        if (missing.length > 0)
            bullets.push(`Collect ${missing.join(' + ')} → Avian Trio`);
    }
    if (!config.unlockedTitles?.includes('Deep Sea')) {
        const missing = ['octopus', 'axolotl', 'snail'].filter((s) => !rosterSpeciesSet.has(s));
        if (missing.length > 0)
            bullets.push(`Collect ${missing.join(' + ')} → Deep Sea Squad`);
    }
    if (!config.unlockedTitles?.includes('Silicon')) {
        if (!rosterSpeciesSet.has('robot'))
            bullets.push('Collect robot + any shiny → Bot Colony');
        else if (!companions.some((c) => c.shiny))
            bullets.push('Hatch a shiny companion → Bot Colony');
    }
    if (!config.unlockedTitles?.includes('Grandmaster')) {
        const specs = new Set(companions.map((c) => c.specialty));
        const needed = ['social', 'play', 'gourmet', 'cleaner'].filter((s) => !specs.has(s));
        if (needed.length > 0)
            bullets.push(`Need ${needed.join(', ')} specialty → Grandmaster`);
    }
    if (!config.unlockedShopItems?.includes('moth-egg') && rosterSpeciesSet.size < 18) {
        bullets.push(`Discover ${18 - rosterSpeciesSet.size} more species → Silk Egg`);
    }
    const life = config.lifetimePoints || 0;
    const wealthTiers = [10_000, 50_000, 100_000, 500_000, 1_000_000];
    const wealthLabels = ['Saver', 'Investor', 'Tycoon', 'Mogul', 'Millionaire'];
    for (let i = 0; i < wealthTiers.length; i++) {
        if (!config.unlockedTitles?.includes(wealthLabels[i])) {
            const rem = wealthTiers[i] - life;
            if (rem > 0) {
                bullets.push(`${Math.ceil(rem / 1000)}k more lifetime pts → ${wealthLabels[i]}`);
                break;
            }
        }
    }
    if (bullets.length === 0) {
        return ['All core milestones complete — Legendary!'];
    }
    return bullets.slice(0, 4);
}
/** Species still hidden behind an egg that is not on sale yet. */
export function buildLockedSpecies(companions, config) {
    const items = config.unlockedShopItems ?? [];
    const owned = new Set(companions.map((c) => c.species));
    return EGG_SOURCES
        .filter(({ source }) => !source.unlocked(items))
        .map(({ species, source }) => ({ egg: source.eggs, count: species.filter((s) => !owned.has(s)).length }))
        .filter((entry) => entry.count > 0);
}
export function buildSpeciesCatalog(companions, config) {
    const items = config.unlockedShopItems ?? [];
    const owns = new Set(companions.map((c) => c.species));
    const visible = EGG_SOURCES.flatMap(({ species, source }) => species.filter((s) => source.unlocked(items) || owns.has(s)).map((id) => ({ id, source })));
    const ownedBySpecies = new Map();
    for (const c of companions) {
        if (!ownedBySpecies.has(c.species))
            ownedBySpecies.set(c.species, c);
    }
    return visible.map(({ id: sp, source }) => {
        const owned = ownedBySpecies.get(sp);
        const bones = owned ?? {
            species: sp,
            eye: '°',
            hat: 'none',
            rarity: 'common',
            shiny: false,
            stats: { bravery: 0, intelligence: 0, clumsiness: 0, optimism: 0, snark: 0, tech: 0 },
        };
        return {
            id: sp,
            faceGlyph: renderFace(bones),
            discovered: Boolean(owned),
            pool: source.pool,
            hint: source.hint,
            spritePreview: owned ? renderSprite(owned, 0) : renderSprite(bones, 0),
        };
    });
}
/** Every stamp: the earned ones first, newest first, then the calendar still to fill this year. */
export function buildStampDetails(config, now = new Date()) {
    const earned = [...(config.eventStamps ?? [])];
    const year = now.getFullYear();
    const describe = (raw) => {
        const base = raw.replace(/-\d{4}$/, '');
        return SEASONAL_STAMPS[base] ?? ANOMALY_STAMPS[base] ?? {
            icon: '✦',
            desc: 'Commemorative Gachon Dynamics event stamp.',
            how: 'Awarded during a special event or anomaly.',
        };
    };
    return [
        ...earned.reverse().map((raw) => ({ name: raw.replace(/-(\d{4})$/, ' $1'), earned: true, ...describe(raw) })),
        ...Object.keys(SEASONAL_STAMPS)
            .filter((name) => !config.eventStamps?.includes(`${name}-${year}`))
            .map((name) => ({ name, earned: false, ...describe(name) })),
    ];
}
/** A goal made of named pieces: counts the ones in place and names the rest. */
function pieces(list) {
    const open = list.filter(([, ok]) => !ok).map(([name]) => name);
    return {
        cur: list.length - open.length,
        max: list.length,
        missing: open.length > 0 ? ` Still missing: ${open.join(', ')}.` : '',
    };
}
function item(section, title, listDesc, longDesc, reward, done, cur, max) {
    return {
        section,
        title,
        listDesc,
        longDesc,
        reward,
        done: Boolean(done),
        cur: cur ?? (done ? 1 : 0),
        max: max ?? 1,
    };
}
/** The open goals nearest to done, at most one per section so one long chain does not fill the list. */
function closestGoals(categories) {
    const sections = new Set();
    return categories
        .flatMap((cat) => cat.items.map((entry) => ({ ...entry, category: cat.label })))
        .filter((entry) => !entry.done && entry.cur > 0 && entry.cur < entry.max)
        .sort((a, b) => b.cur / b.max - a.cur / a.max)
        .filter((entry) => !sections.has(entry.section) && Boolean(sections.add(entry.section)))
        .slice(0, 10);
}
export function buildAchievementsCatalog(config, now = new Date()) {
    const companions = config.companions || [];
    const everyone = collectedPets(config);
    const t = (title) => config.unlockedTitles?.includes(title) ?? false;
    const feeds = config.totalFeeds || 0;
    const cleans = config.totalCleans || 0;
    const pets = config.totalPets || 0;
    const heals = config.totalHeals || 0;
    const totalRecoveries = everyone.reduce((s, x) => s + (x.recoveryCount || 0), 0);
    const life = config.lifetimePoints || 0;
    const care = [
        item('FEEDING', 'Gourmet Treats', 'Feed 100×', 'Feed your companions 100 times total to unlock richer food.', 'Better feed fill', Boolean(config.hasGourmetTreats), feeds, 100),
        item('FEEDING', 'Sous Chef', 'Feed 200×', 'Feed 200 times — your cooking skills are undeniable.', 'Even better fill', t('Sous Chef'), feeds, 200),
        item('FEEDING', 'Head Chef', 'Feed 500×', 'Feed 500 times. A culinary legend.', '+3,000 pts', t('Head Chef'), feeds, 500),
        item('FEEDING', 'Glutton Warden', 'Feed 1,000×', 'Feed 1,000 times. Hunger decay slows permanently.', 'Slower hunger decay', t('Glutton Warden'), feeds, 1000),
        item('CLEANING', 'Janitor', 'Clean 50×', 'Clean 50 times to double all clean-action rewards.', '2× clean rewards', t('Janitor'), cleans, 50),
        item('CLEANING', 'Neat Freak', 'Clean 100×', 'Clean 100 times. Cleaning now also restores health.', 'Clean heals HP', t('Neat Freak'), cleans, 100),
        item('CLEANING', 'Spotless', 'Clean 500×', 'Clean 500 times. Cleaning gives a bonus happiness spike.', '+10 happiness on clean', t('Spotless'), cleans, 500),
        item('PETTING & HEALING', 'Gentle', 'Pet 200×', 'Pet your companions 200 times. Petting happiness is doubled.', '2× pet happiness', t('Gentle'), pets, 200),
        item('PETTING & HEALING', 'Cat Person', 'Pet 500×', 'Pet your companions 500 times to unlock Cat Ears.', 'Cat Ears hat', t('Cat Person'), pets, 500),
        item('PETTING & HEALING', 'Beloved', 'Pet 1,000×', 'Pet 1,000 times. All companions gain passive happiness each tick.', 'Passive +1 happy/tick', t('Beloved'), pets, 1000),
        item('PETTING & HEALING', 'Field Medic', 'Heal 50×', 'Heal 50 times. Healing restores significantly more health.', '+20 HP instead of +10', t('Field Medic'), heals, 50),
        item('PETTING & HEALING', 'Death-Cheater', '50 recoveries', 'Wake your companions from deep sleep 50 times in total.', '+5,000 pts', t('Death-Cheater'), totalRecoveries, 50),
        item('WEALTH TIERS', 'Saver', '10k lifetime pts', 'Earn 10,000 lifetime points total (never decreases).', '+500 pts', t('Saver'), life, 10_000),
        item('WEALTH TIERS', 'Investor', '50k lifetime pts', 'Earn 50,000 lifetime points. Unlocks passive income (+1 pt/tick).', 'Passive income', t('Investor'), life, 50_000),
        item('WEALTH TIERS', 'Tycoon', '100k lifetime pts', 'Earn 100,000 lifetime points. Hat Box price is discounted.', 'Hat Box 100 pts off', t('Tycoon'), life, 100_000),
        item('WEALTH TIERS', 'Mogul', '500k lifetime pts', 'Earn 500,000 lifetime points. Unlocks the Diamond Egg.', 'Diamond Egg unlocked', t('Mogul'), life, 500_000),
        item('WEALTH TIERS', 'Millionaire', '1M lifetime pts', 'Earn 1,000,000 lifetime points. Legendary status.', 'Legendary status', t('Millionaire'), life, 1_000_000),
    ];
    const totalHatched = config.totalCompanionsEverHatched || everyone.length;
    const living = companions.filter((x) => !x.isDeepSleep).length;
    const shinies = config.totalShiniesEver || 0;
    const have = new Set(everyone.map((x) => x.species));
    const eggUnlocked = Boolean(config.unlockedShopItems?.includes('prism-egg') || config.unlockedShopItems?.includes('ancient-egg'));
    // Bond goals look at the closest pet, so they never go backwards when another one is on screen.
    const bond = (list) => list.reduce((top, x) => Math.max(top, x.bondLevel ?? 1), 0);
    const topBond = bond(everyone);
    const crises = (x) => (x.criticalHungerEvents || 0) + (x.criticalHealthEvents || 0);
    const onTheWay = everyone.filter((x) => (x.bondLevel ?? 1) < 10);
    const flawless = bond(onTheWay.filter((x) => crises(x) === 0));
    const attentive = bond(onTheWay.filter((x) => crises(x) <= 3));
    const survivor = bond(onTheWay.filter((x) => crises(x) >= 20));
    const eyeStage = everyone.reduce((top, x) => Math.max(top, x.lastAgeMilestone ?? 0), 0);
    const avianDone = Boolean(config.unlockedHats?.includes('propeller'));
    const avian = pieces(['duck', 'goose', 'owl'].map((s) => [s, have.has(s)]));
    const deepSea = pieces(['octopus', 'axolotl', 'snail'].map((s) => [s, have.has(s)]));
    const bots = pieces([['a robot', have.has('robot')], ['any shiny pet', everyone.some((x) => x.shiny)]]);
    const specialties = new Set(companions.map((x) => x.specialty ?? 'none'));
    const spectrum = pieces(['social', 'play', 'gourmet', 'cleaner'].map((s) => [s, specialties.has(s)]));
    const companionsTab = [
        item('ROSTER MILESTONES', 'Collector', 'Hatch 3 ever', 'Hatch 3 companions across your account.', '+300 pts', t('Collector'), totalHatched, 3),
        item('ROSTER MILESTONES', 'Breeder', 'Hatch 5 ever', 'Hatch 5 companions.', '+500 pts', t('Breeder'), totalHatched, 5),
        item('ROSTER MILESTONES', 'Kennel Master', 'Hatch 10 ever', 'Hatch 10 companions.', '+1,000 pts', t('Kennel Master'), totalHatched, 10),
        item('ROSTER MILESTONES', 'Pioneer', 'Hatch 15 ever', 'Hatch 15 companions.', '+3,000 pts', t('Pioneer'), totalHatched, 15),
        item('ROSTER MILESTONES', 'Veteran Breeder', 'Hatch 30 ever', 'Hatch 30 companions across your account. A seasoned pro.', 'Prestige title', t('Veteran Breeder'), totalHatched, 30),
        item('ROSTER MILESTONES', 'Zoo Keeper', '5 awake', 'Have 5 companions awake at once (not in deep sleep).', 'Mystery hat unlock', t('Zoo Keeper'), living, 5),
        item('ROSTER MILESTONES', 'Wrangler', '10 awake', 'Have 10 companions awake at once.', '+2,000 pts', t('Wrangler'), living, 10),
        item('ROSTER MILESTONES', 'Completionist', '18 awake', 'Have 18 companions awake at once. Any species count.', '+10,000 pts + Silk Egg', t('Completionist'), living, 18),
        item('COLLECTION SETS', 'Avian Trio', 'duck + goose + owl', `Collect a duck, a goose and an owl.${avian.missing}`, 'Propeller hat + 2k pts', avianDone, avian.cur, avian.max),
        item('COLLECTION SETS', 'Deep Sea', 'octopus + axolotl + snail', `Collect an octopus, an axolotl and a snail.${deepSea.missing}`, 'Deep Sea title + 2k pts', t('Deep Sea'), deepSea.cur, deepSea.max),
        item('COLLECTION SETS', 'Bot Colony', 'robot + shiny', `Collect a robot and any shiny companion.${bots.missing}`, 'Silicon title + decay buff', t('Silicon'), bots.cur, bots.max),
        item('COLLECTION SETS', 'Grandmaster', 'All 4 specialties', `Have the social, play, gourmet and cleaner specialties in your roster at once.${spectrum.missing}`, 'Grandmaster title + 5k pts', t('Grandmaster'), spectrum.cur, spectrum.max),
        item('COLLECTION SETS', 'The Archivist', '95 pairs', 'Hatch 95 different pairs of species and specialty.', '+50,000 pts', t('The Archivist'), (config.seenSpeciesSpecialtyCombos || []).length, 95),
        item('BOND MILESTONES', 'Bond Lv 5', '1 pet at Lv 5', 'Reach Bond Level 5 with any companion.', '+500 pts', topBond >= 5, topBond, 5),
        item('BOND MILESTONES', 'Bond Lv 10', '1 pet at Lv 10', 'Reach Bond Level 10 with any companion. Unlocks a premium egg.', 'Egg unlock + 5k pts', eggUnlocked || topBond >= 10, topBond, 10),
        item('BOND MILESTONES', 'Bond Lv 15', '1 pet at Lv 15', 'Reach Bond Level 15 with any companion. Their eyes evolve.', 'Eye evolution + 2k pts', topBond >= 15, topBond, 15),
        item('BOND MILESTONES', 'Soulbound', '1 pet at Lv 20', 'Reach Bond Level 20, the highest bond. Future companions gain +25% XP.', 'Soulbound + 10k pts + Soul hat', t('Soulbound') || topBond >= 20, topBond, 20),
        item('CARE QUALITY & PRESTIGE', 'Perfect Parent', 'Bond 10, 0 crises', 'Raise a companion to Bond Level 10 without a single hunger or health crisis.', '+2,000 pts + perk', t('Perfect Parent'), flawless, 10),
        item('CARE QUALITY & PRESTIGE', 'Attentive', 'Bond 10, ≤3 crises', 'Raise a companion to Bond Level 10 with 1 to 3 crises. A flawless one counts once you are a Perfect Parent.', '+1,000 pts + perk', t('Attentive'), attentive, 10),
        item('CARE QUALITY & PRESTIGE', 'Survivalist', 'Bond 10, 20+ crises', 'Reach Bond Level 10 with a companion that lived through 20 or more crises.', '+500 pts', t('Survivalist'), survivor, 10),
        item('CARE QUALITY & PRESTIGE', 'Veteran', '3rd eye evolution', 'Keep a companion long enough for its eyes to evolve three times.', '+10,000 pts', t('Veteran'), eyeStage, 3),
        item('CARE QUALITY & PRESTIGE', 'Legacy Keeper', 'Transcendent unit', 'Hatch your first Transcendent-tier companion from a Diamond Egg.', '+3,000 pts', t('Legacy Keeper')),
        item('SHINY HUNTING', 'Shiny Charm', 'Hatch 1 shiny', 'Hatch your first shiny companion. Shiny odds increase to 5%.', '5% shiny odds', (config.shinyCharmTier || 0) >= 1, shinies, 1),
        item('SHINY HUNTING', 'Shimmer', 'Hatch 3 shinies', 'Hatch 3 shiny companions. Charm upgrades to 7%.', '7% shiny odds', t('Shimmer'), shinies, 3),
        item('SHINY HUNTING', 'Glimmer', 'Hatch 5 shinies', 'Hatch 5 shiny companions.', '+500 pts', t('Glimmer'), shinies, 5),
        item('SHINY HUNTING', 'Shiny Hunter', 'Hatch 10 shinies', 'Hatch 10 shiny companions. Charm upgrades to 10%.', '10% shiny odds', t('Shiny Hunter'), shinies, 10),
        item('SHINY HUNTING', 'Radiant', 'Hatch 20 shinies', 'Hatch 20 shiny companions. All shinies gain +20% bond XP.', '+20% shiny XP', t('Radiant'), shinies, 20),
        item('SHINY HUNTING', 'Prismatic', '19 shiny species', 'Hatch a shiny of 19 different species.', '+20,000 pts', t('Prismatic'), (config.seenShinySpecies || []).length, 19),
    ];
    const traits = (config.traitsDiscovered || []).length;
    const intrs = (config.interestsDiscovered || []).length;
    const stamps = (config.eventStamps || []).length;
    const scholar = pieces([['Psychologist', t('Psychologist')], ['Chronicler', t('Chronicler')]]);
    const calendar = pieces(FULL_CALENDAR.map((name) => [name, Boolean(config.eventStamps?.includes(`${name}-${now.getFullYear()}`))]));
    const discovery = [
        item('PERSONALITY', 'Observer', '5 traits', 'Discover 5 unique personality traits across your companions.', '+500 pts', t('Observer'), traits, 5),
        item('PERSONALITY', 'Psychologist', '10 traits', 'Discover 10 unique personality traits.', '+2,000 pts', t('Psychologist'), traits, 10),
        item('PERSONALITY', 'Curious', '4 interests', 'Discover 4 unique interests across your companions.', '+300 pts', t('Curious'), intrs, 4),
        item('PERSONALITY', 'Chronicler', '8 interests', 'Discover 8 unique interests.', '+2,000 pts', t('Chronicler'), intrs, 8),
        item('PERSONALITY', 'Anthropologist', 'Psych + Chron', `Earn both Psychologist and Chronicler.${scholar.missing}`, '+5,000 pts', t('Anthropologist'), scholar.cur, scholar.max),
        item('SEASONAL STAMPS', 'Regular', '3 stamps', 'Collect 3 stamps of any kind.', '+500 pts', t('Regular'), stamps, 3),
        item('SEASONAL STAMPS', 'Holidaymaker', '5 stamps', 'Collect 5 stamps of any kind.', '+1,500 pts', t('Holidaymaker'), stamps, 5),
        item('SEASONAL STAMPS', 'Seasonal', '10 stamps', 'Collect 10 stamps. Unlocks an event bonus multiplier.', 'Event multiplier ×1.1', t('Seasonal'), stamps, 10),
        item('SEASONAL STAMPS', 'Full Calendar', 'All 9 in 1 year', `Collect all 9 event stamps within one calendar year.${calendar.missing}`, '+5,000 pts', t('Full Calendar'), calendar.cur, calendar.max),
        item('SEASONAL STAMPS', 'Perennial', '30 stamps total', 'Collect 30 stamps total across all years.', '+5,000 pts', t('Perennial'), stamps, 30),
        item('SEASONAL STAMPS', 'Devotee', 'Full calendar', 'Comes with a Full Calendar.', 'Devotee prestige', t('Devotee'), calendar.cur, calendar.max),
        item('SOCIAL & PLAYDATES', 'First Contact', `${config.totalPlaydates || 0}/1 playdate`, 'Host your first companion playdate session.', '+200 pts', t('First Contact'), config.totalPlaydates || 0, 1),
        item('SOCIAL & PLAYDATES', 'Social Director', `${config.totalPlaydates || 0}/5 playdates`, 'Host 5 companion playdate sessions.', 'Social Director title', t('Social Director'), config.totalPlaydates || 0, 5),
        item('SOCIAL & PLAYDATES', 'Companion Keeper', `${config.totalPlaydates || 0}/10 playdates`, 'Host 10 companion playdate sessions.', 'Shop hat unlock', t('Companion Keeper'), config.totalPlaydates || 0, 10),
        item('SOCIAL & PLAYDATES', 'Instigator', `${config.totalPlaydateFights || 0}/5 debates`, 'Start 5 debates during playdates.', 'Instigator title', t('Instigator'), config.totalPlaydateFights || 0, 5),
        item('SOCIAL & PLAYDATES', 'Debate Club', `${config.totalPlaydateFights || 0}/10 debates`, 'Start 10 debates during playdates.', '+300 pts', t('Debate Club'), config.totalPlaydateFights || 0, 10),
        item('SOCIAL & PLAYDATES', 'Chaos Theory', `${config.totalPlaydateFights || 0}/25 debates`, 'Start 25 debates during playdates.', '+150 pts', t('Chaos Theory'), config.totalPlaydateFights || 0, 25),
        item('SOCIAL & PLAYDATES', "You've Got Mail", `${config.totalDMExchanges || 0}/1 DM`, 'Have companions exchange their first direct message.', '+100 pts', t("You've Got Mail"), config.totalDMExchanges || 0, 1),
        item('SOCIAL & PLAYDATES', 'Pen Pals', `${config.totalDMExchanges || 0}/10 DMs`, 'Have companions complete 10 DM exchanges.', '+200 pts', t('Pen Pals'), config.totalDMExchanges || 0, 10),
        item('SOCIAL & PLAYDATES', 'Making Friends', `${(config.friendships || []).length}/1 friend`, 'Form the first friendship between two companions.', '+100 pts', t('Making Friends'), (config.friendships || []).length, 1),
        item('SOCIAL & PLAYDATES', 'Keeper', 'First BFF', 'Form a Best Friends Forever bond between two companions.', 'Keeper title', t('Keeper')),
    ];
    const hs = config.highScores || {};
    const crawlBadges = sectorCrawlRecord(config).badges;
    const cardBadges = solitaireRecord(config).badges;
    const bets = config.totalBetsPlaced || 0;
    const winnings = config.totalBetWinnings || 0;
    const master = pieces([
        ['Speed Typer 20', (hs.typing || 0) >= 20],
        ['Dance Party 15', (hs.dance || 0) >= 15],
        ['Snack Catcher 25', (hs.snack || 0) >= 25],
        ['Pet Bash 800', (hs.breakout || 0) >= 800],
        ['50 worm bets', bets >= 50],
    ]);
    const arcade = [
        item('SPEED TYPER', 'Typer Bronze', `Best: ${hs.typing || 0}`, 'Reach a streak of 10 in Speed Typer.', '+500 pts', (hs.typing || 0) >= 10, hs.typing || 0, 10),
        item('SPEED TYPER', 'Gamer', `Best: ${hs.typing || 0}`, 'Reach a streak of 20 in Speed Typer. Crown hat unlocked.', 'Gamer title + Crown hat', t('Gamer'), hs.typing || 0, 20),
        item('SPEED TYPER', 'Speed Demon', `Best: ${hs.typing || 0}`, 'Reach a streak of 40 in Speed Typer.', '+2,000 pts', t('Speed Demon'), hs.typing || 0, 40),
        item('DANCE PARTY', 'Dance Bronze', `Best: ${hs.dance || 0}`, 'Reach a combo of 8 in Dance Party.', '+500 pts', (hs.dance || 0) >= 8, hs.dance || 0, 8),
        item('DANCE PARTY', 'Rhythm', `Best: ${hs.dance || 0}`, 'Reach a combo of 15 in Dance Party.', 'Rhythm title', t('Rhythm'), hs.dance || 0, 15),
        item('DANCE PARTY', 'Choreographer', `Best: ${hs.dance || 0}`, 'Reach a combo of 30 in Dance Party.', '+2,000 pts', t('Choreographer'), hs.dance || 0, 30),
        item('SNACK CATCHER', 'Snacker Bronze', `Best: ${hs.snack || 0}`, 'Catch 10 snacks in one run.', '+300 pts', (hs.snack || 0) >= 10, hs.snack || 0, 10),
        item('SNACK CATCHER', 'Snacker', `Best: ${hs.snack || 0}`, 'Catch 25 snacks in one run.', '+800 pts', t('Snacker'), hs.snack || 0, 25),
        item('SNACK CATCHER', 'Bottomless Pit', `Best: ${hs.snack || 0}`, 'Catch 50 snacks in one run. Feeding gives +5 bonus happiness.', '+5 happiness on feed', t('Bottomless Pit'), hs.snack || 0, 50),
        item('PET BASH', 'Bash Bronze', `Best: ${hs.breakout || 0}`, 'Score 300 points in Pet Bash.', '+500 pts', (hs.breakout || 0) >= 300, hs.breakout || 0, 300),
        item('PET BASH', 'Smasher', `Best: ${hs.breakout || 0}`, 'Score 800 points in Pet Bash. Unlocks Minesweeper.', '+1,000 pts + Minesweeper', t('Smasher'), hs.breakout || 0, 800),
        item('PET BASH', 'Bash King', `Best: ${hs.breakout || 0}`, 'Score 2,000 points in Pet Bash.', '+3,000 pts', t(BASH_TITLE), hs.breakout || 0, 2000),
        item('HANGMAN', 'Hangman Bronze', `Best: ${hs.hangman || 0}`, 'Solve 3 words in Hangman.', '+300 pts', (hs.hangman || 0) >= 3, hs.hangman || 0, 3),
        item('HANGMAN', 'Wordsmith', `Best: ${hs.hangman || 0}`, 'Solve 8 words in Hangman.', 'Wordsmith + 1,000 pts', t('Wordsmith'), hs.hangman || 0, 8),
        item('HANGMAN', 'Lexicographer', `Best: ${hs.hangman || 0}`, 'Solve 15 words in Hangman.', '+3,000 pts', t('Lexicographer'), hs.hangman || 0, 15),
        item('PARROT PROTOCOL', 'Parrot Protocol Bronze', `Best: ${hs.simon || 0}`, 'Reach sequence 5 in Parrot Protocol.', '+300 pts', (hs.simon || 0) >= 5, hs.simon || 0, 5),
        item('PARROT PROTOCOL', 'Parrot Whisperer', `Best: ${hs.simon || 0}`, 'Reach sequence 10 in Parrot Protocol.', 'Parrot Whisperer + 1k pts', t(PARROT_TITLE), hs.simon || 0, 10),
        item('PARROT PROTOCOL', 'Mnemonist', `Best: ${hs.simon || 0}`, 'Reach sequence 20 in Parrot Protocol.', '+3,000 pts', t('Mnemonist'), hs.simon || 0, 20),
        item('SNAKE', 'Snake Bronze', `Best: ${hs.snake || 0}`, 'Eat 10 snacks in Snake.', '+300 pts', (hs.snake || 0) >= 10, hs.snake || 0, 10),
        item('SNAKE', 'Slitherer', `Best: ${hs.snake || 0}`, 'Eat 25 snacks in Snake.', 'Slitherer + 1,000 pts', t('Slitherer'), hs.snake || 0, 25),
        item('SNAKE', 'Serpent', `Best: ${hs.snake || 0}`, 'Eat 50 snacks in Snake.', '+3,000 pts', t('Serpent'), hs.snake || 0, 50),
        item('MEMORY MATCH', 'Memory Bronze', `Best: ${hs.memory || 0}`, 'Match 8 pairs in Memory Match. Unlocks Solitaire.', '+300 pts + Solitaire', (hs.memory || 0) >= 8, hs.memory || 0, 8),
        item('MEMORY MATCH', 'Sharp Mind', `Best: ${hs.memory || 0}`, 'Clear a full 16-pair board.', 'Sharp Mind + 1,500 pts', t('Sharp Mind'), hs.memory || 0, 16),
        item('MEMORY MATCH', 'Eidetic', `Best: ${hs.memory || 0}`, 'Clear 32 pairs in Memory Match.', '+3,000 pts', t('Eidetic'), hs.memory || 0, 32),
        item('MINESWEEPER', 'Minesweeper Bronze', `Best: ${hs.minesweeper || 0}`, 'Reveal 20 safe tiles.', '+300 pts', (hs.minesweeper || 0) >= 20, hs.minesweeper || 0, 20),
        item('MINESWEEPER', 'Mine Expert', `Best: ${hs.minesweeper || 0}`, 'Reveal 40 safe tiles.', 'Mine Expert + 1,500 pts', t('Mine Expert'), hs.minesweeper || 0, 40),
        item('MINESWEEPER', 'Demolitionist', `Best: ${hs.minesweeper || 0}`, 'Reveal 80 safe tiles.', '+3,000 pts', t('Demolitionist'), hs.minesweeper || 0, 80),
        item('2048', '2048 Bronze', `Tile: ${hs.tiles || 0}`, 'Reach the 256 tile.', '+500 pts', (hs.tiles || 0) >= 256, hs.tiles || 0, 256),
        item('2048', 'Mathematician', `Tile: ${hs.tiles || 0}`, 'Reach the 512 tile.', 'Mathematician + 1,500 pts', t('Mathematician'), hs.tiles || 0, 512),
        item('2048', 'Transcendent', `Tile: ${hs.tiles || 0}`, 'Reach the 2048 tile.', '+10,000 pts', t('Transcendent'), hs.tiles || 0, 2048),
        item('BITCIPHER', 'BitCipher Bronze', `Best: ${hs.bitcipher || 0}`, 'Solve 3 words in BitCipher.', '+300 pts', (hs.bitcipher || 0) >= 3, hs.bitcipher || 0, 3),
        item('BITCIPHER', 'Lexicon', `Best: ${hs.bitcipher || 0}`, 'Solve 10 words in BitCipher.', 'Lexicon + 1,500 pts', t('Lexicon'), hs.bitcipher || 0, 10),
        item('BITCIPHER', 'Verbivore', `Best: ${hs.bitcipher || 0}`, 'Solve 25 words in BitCipher.', '+3,000 pts', t('Verbivore'), hs.bitcipher || 0, 25),
        item('SIGIL CRACKER', 'Sigil Cracker Bronze', `Best: ${hs.mastermind || 0}`, 'Win 3 Sigil Cracker games.', '+500 pts', (hs.mastermind || 0) >= 3, hs.mastermind || 0, 3),
        item('SIGIL CRACKER', 'Code Breaker', `Best: ${hs.mastermind || 0}`, 'Win 10 Sigil Cracker games.', 'Code Breaker + 1,500 pts', t('Code Breaker'), hs.mastermind || 0, 10),
        item('SIGIL CRACKER', 'Cryptanalyst', `Best: ${hs.mastermind || 0}`, 'Win 25 Sigil Cracker games.', '+3,000 pts', t('Cryptanalyst'), hs.mastermind || 0, 25),
        item('CARGO KERNEL', 'Cargo Kernel Bronze', `Best: ${hs.sokoban || 0}`, 'Solve 2 Cargo Kernel puzzles.', '+500 pts', (hs.sokoban || 0) >= 2, hs.sokoban || 0, 2),
        item('CARGO KERNEL', 'Puzzle Master', `Best: ${hs.sokoban || 0}`, 'Solve 5 Cargo Kernel puzzles.', 'Puzzle Master + 2k pts', t('Puzzle Master'), hs.sokoban || 0, 5),
        item('CARGO KERNEL', 'Grand Puzzler', `Best: ${hs.sokoban || 0}`, 'Solve 10 Cargo Kernel puzzles.', '+5,000 pts', t('Grand Puzzler'), hs.sokoban || 0, 10),
        item('PACKET ARMADA', 'Packet Armada Bronze', `Best: ${hs.battleship || 0}`, 'Win your first Packet Armada game.', '+300 pts', (hs.battleship || 0) >= 1, hs.battleship || 0, 1),
        item('PACKET ARMADA', 'Admiral', `Best: ${hs.battleship || 0}`, 'Win 5 Packet Armada games.', 'Admiral + 1,500 pts', t('Admiral'), hs.battleship || 0, 5),
        item('PACKET ARMADA', 'Fleet Commander', `Best: ${hs.battleship || 0}`, 'Win 15 Packet Armada games total. Unlocks Pirate hat.', '+3,000 pts + Pirate hat', t('Fleet Commander'), hs.battleship || 0, 15),
        item('BLACKJACK', "Beginner's Luck", `Wins: ${hs.blackjack || 0}`, 'Win 5 blackjack hands total. Unlocks Solitaire.', '+500 pts + Solitaire', (hs.blackjack || 0) >= 5, hs.blackjack || 0, 5),
        item('BLACKJACK', 'Card Sharp', `Wins: ${hs.blackjack || 0}`, 'Win 25 blackjack hands.', 'Card Sharp + 1,500 pts', t('Card Sharp'), hs.blackjack || 0, 25),
        item('BLACKJACK', 'Cardshark', `Wins: ${hs.blackjack || 0}`, 'Win 100 blackjack hands.', 'Cardshark + 3,000 pts', t('Cardshark'), hs.blackjack || 0, 100),
        item('SLOTS', 'First Jackpot', `Jackpots: ${hs.slots || 0}`, 'Hit your first jackpot on the slot machine.', '+300 pts', (hs.slots || 0) >= 1, hs.slots || 0, 1),
        item('SLOTS', 'Lucky', `Jackpots: ${hs.slots || 0}`, 'Hit 5 jackpots on the slot machine.', 'Lucky + 1,000 pts', t('Lucky'), hs.slots || 0, 5),
        item('SLOTS', 'One-Armed Bandit', `Jackpots: ${hs.slots || 0}`, 'Hit 20 jackpots.', 'Bandit + 3,000 pts', t('One-Armed Bandit'), hs.slots || 0, 20),
        item('BYTESTACK', 'Junior Sorter', `Best: ${hs.bytestack || 0}`, 'Reach a score of 1,000 in ByteStack.', '+300 pts', t('Junior Sorter'), hs.bytestack || 0, 1000),
        item('BYTESTACK', 'Stack Master', `Lv ${config.bytestackMaxLevel || 0}/10`, 'Reach Level 10 in ByteStack.', '+1,500 pts', t('Stack Master'), config.bytestackMaxLevel || 0, 10),
        item('BYTESTACK', 'Buffer Overflow', 'Clear 4 lines', 'Clear 4 lines at once in ByteStack.', '+500 pts', t('Buffer Overflow')),
        item('BYTESTACK', 'Byte Lord', `Best: ${hs.bytestack || 0}`, 'Reach a score of 50,000 in ByteStack.', '+5,000 pts', t('Byte Lord'), hs.bytestack || 0, 50000),
        item('SECTOR CRAWL', 'Sector Bronze', `Best: ${hs.sectorcrawl || 0}`, 'Score 300 in one Sector Crawl run.', '+400 pts', (hs.sectorcrawl || 0) >= 300, hs.sectorcrawl || 0, 300),
        item('SECTOR CRAWL', 'Cache Runner', `Best: ${hs.sectorcrawl || 0}`, 'Score 800 in one run. Beating the Hound gets you there.', 'Cache Runner + 1,500 pts', t('Cache Runner'), hs.sectorcrawl || 0, 800),
        item('SECTOR CRAWL', 'Houndmaster', `Best: ${hs.sectorcrawl || 0}`, 'Score 1,100 in one Sector Crawl run.', 'Houndmaster + 3,000 pts', t('Houndmaster'), hs.sectorcrawl || 0, 1100),
        item('SECTOR CRAWL', 'Shieldbreaker', `Best: ${hs.sectorcrawl || 0}`, 'Score 2,000 in one run. Getting out past the Sentinel does it.', 'Shieldbreaker + 4,000 pts', t('Shieldbreaker'), hs.sectorcrawl || 0, 2000),
        item('SECTOR CRAWL', 'Kernel Voyager', `Best: ${hs.sectorcrawl || 0}`, 'Score 3,300 in one run. Clearing all three Acts gets you there.', 'Kernel Voyager + 6,000 pts', t('Kernel Voyager'), hs.sectorcrawl || 0, 3300),
        ...BADGE_IDS.map(id => item('SECTOR CRAWL', BADGES[id].name, crawlBadges[id] ? 'Earned' : 'Badge', BADGES[id].text, 'Badge', Boolean(crawlBadges[id]))),
        item('SOLITAIRE', 'Solitaire Bronze', `Cleared: ${hs.solitaire || 0}`, 'Clear your first Solitaire deal.', '+400 pts', (hs.solitaire || 0) >= 1, hs.solitaire || 0, 1),
        item('SOLITAIRE', 'Card Sorter', `Cleared: ${hs.solitaire || 0}`, 'Clear 5 Solitaire deals.', 'Card Sorter + 1,500 pts', t('Card Sorter'), hs.solitaire || 0, 5),
        item('SOLITAIRE', 'Full Deck', `Cleared: ${hs.solitaire || 0}`, 'Clear 15 Solitaire deals.', 'Full Deck + 3,000 pts', t('Full Deck'), hs.solitaire || 0, 15),
        ...SOLITAIRE_BADGE_IDS.map(id => item('SOLITAIRE', SOLITAIRE_BADGES[id].name, cardBadges[id] ? 'Earned' : 'Badge', SOLITAIRE_BADGES[id].text, 'Badge', Boolean(cardBadges[id]))),
        item('WORM RACING', 'Gambler', `${bets} bets`, 'Place 10 worm race bets. Unlocks Blackjack.', '+300 pts + Blackjack', t('Gambler'), bets, 10),
        item('WORM RACING', 'Track Regular', `${bets} bets`, 'Place 50 worm race bets. Unlocks Packet Armada.', '+1,500 pts + Packet Armada', t('Track Regular'), bets, 50),
        item('WORM RACING', 'Whale', `${bets} bets`, 'Place 100 worm race bets. +10% payout bonus.', '+3,000 pts + bonus', t('Whale'), bets, 100),
        item('WORM RACING', 'Hot Streak', `Streak: ${config.bestBetWinStreak || 0}/3`, 'Win 3 worm bets in a row.', '+500 pts', t('Hot Streak'), config.bestBetWinStreak || 0, 3),
        item('WORM RACING', 'Bookie', `Streak: ${config.bestBetWinStreak || 0}/5`, 'Win 5 worm bets in a row.', '+1,500 pts', t('Bookie'), config.bestBetWinStreak || 0, 5),
        item('WORM RACING', 'Forecaster', `Streak: ${config.bestBetWinStreak || 0}/10`, 'Achieve a best worm bet win streak of 10+.', '+1,000 pts', t('Forecaster'), config.bestBetWinStreak || 0, 10),
        item('WORM RACING', 'Oracle', `Streak: ${config.bestBetWinStreak || 0}/10`, 'Win 10 worm bets in a row.', '+3,000 pts + 15% payout', t('Oracle'), config.bestBetWinStreak || 0, 10),
        item('WORM RACING', 'Legendary Bookie', `Streak: ${config.bestBetWinStreak || 0}/15`, 'Win 15 worm bets in a row. Mystery hat unlocked.', 'Shop hat + 5k pts', t('Legendary Bookie'), config.bestBetWinStreak || 0, 15),
        item('WORM RACING', "Gambler's Ruin", '5 losses in a row', 'Lose 5 worm bets in a row.', '+50 pts sympathy', t("Gambler's Ruin")),
        item('WORM RACING', 'High Roller', `Won: ${winnings}`, 'Win 20,000 pts total from worm bets.', '+2,000 pts', t('High Roller'), winnings, 20_000),
        item('META', 'Arcade Master', '4 Silver + 50 bets', `Reach Silver in four core games and place 50 worm bets.${master.missing}`, '+5,000 pts + Hangman + Cargo Kernel', t('Arcade Master'), master.cur, master.max),
    ];
    const categories = [
        { id: 'care', label: 'CARE', items: care, done: care.filter((x) => x.done).length, total: care.length },
        { id: 'companions', label: 'COMPANIONS', items: companionsTab, done: companionsTab.filter((x) => x.done).length, total: companionsTab.length },
        { id: 'discovery', label: 'DISCOVERY', items: discovery, done: discovery.filter((x) => x.done).length, total: discovery.length },
        { id: 'arcade', label: 'ARCADE', items: arcade, done: arcade.filter((x) => x.done).length, total: arcade.length },
    ];
    const totalDone = categories.reduce((s, cat) => s + cat.done, 0);
    const totalAll = categories.reduce((s, cat) => s + cat.total, 0);
    return {
        totalDone,
        totalAll,
        percent: Math.round((totalDone / Math.max(1, totalAll)) * 100),
        categories,
        closest: closestGoals(categories),
    };
}
