import { petBuddy, feedBuddy, cleanBuddy, healBuddy } from '../../buddy/interactions.js';
import { getCompanion } from '../../buddy/roster.js';
import { toggleTamagotchiMode, toggleMinimalMode } from '../../buddy/roster.js';
import { getGlobalConfig } from '../../utils/config.js';
import { commentOnAction } from '../../ai/ollama.js';
export function handleCareRoutes(url, _req, res, ctx) {
    if (url.pathname === '/pet') {
        const result = petBuddy();
        if (result.milestone)
            ctx.queueMilestone(result.milestone);
        const buddy = getCompanion();
        ctx.setAppState({ companionPetAt: Date.now(), companionReaction: result.msg, companionIsProactive: false });
        commentOnAction('pet', { points: undefined, xp: undefined }, { happiness: buddy?.happiness }).then(reply => {
            if (reply)
                ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
        });
        res.writeHead(200);
        res.end('Pet successful\n');
        return true;
    }
    if (url.pathname === '/feed') {
        const result = feedBuddy();
        if (result.milestone)
            ctx.queueMilestone(result.milestone);
        const buddy = getCompanion();
        // Determine which action variant to use based on result
        const action = result.refused
            ? (result.msg.includes('messy') ? 'feed_messy' : 'feed_full')
            : 'feed';
        const rewardMatch = result.msg.match(/\+(\d+) pts, \+(\d+) xp/);
        const rewards = rewardMatch ? { points: parseInt(rewardMatch[1]), xp: parseInt(rewardMatch[2]) } : undefined;
        ctx.setAppState({ companionReaction: result.msg, companionIsProactive: false });
        commentOnAction(action, rewards, { hunger: buddy?.hunger, happiness: buddy?.happiness }).then(reply => {
            if (reply)
                ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
        });
        res.writeHead(200);
        res.end(result.msg + '\n');
        return true;
    }
    if (url.pathname === '/clean') {
        const buddy = getCompanion();
        let msg = '';
        let milestone = '';
        if (buddy?.isDeepSleep || buddy?.isSick || (buddy?.health ?? 100) < 100) {
            const healed = healBuddy();
            msg = healed.msg;
            if (healed.milestone)
                ctx.queueMilestone(healed.milestone);
        }
        if ((buddy?.poopCount || 0) > 0 || !msg) {
            const cleanRes = cleanBuddy();
            if (cleanRes.milestone)
                milestone = cleanRes.milestone;
            msg = msg ? msg + '\n' + cleanRes.msg : cleanRes.msg;
        }
        if (milestone)
            ctx.queueMilestone(milestone);
        const isMeds = buddy?.isDeepSleep || buddy?.isSick;
        const action = isMeds
            ? (buddy?.isDeepSleep ? 'heal_deep' : 'heal')
            : 'clean';
        const rewardMatch = msg.match(/\+(\d+) pts, \+(\d+) xp/);
        const rewards = rewardMatch ? { points: parseInt(rewardMatch[1]), xp: parseInt(rewardMatch[2]) } : undefined;
        ctx.setAppState({ companionReaction: msg, companionIsProactive: false });
        commentOnAction(action, rewards, { health: buddy?.health, happiness: buddy?.happiness }).then(reply => {
            if (reply)
                ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
        });
        res.writeHead(200);
        res.end(msg + '\n');
        return true;
    }
    if (url.pathname === '/meds') {
        const buddy = getCompanion();
        const { msg, milestone } = healBuddy();
        if (milestone)
            ctx.queueMilestone(milestone);
        const action = buddy?.isDeepSleep ? 'heal_deep' : (buddy?.isSick || (buddy?.health ?? 100) < 100) ? 'heal' : 'no_meds';
        ctx.setAppState({ companionReaction: msg, companionIsProactive: false });
        commentOnAction(action, undefined, { health: buddy?.health }).then(reply => {
            if (reply)
                ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
        });
        res.writeHead(200);
        res.end(msg + '\n');
        return true;
    }
    if (url.pathname === '/toggle-mode') {
        const msg = toggleTamagotchiMode();
        ctx.setAppState({ companionReaction: msg, companionIsProactive: false });
        res.writeHead(200);
        res.end(msg + '\n');
        return true;
    }
    if (url.pathname === '/toggle-minimal') {
        const msg = toggleMinimalMode();
        const cfg = getGlobalConfig();
        ctx.setAppState({ minimalMode: cfg.minimalMode, companionReaction: msg, companionIsProactive: false });
        res.writeHead(200);
        res.end(msg + '\n');
        return true;
    }
    return false;
}
