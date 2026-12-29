import { pushEvent } from '../../utils/chat-log.js';
import { renameBuddy, toggleFavorite, toggleFavoritesOnly, getCompanion } from '../../buddy/roster.js';
import { processChatReward } from '../../buddy/rewards.js';
import { askBuddy, commentOnAction } from '../../ai/ollama.js';
import { platform } from '../../platform/index.js';
import { getGlobalConfig } from '../../utils/config.js';
import { checkPlaydateMilestones, checkSocialMilestones } from '../../buddy/achievements.js';
import { addPersonalEnrichment, checkFriendshipMilestones } from '../../utils/friendship.js';
import { getMemories } from '../../utils/important-memories.js';
import { getPetContext, savePetContext } from '../../utils/pet-context.js';
const { enableFocus, disableFocus } = platform;
export function handleSocialRoutes(url, req, res, ctx) {
    if (url.pathname === '/talk') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            const text = body || url.searchParams.get('msg') || 'hello';
            if (text.trim()) {
                askBuddy(text).then(response => {
                    const rewards = processChatReward();
                    const levelStr = rewards?.leveledUp ? `\nLVL UP! Bond Lvl ${rewards.newLevel}! 🎉` : '';
                    ctx.setAppState({ companionReaction: response + `\n(+${rewards?.points} pts, +${rewards?.xp} xp${levelStr})`, companionIsProactive: false });
                    if (rewards?.milestone)
                        ctx.queueMilestone(rewards.milestone);
                });
            }
            res.writeHead(200);
            res.end('Talk successful\n');
        });
        return true;
    }
    if (url.pathname === '/rename') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            const newName = body || url.searchParams.get('name');
            if (newName) {
                const msg = renameBuddy(newName);
                ctx.setAppState({ companionReaction: msg, companionIsProactive: false });
                res.writeHead(200);
                res.end((msg || '') + '\n');
            }
            else {
                res.writeHead(400);
                res.end('Missing name\n');
            }
        });
        return true;
    }
    if (url.pathname === '/toggle-favorite') {
        const msg = toggleFavorite();
        ctx.setAppState({ companionReaction: msg, companionIsProactive: false });
        res.writeHead(200);
        res.end((msg || '') + '\n');
        return true;
    }
    if (url.pathname === '/toggle-favs-only') {
        const msg = toggleFavoritesOnly();
        ctx.setAppState({ companionReaction: msg, companionIsProactive: false });
        res.writeHead(200);
        res.end((msg || '') + '\n');
        return true;
    }
    // ── Social Hub ──────────────────────────────────────────────────────────────
    if (url.pathname === '/social') {
        const nextSocial = !ctx.showSocial;
        nextSocial ? enableFocus() : disableFocus();
        ctx.setAppState({
            showSocial: nextSocial,
            showMenu: false,
            showShop: false,
            showWardrobe: false,
            showAchievements: false,
            isPlaying: false,
            isSocializing: false,
            activeGame: undefined,
        });
        res.writeHead(200);
        res.end('Social toggled\n');
        return true;
    }
    if (url.pathname === '/social-play') {
        const partnerParam = url.searchParams.get('partners') ?? '';
        const partnerIds = partnerParam.split(',').filter(Boolean);
        if (partnerIds.length === 0) {
            res.writeHead(400);
            res.end('Missing partners\n');
            return true;
        }
        enableFocus();
        ctx.setAppState({
            isSocializing: true,
            playdatePartnerIds: partnerIds,
            showSocial: false,
            showMenu: false,
            showShop: false,
            showWardrobe: false,
            showAchievements: false,
            isPlaying: false,
            activeGame: undefined,
        });
        res.writeHead(200);
        res.end('Playdate started\n');
        return true;
    }
    if (url.pathname === '/end-social') {
        disableFocus();
        const cfg = getGlobalConfig();
        const playMilestone = checkPlaydateMilestones(cfg);
        if (playMilestone)
            ctx.queueMilestone(playMilestone);
        const socialMilestone = checkSocialMilestones(cfg);
        if (socialMilestone)
            ctx.queueMilestone(socialMilestone);
        ctx.setAppState({
            isSocializing: false,
            playdatePartnerIds: [],
            activeGame: undefined,
        });
        res.writeHead(200);
        res.end('Playdate ended\n');
        return true;
    }
    if (url.pathname === '/playdate-approve') {
        const requesterId = url.searchParams.get('id');
        if (!requesterId) {
            res.writeHead(400);
            res.end('Missing id\n');
            return true;
        }
        enableFocus();
        ctx.setAppState({
            isSocializing: true,
            playdatePartnerIds: [requesterId],
            pendingPlaydateRequest: undefined,
            showMenu: false,
            showShop: false,
            showWardrobe: false,
            showAchievements: false,
            isPlaying: false,
        });
        res.writeHead(200);
        res.end('Playdate approved\n');
        return true;
    }
    if (url.pathname === '/playdate-deny') {
        const requesterId = url.searchParams.get('id');
        const requesterName = url.searchParams.get('name') ?? 'Friend';
        ctx.setAppState({ pendingPlaydateRequest: undefined });
        const buddy = getCompanion();
        if (buddy) {
            commentOnAction('playdate_denied', undefined, { label: requesterName }).then(reply => {
                if (reply)
                    ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
            });
        }
        res.writeHead(200);
        res.end('Playdate denied\n');
        return true;
    }
    // ── Memory reflection ───────────────────────────────────────────────────────
    if (url.pathname === '/reflect') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            const msg = body || url.searchParams.get('msg') || '';
            const memoryId = url.searchParams.get('memoryId') || '';
            if (!msg.trim()) {
                res.writeHead(400);
                res.end('Missing msg\n');
                return;
            }
            const buddy = getCompanion();
            if (!buddy?.id) {
                res.writeHead(400);
                res.end('No active companion\n');
                return;
            }
            // Find the memory to get participant context
            const memories = getMemories(buddy.id);
            const memory = memories.find(m => m.id === memoryId);
            const participants = memory?.participants ?? [];
            const otherNames = participants.filter(n => n !== buddy.name);
            const label = otherNames.join(', ') || 'a companion';
            // Build enriched prompt — prepend memory context to the message
            const memoryContext = memory
                ? `[MEMORY CONTEXT: ${memory.title} — ${memory.summary}]\nAdmin asks: ${msg}`
                : msg;
            askBuddy(memoryContext).then(reply => {
                if (!reply)
                    return;
                // Save to pet context as a memory reflection entry
                const pctx = getPetContext(buddy.id);
                pushEvent(pctx, `[memory_reflection] about ${label}: ${reply}`);
                pctx.lastInteraction = Date.now();
                savePetContext(pctx);
                // Enrich friendship asymmetrically with each participant
                const config = getGlobalConfig();
                const companions = config.companions || [];
                for (const participantName of otherNames) {
                    const partner = companions.find((c) => c.name === participantName && c.id !== buddy.id);
                    if (!partner?.id)
                        continue;
                    const { record, levelChanged, newLevel } = addPersonalEnrichment(buddy.id, partner.id, 2);
                    if (levelChanged) {
                        const milestoneMsg = checkFriendshipMilestones(record);
                        if (milestoneMsg)
                            ctx.queueMilestone(milestoneMsg);
                    }
                }
                ctx.setAppState({ companionReaction: reply, companionIsProactive: false });
                res.writeHead(200);
                res.end('Reflected\n');
            }).catch(() => { res.writeHead(500); res.end('Error\n'); });
        });
        return true;
    }
    return false;
}
