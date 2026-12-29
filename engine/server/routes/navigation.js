import { hatchNewCompanion } from '../../buddy/generation.js';
import { cycleCompanion, getCompanion } from '../../buddy/roster.js';
import { platform } from '../../platform/index.js';
const { enableFocus, disableFocus } = platform;
import { commentOnAction } from '../../ai/ollama.js';
import { playRefusal } from '../../buddy/careRules.js';
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { getPetContext, savePetContext } from '../../utils/pet-context.js';
import { tickMetabolism } from '../../buddy/metabolism.js';
import { checkWormBetMilestones, checkPlaydateMilestones, checkSocialMilestones } from '../../buddy/achievements.js';
export function handleNavigationRoutes(url, _req, res, ctx) {
    if (url.pathname === '/hatch') {
        ctx.setAppState({ isHatching: true });
        res.writeHead(200);
        res.end('Hatching started\n');
        return true;
    }
    if (url.pathname === '/hatch-complete') {
        const { companion: newBuddy, milestoneMsg } = hatchNewCompanion(ctx.pendingHatchType);
        if (milestoneMsg)
            ctx.queueMilestone(milestoneMsg);
        ctx.setAppState({ isHatching: false, pendingHatchType: undefined, isIntroducing: true });
        res.writeHead(200);
        res.end('Hatching completed\n');
        return true;
    }
    if (url.pathname === '/introduce') {
        const name = url.searchParams.get('name');
        if (name) {
            const config = getGlobalConfig();
            config.playerName = name;
            saveGlobalConfig(config);
        }
        disableFocus();
        const buddy = getCompanion();
        if (buddy) {
            commentOnAction('introduce').then(intro => {
                if (intro)
                    ctx.setAppState({ companionReaction: intro, companionIsProactive: false });
            });
        }
        else {
            // Just acknowledge
        }
        res.writeHead(200);
        res.end('Introduced\n');
        return true;
    }
    if (url.pathname === '/cycle') {
        cycleCompanion();
        const buddy = getCompanion();
        const config = getGlobalConfig();
        ctx.setAppState({ companionReaction: `Swapped to ${buddy?.name}! (${buddy?.rarity} ${buddy?.species}${config.favoritesOnly ? ' · FAVS' : ''})`, companionIsProactive: false });
        res.writeHead(200);
        res.end('Cycle successful\n');
        return true;
    }
    if (url.pathname === '/play') {
        if (ctx.isPlaying) {
            disableFocus();
            ctx.setAppState({ isPlaying: false, activeGame: undefined });
            res.writeHead(200);
            res.end('Game closed\n');
        }
        else {
            const buddy = getCompanion();
            const hunger = buddy?.hunger ?? 0;
            const label = buddy ? playRefusal(buddy) : null;
            if (label) {
                commentOnAction('play_refused', undefined, { hunger, health: buddy?.health, label }).then(reply => {
                    if (reply)
                        ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
                });
                res.writeHead(200);
                res.end('Play refused\n');
            }
            else {
                enableFocus();
                ctx.setAppState({ isPlaying: true, showMenu: false, showShop: false });
                res.writeHead(200);
                res.end('Game started\n');
            }
        }
        return true;
    }
    if (url.pathname === '/end-game') {
        const race = url.searchParams.get('race');
        ctx.setAppState({ activeGame: undefined, companionIsProactive: false });
        // Stamp lastPlayed on context so AI knows when the pet was last played with
        const playedBuddy = getCompanion();
        if (playedBuddy?.id) {
            const pctx = getPetContext(playedBuddy.id);
            pctx.lastPlayed = Date.now();
            pctx.lastInteraction = Date.now();
            savePetContext(pctx);
        }
        if (race === 'playdate') {
            const config = getGlobalConfig();
            const playMilestone = checkPlaydateMilestones(config);
            if (playMilestone)
                ctx.queueMilestone(playMilestone);
            const socialMilestone = checkSocialMilestones(config);
            if (socialMilestone)
                ctx.queueMilestone(socialMilestone);
            ctx.setAppState({ isPlaying: false, activeGame: undefined });
            disableFocus();
            res.writeHead(200);
            res.end('Game ended\n');
            return true;
        }
        if (race === 'bytestack') {
            const score = parseInt(url.searchParams.get('score') || '0');
            const label = url.searchParams.get('label') || undefined;
            commentOnAction('bytestack_end', undefined, { score, label }).then(reply => {
                if (reply)
                    ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
            });
            res.writeHead(200);
            res.end('Game ended\n');
            return true;
        }
        if (race === 'win' || race === 'lose' || race === 'no_bet' || race === 'waiting_bet' || race === 'place' || race === 'show') {
            const score = parseInt(url.searchParams.get('score') || '0');
            const label = url.searchParams.get('label') || undefined;
            const action = race === 'win' ? 'race_bet_win'
                : race === 'place' ? 'race_bet_place'
                    : race === 'show' ? 'race_bet_show'
                        : race === 'lose' ? 'race_bet_lose'
                            : race === 'waiting_bet' ? 'race_waiting_bet'
                                : 'race_no_bet';
            if (race === 'win' || race === 'lose' || race === 'place' || race === 'show') {
                const config = getGlobalConfig();
                // We only count 1st place as a "win" for streaks and milestones
                const milestone = checkWormBetMilestones(config, race === 'win', race !== 'lose' ? score : undefined);
                if (milestone)
                    ctx.queueMilestone(milestone);
            }
            commentOnAction(action, undefined, { score, label }).then(reply => {
                if (reply)
                    ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
            });
            res.writeHead(200);
            res.end('Game ended\n');
            return true;
        }
        const msg = url.searchParams.get('msg');
        const success = url.searchParams.get('success') !== 'false';
        const isHighScore = url.searchParams.get('highscore') === '1';
        const game = url.searchParams.get('game') || undefined;
        if (msg) {
            const rewardMatch = msg.match(/\+(\d+) pts, \+(\d+) xp/);
            const rewards = rewardMatch ? { points: parseInt(rewardMatch[1]), xp: parseInt(rewardMatch[2]) } : undefined;
            const buddy = getCompanion();
            const cfg = getGlobalConfig();
            const action = isHighScore ? 'play_highscore' : success ? 'play_win' : 'play_lose';
            // When it's a high score, the new best is already saved in config — report it
            const bestScore = isHighScore && game
                ? cfg.highScores?.[game]
                : undefined;
            ctx.setAppState({ companionReaction: msg, companionIsProactive: false });
            commentOnAction(action, rewards, { happiness: buddy?.happiness, score: bestScore, label: game }).then(reply => {
                if (reply)
                    ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
            });
        }
        res.writeHead(200);
        res.end('Game ended\n');
        return true;
    }
    if (url.pathname === '/menu') {
        const nextMenu = !ctx.showMenu;
        nextMenu ? enableFocus() : disableFocus();
        ctx.setAppState({ showMenu: nextMenu, showShop: false, showWardrobe: false, showAchievements: false, isPlaying: false, activeGame: undefined });
        res.writeHead(200);
        res.end('Menu toggled\n');
        return true;
    }
    if (url.pathname === '/achievements') {
        const nextAch = !ctx.showAchievements;
        nextAch ? enableFocus() : disableFocus();
        ctx.setAppState({ showAchievements: nextAch, showMenu: false, showShop: false, showWardrobe: false, isPlaying: false, activeGame: undefined });
        res.writeHead(200);
        res.end('Achievements toggled\n');
        return true;
    }
    if (url.pathname === '/quit') {
        disableFocus();
        res.writeHead(200);
        res.end('Quitting\n');
        // Flush final metabolism tick so elapsed time since last 30s tick isn't lost
        tickMetabolism();
        ctx.exit();
        setTimeout(() => process.exit(0), 100);
        return true;
    }
    return false;
}
