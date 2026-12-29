import React, { useEffect, useReducer, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useInput } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
import { getCompanion } from '../roster.js';
import { renderFace } from '../sprites.js';
import { GachonBox } from '../components/GachonBox.js';
import { useArcadeViewport } from '../components/ArcadeViewport.js';
import { wrap } from '../../utils/wrap.js';
import { tc } from '../theme/palette.js';
import { friendshipProgress, FRIENDSHIP_LABELS } from '../../utils/friendship.js';
import { sayInCharacter } from '../../ai/ollama.js';
import { ACTIVITIES, MAX_GUESTS, MIN_SESSION_MS, createSession, energyBlocks, finishSpeech, hearAdmin, isSessionOver, settlePlaydate, startActivity, stepSession, } from './playdate.js';
const WIDTH = 94;
const TEXT_WIDTH = 86;
const MAX_MESSAGE = 120;
/** Guest asked for with `--with <id>` (the Bonds view's Playdate button). */
function requestedGuest() {
    const at = process.argv.indexOf('--with');
    return at >= 0 ? process.argv[at + 1] : undefined;
}
function useListRows(reserved, min, max) {
    const viewport = useArcadeViewport();
    return Math.max(min, Math.min(max, (viewport?.rows ?? 39) - reserved));
}
function GuestPicker({ guests, activeId, onStart, onCancel }) {
    const wanted = requestedGuest();
    const [cursor, setCursor] = useState(() => Math.max(0, guests.findIndex((g) => g.id === wanted)));
    const [chosen, setChosen] = useState(() => (guests.some((g) => g.id === wanted) ? [wanted] : []));
    const [note, setNote] = useState('');
    const rows = useListRows(16, 4, 16);
    const top = Math.max(0, Math.min(cursor - Math.floor(rows / 2), guests.length - rows));
    useInput((input, key) => {
        if (key.escape)
            return onCancel();
        if (guests.length === 0)
            return;
        if (key.upArrow)
            setCursor((c) => (c - 1 + guests.length) % guests.length);
        if (key.downArrow)
            setCursor((c) => (c + 1) % guests.length);
        const id = guests[cursor].id;
        if (input === ' ' && !key.isRepeat) {
            if (chosen.includes(id)) {
                setChosen(chosen.filter((c) => c !== id));
                setNote('');
            }
            else if (chosen.length >= MAX_GUESTS)
                setNote(`Up to ${MAX_GUESTS} guests fit on the desktop.`);
            else {
                setChosen([...chosen, id]);
                setNote('');
            }
        }
        if (key.return && !key.isRepeat)
            onStart(chosen.length ? chosen : [id]);
    });
    return (React.createElement(GachonBox, { title: "PLAYDATE_INVITES", width: WIDTH, borderColor: tc('cyan'), headerVariant: "menu", footerVariant: "none" },
        React.createElement(Text, { bold: true, color: tc('white') },
            "Who should come over? Choose up to ",
            MAX_GUESTS,
            "."),
        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
            guests.length === 0 && (React.createElement(Text, { color: tc('yellow') }, "Everyone else is in deep sleep. Wake a pet with meds first.")),
            guests.slice(top, top + rows).map((g, i) => {
                const here = top + i === cursor;
                const on = chosen.includes(g.id);
                const bond = friendshipProgress(activeId, g.id);
                return (React.createElement(Box, { key: g.id },
                    React.createElement(Text, { bold: here, color: here ? tc('cyan') : on ? tc('green') : tc('white') },
                        here ? '▶' : ' ',
                        " ",
                        on ? '[x]' : '[ ]',
                        " ",
                        g.name.slice(0, 18).padEnd(18),
                        " ",
                        g.species.slice(0, 12).padEnd(12)),
                    React.createElement(Text, { color: tc('cyan') },
                        " ",
                        '█'.repeat(Math.round(bond.percent / 10))),
                    React.createElement(Text, { dimColor: true },
                        '░'.repeat(10 - Math.round(bond.percent / 10)),
                        " ",
                        FRIENDSHIP_LABELS[bond.stage])));
            })),
        React.createElement(Box, { marginTop: 1 },
            React.createElement(Text, { color: tc('yellow') }, note || ' ')),
        React.createElement(Text, { dimColor: true }, "\u2191\u2193 Move   Space Choose   Enter Start   Esc Back")));
}
function PlaydateReportScreen({ report, onDone }) {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        // A key still held from typing must not skip the report
        const t = setTimeout(() => setReady(true), 600);
        return () => clearTimeout(t);
    }, []);
    useInput((_input, key) => { if (ready && !key.isRepeat)
        onDone(); });
    return (React.createElement(GachonBox, { title: "PLAYDATE_COMPLETE", width: WIDTH, borderColor: tc('yellow'), headerVariant: "menu", footerVariant: "menu" },
        React.createElement(Box, { flexDirection: "column", alignItems: "center", paddingY: 1 },
            React.createElement(Text, { bold: true, color: tc('yellow') }, "What a visit!"),
            React.createElement(Box, { marginTop: 1 },
                React.createElement(Text, { color: tc('white'), wrap: "wrap" }, report.summary)),
            React.createElement(Box, { marginTop: 1, flexDirection: "column", alignItems: "center" },
                React.createElement(Text, { color: tc('green') },
                    "+",
                    report.points,
                    " pts   +50 Bond XP and +10 happiness each"),
                React.createElement(Text, { color: tc('cyan') },
                    "+",
                    report.friendship,
                    " friendship for every pair")),
            report.milestones.length > 0 && (React.createElement(Box, { marginTop: 1, flexDirection: "column", alignItems: "center" }, report.milestones.flatMap((m) => wrap(m, TEXT_WIDTH - 6)).slice(0, 8).map((m, i) => (React.createElement(Text, { key: i, bold: true, color: tc('yellow') }, m))))),
            React.createElement(Box, { marginTop: 1 },
                React.createElement(Text, { dimColor: true }, "Saved to their memories. Look under COLLECT, Bonds.")),
            React.createElement(Box, { marginTop: 1 },
                React.createElement(Text, { dimColor: true }, "Press any key to continue")))));
}
function PlaydateSessionView({ pets, onFinish, onLeave }) {
    const [session] = useState(() => createSession(pets.map((c) => ({
        id: c.id,
        name: c.name,
        species: c.species,
        personality: c.personality,
        face: renderFace(c),
        intelligence: c.stats?.intelligence,
    }))));
    const [, redraw] = useReducer((n) => n + 1, 0);
    const [draft, setDraft] = useState('');
    const [note, setNote] = useState('');
    const [typing, setTyping] = useState('');
    const [confirm, setConfirm] = useState(false);
    const rows = useListRows(23, 5, 22);
    const finish = useRef(onFinish);
    finish.current = onFinish;
    const end = () => {
        const report = settlePlaydate(session);
        if (report)
            finish.current(report);
    };
    useEffect(() => {
        let alive = true;
        let busy = false;
        let last = Date.now();
        const timer = setInterval(() => {
            const now = Date.now();
            const elapsed = now - last;
            last = now;
            // The clock keeps running while the model thinks, but nobody else starts
            const speech = stepSession(session, busy ? 0 : elapsed);
            if (busy)
                session.elapsedMs += elapsed;
            if (speech && !busy) {
                busy = true;
                setTyping(speech.pet.name);
                sayInCharacter(speech.prompt, speech.system, 50).then((text) => {
                    if (!alive)
                        return;
                    finishSpeech(session, speech, text);
                    busy = false;
                    setTyping('');
                });
            }
            if (!busy && isSessionOver(session)) {
                clearInterval(timer);
                end();
                return;
            }
            redraw();
        }, 500);
        return () => { alive = false; clearInterval(timer); };
    }, []);
    const early = session.elapsedMs < MIN_SESSION_MS;
    useInput((input, key) => {
        if (confirm) {
            if (key.isRepeat)
                return;
            if (input === 'y' || input === 'Y') {
                if (early)
                    onLeave();
                else
                    end();
            }
            if (input === 'n' || input === 'N' || key.escape)
                setConfirm(false);
            return;
        }
        if (key.escape) {
            if (!key.isRepeat)
                setConfirm(true);
            return;
        }
        if (key.ctrl && input === 'u') {
            setDraft('');
            return;
        }
        if (key.return) {
            if (!key.isRepeat && draft.trim()) {
                hearAdmin(session, draft);
                setDraft('');
                setNote('');
            }
            return;
        }
        if (key.backspace || key.delete) {
            setDraft((d) => d.slice(0, -1));
            return;
        }
        if (!input || key.ctrl || key.meta)
            return;
        const activity = draft === '' ? ACTIVITIES.find((a) => a.key === input) : undefined;
        if (activity) {
            if (!key.isRepeat)
                setNote(startActivity(session, activity.id));
            return;
        }
        setDraft((d) => (d + input).slice(0, MAX_MESSAGE));
    });
    const lines = session.lines.slice(-rows).flatMap((l) => {
        const text = l.kind === 'system' ? `· ${l.text}` : `${l.speaker}: ${l.text}`;
        const color = l.kind === 'system' ? tc('yellow') : l.kind === 'admin' ? tc('green') : l.speaker === pets[0].name ? tc('white') : tc('cyan');
        return wrap(text, TEXT_WIDTH).map((t) => ({ t, color, bold: l.kind === 'admin' }));
    }).slice(-rows);
    const seconds = Math.floor(session.elapsedMs / 1000);
    return (React.createElement(GachonBox, { title: "PLAYDATE_SESSION", width: WIDTH, borderColor: tc('cyan'), headerVariant: "menu", footerVariant: "none" },
        React.createElement(Box, { borderStyle: "single", borderColor: tc('cyan'), paddingX: 1, justifyContent: "space-between" }, session.pets.map((p) => (React.createElement(Box, { key: p.id, flexDirection: "column", width: 20 },
            React.createElement(Text, { bold: true, color: p.leaving ? tc('yellow') : tc('white'), wrap: "truncate-end" },
                p.face,
                " ",
                p.name),
            React.createElement(Text, { color: p.energy > 60 ? tc('green') : p.energy > 30 ? tc('yellow') : tc('red') },
                '█'.repeat(energyBlocks(p.energy)),
                '░'.repeat(10 - energyBlocks(p.energy))),
            React.createElement(Text, { dimColor: true }, typing === p.name ? 'typing...' : p.leaving ? 'going home' : 'energy'))))),
        React.createElement(Box, { flexDirection: "column", height: rows + 2, borderStyle: "single", borderColor: tc('cyan'), paddingX: 1, overflow: "hidden" }, lines.map((l, i) => React.createElement(Text, { key: i, color: l.color, bold: l.bold, wrap: "truncate-end" }, l.t))),
        confirm ? (React.createElement(Box, { borderStyle: "single", borderColor: tc('yellow'), paddingX: 1 },
            React.createElement(Text, { bold: true, color: tc('yellow') }, early ? 'Leave now? Visits under a minute earn nothing.  ' : 'End the playdate now?  '),
            React.createElement(Text, { bold: true, color: tc('green') }, "[Y] Yes  "),
            React.createElement(Text, { bold: true, color: tc('red') }, "[N] Keep playing"))) : (React.createElement(Box, { borderStyle: "single", borderColor: tc('green'), paddingX: 1 },
            React.createElement(Text, { bold: true, color: tc('green') }, "You: "),
            React.createElement(Text, { color: tc('white') },
                draft.slice(-(TEXT_WIDTH - 8)),
                React.createElement(Text, { color: tc('cyan') }, "_")))),
        React.createElement(Text, null, ACTIVITIES.map((a) => {
            const left = a.limit - (session.activityUses[a.id] ?? 0);
            return React.createElement(Text, { key: a.id, color: left > 0 ? tc('cyan') : undefined, dimColor: left <= 0 },
                "[",
                a.key,
                "] ",
                a.label,
                " x",
                left,
                "   ");
        })),
        React.createElement(Text, { color: tc('yellow') }, note || ' '),
        React.createElement(Text, { dimColor: true },
            "Type and press Enter to talk   Esc End   ",
            Math.floor(seconds / 60),
            "m ",
            String(seconds % 60).padStart(2, '0'),
            "s")));
}
export function PlaydateGame({ onDone }) {
    const [active] = useState(() => getCompanion());
    const [guestIds, setGuestIds] = useState(null);
    const [report, setReport] = useState(null);
    const awake = (getGlobalConfig().companions || []).filter((c) => c.id && !c.isDeepSleep);
    if (report)
        return React.createElement(PlaydateReportScreen, { report: report, onDone: onDone });
    if (!active?.id)
        return null;
    if (active.isDeepSleep || !guestIds) {
        return (React.createElement(GuestPicker, { guests: active.isDeepSleep ? [] : awake.filter((c) => c.id !== active.id), activeId: active.id, onStart: setGuestIds, onCancel: onDone }));
    }
    const pets = [active, ...guestIds.map((id) => awake.find((c) => c.id === id)).filter((c) => Boolean(c))];
    return React.createElement(PlaydateSessionView, { pets: pets, onFinish: setReport, onLeave: onDone });
}
