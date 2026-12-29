/**
 * Social events: Direct Message exchanges between companions.
 *
 * triggerDMExchange() generates a sequential LLM conversation between two
 * companions, saves it to both their chat archives, writes an important memory,
 * and returns the last received message so App.tsx can surface it in the UI.
 */
import { sayInCharacter } from '../ai/ollama.js';
import { awardSocialMilestones } from './achievements.js';
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { pushEvent } from '../utils/chat-log.js';
import { getPetContext, savePetContext } from '../utils/pet-context.js';
import { addPositiveInteraction, checkFriendshipMilestones } from '../utils/friendship.js';
import { saveMemory } from '../utils/important-memories.js';
// DM fallback lines used when Ollama is unreachable
const DM_FALLBACKS_SENDER = [
    'Hey! Just wanted to say hi.',
    'I was thinking about you earlier.',
    'Do you ever just stare at the ceiling and think about snacks?',
    'I saw something funny today and thought of you.',
    'What are you up to?',
];
const DM_FALLBACKS_REPLY = [
    'Oh hi! Always happy to hear from you!',
    'Aww, that means a lot.',
    'Only constantly. Especially cheese.',
    'Ha! Tell me everything.',
    'Just existing, you know.',
];
function rand(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}
async function callOllamaDM(prompt, systemPrompt, fallback) {
    return (await sayInCharacter(prompt, systemPrompt)) ?? fallback;
}
function buildDMSystemPrompt(speaker, other, history) {
    const historyBlock = history.length > 0
        ? `\nConversation so far:\n${history.join('\n')}`
        : '';
    return `You are ${speaker.name}, a ${speaker.species}. Personality: ${speaker.personality}
You are sending a direct message to your friend ${other.name}, a ${other.species}.
Rules:
1. Reply in 1-2 short, casual sentences only.
2. Stay strictly in character as ${speaker.name} the ${speaker.species}.
3. Do NOT greet at the start of every message — only for the first.
4. Keep it fun, friendly, and natural.
5. NO quotation marks, NO asterisks for actions, just plain text.${historyBlock}`;
}
export async function triggerDMExchange(sender, recipient, queueMilestone) {
    if (!sender.id || !recipient.id)
        return '';
    const senderTurns = 1 + Math.floor(Math.random() * 3); // 1–3 sender messages
    const recipientTurns = 1 + Math.floor(Math.random() * 3); // 1–3 replies
    const history = [];
    // Each pet's own view: → for what it said, ← for what the other one said
    const senderLog = [];
    const recipientLog = [];
    let lastReply = '';
    // Sender speaks first
    for (let i = 0; i < senderTurns; i++) {
        const isFirst = i === 0;
        const prompt = isFirst
            ? `Start a casual DM conversation with ${recipient.name}.`
            : `Continue the conversation. Keep it brief and natural.`;
        const sys = buildDMSystemPrompt(sender, recipient, history);
        const fallback = rand(DM_FALLBACKS_SENDER);
        const msg = await callOllamaDM(prompt, sys, fallback);
        history.push(`${sender.name}: ${msg}`);
        senderLog.push(`[DM → ${recipient.name}] ${sender.name}: ${msg}`);
        recipientLog.push(`[DM ← ${sender.name}] ${sender.name}: ${msg}`);
    }
    // Recipient replies
    for (let i = 0; i < recipientTurns; i++) {
        const prompt = i === 0
            ? `${sender.name} just messaged you. Reply naturally.`
            : `Keep the conversation going briefly.`;
        const sys = buildDMSystemPrompt(recipient, sender, history);
        const fallback = rand(DM_FALLBACKS_REPLY);
        const msg = await callOllamaDM(prompt, sys, fallback);
        history.push(`${recipient.name}: ${msg}`);
        senderLog.push(`[DM ← ${recipient.name}] ${recipient.name}: ${msg}`);
        recipientLog.push(`[DM → ${sender.name}] ${recipient.name}: ${msg}`);
        lastReply = msg;
    }
    // Save to both companions' chat archives
    const senderCtx = getPetContext(sender.id);
    pushEvent(senderCtx, ...senderLog);
    senderCtx.lastInteraction = Date.now();
    savePetContext(senderCtx);
    const recipientCtx = getPetContext(recipient.id);
    pushEvent(recipientCtx, ...recipientLog);
    recipientCtx.lastInteraction = Date.now();
    savePetContext(recipientCtx);
    // Important memory for both
    const summary = `${sender.name} and ${recipient.name} exchanged ${history.length} messages.`;
    const memBase = {
        type: 'dm_exchange',
        timestamp: Date.now(),
        title: `DM: ${sender.name} → ${recipient.name}`,
        participants: [sender.name, recipient.name],
        participantIds: [sender.id, recipient.id],
        summary,
        fullLog: history,
        tags: ['dm', sender.personality, recipient.personality],
    };
    saveMemory(sender.id, memBase);
    saveMemory(recipient.id, memBase);
    // Credit friendship
    const record = addPositiveInteraction(sender.id, recipient.id, 1, { dms: 1 });
    const friendMsg = checkFriendshipMilestones(record);
    if (friendMsg)
        queueMilestone(friendMsg);
    const config = getGlobalConfig();
    config.totalDMExchanges = (config.totalDMExchanges || 0) + 1;
    saveGlobalConfig(config);
    const awards = awardSocialMilestones();
    if (awards)
        queueMilestone(awards);
    // What the on-screen pet just received
    return lastReply;
}
