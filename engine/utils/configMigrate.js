/**
 * Fills in what an older save does not have yet. Shared by the PC and the phone
 * app, so it must not touch files.
 */
export function migrateConfig(cfg) {
    if (!cfg)
        cfg = {};
    if (!cfg.userID)
        cfg.userID = 'default-user';
    if (!cfg.companions)
        cfg.companions = [];
    if (cfg.activeCompanionIndex === undefined)
        cfg.activeCompanionIndex = 0;
    if (cfg.companions.length > 0 && (cfg.activeCompanionIndex < 0 || cfg.activeCompanionIndex >= cfg.companions.length)) {
        cfg.activeCompanionIndex = 0;
    }
    if (!cfg.unlockedTitles)
        cfg.unlockedTitles = [];
    if (!cfg.unlockedHats)
        cfg.unlockedHats = ['none'];
    if (!cfg.unlockedGames)
        cfg.unlockedGames = ['snack', 'typing', 'dance', 'breakout', 'wormtrack'];
    if (!cfg.unlockedShopItems)
        cfg.unlockedShopItems = [];
    if (!cfg.seenShinySpecies)
        cfg.seenShinySpecies = [];
    if (!cfg.traitsDiscovered)
        cfg.traitsDiscovered = [];
    if (!cfg.interestsDiscovered)
        cfg.interestsDiscovered = [];
    if (!cfg.specialtiesDiscovered)
        cfg.specialtiesDiscovered = [];
    if (!cfg.seenSpeciesSpecialtyCombos)
        cfg.seenSpeciesSpecialtyCombos = [];
    if (!cfg.eventStamps)
        cfg.eventStamps = [];
    if (!cfg.highScores)
        cfg.highScores = {};
    // Migrate legacy 'wordle' game key to 'bitcipher'
    if (Array.isArray(cfg.unlockedGames) && cfg.unlockedGames.includes('wordle')) {
        cfg.unlockedGames = Array.from(new Set(cfg.unlockedGames.map((g) => (g === 'wordle' ? 'bitcipher' : g))));
    }
    if (cfg.highScores.wordle !== undefined) {
        cfg.highScores.bitcipher = Math.max(cfg.highScores.bitcipher || 0, cfg.highScores.wordle);
        delete cfg.highScores.wordle;
    }
    if (!cfg.friendships)
        cfg.friendships = [];
    if (!Array.isArray(cfg.pendingEggs))
        cfg.pendingEggs = [];
    if (!Array.isArray(cfg.meadowPets))
        cfg.meadowPets = [];
    if (cfg.globalPoints === undefined)
        cfg.globalPoints = 0;
    if (cfg.lifetimePoints === undefined)
        cfg.lifetimePoints = cfg.globalPoints || 0;
    if (cfg.tamagotchiMode === undefined)
        cfg.tamagotchiMode = true;
    if (cfg.favoritesOnly === undefined)
        cfg.favoritesOnly = false;
    if (cfg.minimalMode === undefined)
        cfg.minimalMode = false;
    if (cfg.loginStreak === undefined)
        cfg.loginStreak = 0;
    if (cfg.lastLoginDate === undefined)
        cfg.lastLoginDate = '';
    if (cfg.totalBetsPlaced === undefined)
        cfg.totalBetsPlaced = 0;
    if (cfg.totalFeeds === undefined)
        cfg.totalFeeds = 0;
    if (cfg.totalCleans === undefined)
        cfg.totalCleans = 0;
    if (cfg.totalPets === undefined)
        cfg.totalPets = 0;
    if (cfg.totalHeals === undefined)
        cfg.totalHeals = 0;
    if (cfg.totalRaceWins === undefined)
        cfg.totalRaceWins = 0;
    if (cfg.totalAnomalyDismissals === undefined)
        cfg.totalAnomalyDismissals = 0;
    if (cfg.totalCompanionsEverHatched === undefined)
        cfg.totalCompanionsEverHatched = cfg.companions.length;
    if (cfg.totalShiniesEver === undefined)
        cfg.totalShiniesEver = cfg.companions.filter((c) => c.shiny).length;
    if (cfg.totalPlaydates === undefined)
        cfg.totalPlaydates = 0;
    if (cfg.totalPlaydateFights === undefined)
        cfg.totalPlaydateFights = 0;
    if (cfg.totalDMExchanges === undefined)
        cfg.totalDMExchanges = 0;
    // Lifetime Game Stats
    if (cfg.totalBlackjackWagered === undefined)
        cfg.totalBlackjackWagered = 0;
    if (cfg.totalBlackjackWon === undefined)
        cfg.totalBlackjackWon = 0;
    if (cfg.totalSlotsWagered === undefined)
        cfg.totalSlotsWagered = 0;
    if (cfg.totalSlotsWon === undefined)
        cfg.totalSlotsWon = 0;
    if (cfg.totalWormTrackWagered === undefined)
        cfg.totalWormTrackWagered = cfg.totalBetsPlaced * 500 || 0; // retroactive approx
    // Migrate individual companions
    cfg.companions.forEach((c) => {
        if (!c.perks)
            c.perks = [];
        if (c.bondLevel === undefined)
            c.bondLevel = 1;
        if (c.bondXP === undefined)
            c.bondXP = 0;
        if (c.hunger === undefined)
            c.hunger = 0;
        if (c.happiness === undefined)
            c.happiness = 100;
        if (c.health === undefined)
            c.health = 100;
        // deepSleepCount counts falls; a pet still asleep has not come back yet.
        if (c.recoveryCount === undefined)
            c.recoveryCount = Math.max(0, (c.deepSleepCount || 0) - (c.isDeepSleep ? 1 : 0));
    });
    return cfg;
}
