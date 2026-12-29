import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { useInput } from '../../ink.js';
import { commentOnExpedition } from '../../ai/ollama.js';
import { getGlobalConfig } from '../../utils/config.js';
import { collectedPets } from '../meadow.js';
import { inDanger } from './sector-crawl/board.js';
import { LORE } from './sector-crawl/content.js';
import { act, hex } from './sector-crawl/engine.js';
import { startRun } from './sector-crawl/expedition.js';
import { clearRun, loadRun, saveRun } from './sector-crawl/persistence.js';
import { outcomeLine, settleRun } from './sector-crawl/settlement.js';
import { foesOf } from './sector-crawl/battle.js';
import { menuEntries } from './sector-crawl/ui/battleMenu.js';
import { BattleScreen } from './sector-crawl/ui/BattleScreen.js';
import { FRAME_MS, LENGTH } from './sector-crawl/ui/battleStage.js';
import { Archive, TABS } from './sector-crawl/ui/Archive.js';
import { Lobby, lobbyItems } from './sector-crawl/ui/Lobby.js';
import { RunScreen } from './sector-crawl/ui/RunScreen.js';
import { Summary } from './sector-crawl/ui/Summary.js';
import { payLine } from './sector-crawl/ui/summaryText.js';
/** A key held at the moment a run ends must not skip its last screen. */
const SUMMARY_GUARD_MS = 450;
/** The enemy picked by hand while it stands, otherwise the first one that can be hurt. */
function targetOf(run, picked) {
    const foes = foesOf(run);
    return (foes.find(e => e.id === picked) ?? foes.find(e => !e.shielded) ?? foes[0])?.id;
}
/** Between two pictures while everyone in a battle waits for you. */
const IDLE_MS = 300;
/**
 * Sector Crawl's front door: which screen is up, what each key does there, and
 * when the run is saved and paid. The rules are in sector-crawl/engine.ts.
 */
export function SectorCrawl({ onExit, onSettled, seed }) {
    const [slot, setSlot] = useState(() => loadRun());
    const [screen, setScreen] = useState('lobby');
    const [, redraw] = useState(0);
    const runRef = useRef(null);
    const resultRef = useRef(null);
    const [selected, setSelected] = useState(0);
    const [wanted, setWanted] = useState(null);
    const [problem, setProblem] = useState();
    const [tab, setTab] = useState(0);
    const [page, setPage] = useState(0);
    const [overlay, setOverlay] = useState('none');
    const [cursor, setCursor] = useState({ x: 0, y: 0 });
    const [saveFailed, setSaveFailed] = useState(false);
    const [ready, setReady] = useState(false);
    const [line, setLine] = useState();
    // Leaving takes a moment. Keys pressed meanwhile must not reach a run that is already put away.
    const gone = useRef(false);
    const exit = () => {
        gone.current = true;
        onExit();
    };
    const run = runRef.current;
    const phase = run?.phase;
    // A battle is worked out at once and then played back. `film` is the part still to be shown.
    const [film, setFilm] = useState(null);
    const [tick, setTick] = useState(0);
    const [menu, setMenu] = useState('main');
    const [choice, setChoice] = useState(0);
    const [aim, setAim] = useState();
    const fighting = screen === 'run' && overlay === 'none' && (phase === 'battle' || film !== null);
    useEffect(() => {
        if (!fighting)
            return;
        const timer = setInterval(() => {
            setTick(n => n + (film ? 1 : 4));
            setFilm(f => {
                if (!f)
                    return f;
                if (f.t + 1 < LENGTH[f.beats[f.i].kind])
                    return { ...f, t: f.t + 1 };
                return f.i + 1 < f.beats.length ? { ...f, i: f.i + 1, t: 0 } : null;
            });
        }, film ? FRAME_MS : IDLE_MS);
        return () => clearInterval(timer);
    }, [fighting, film !== null]);
    // The end screen waits for the last blow to land.
    useEffect(() => {
        const now = runRef.current;
        if (!film && screen === 'run' && now?.phase === 'over')
            showSummary(now);
    }, [film]);
    useEffect(() => {
        if (screen !== 'summary')
            return;
        setReady(false);
        const t = setTimeout(() => setReady(true), SUMMARY_GUARD_MS);
        return () => clearTimeout(t);
    }, [screen]);
    // The pet may add a line of its own at a fire and at the end. Play never waits for it.
    const moment = screen === 'summary' ? 'end' : screen === 'run' && phase === 'campfire' ? 'campfire' : null;
    useEffect(() => {
        setLine(undefined);
        const now = runRef.current;
        if (!moment || !now?.pet.id)
            return;
        const stop = new AbortController();
        const about = moment === 'end'
            ? outcomeLine({ ...now, outcome: now.outcome ?? 'left' })
            : `You are in sector ${hex(now.floor.number)} with ${now.hp} of ${now.maxHp} health${now.campfire?.ally ? `, and ${now.campfire.ally.name} is here` : ''}.`;
        commentOnExpedition({ companionId: now.pet.id, stage: moment, about, signal: stop.signal })
            .then(said => { if (said && !stop.signal.aborted)
            setLine(said); })
            .catch(() => { });
        return () => stop.abort();
    }, [moment]);
    // However the window goes away, another one may pick the run up.
    useEffect(() => () => {
        const now = runRef.current;
        if (now && now.phase !== 'over')
            saveRun(now, false);
    }, []);
    /** Pays the run if it has not been paid yet. False when the save failed. */
    const settle = (now) => {
        if (resultRef.current?.saved)
            return true;
        resultRef.current = settleRun(now);
        if (resultRef.current.saved)
            onSettled?.();
        return resultRef.current.saved;
    };
    const showSummary = (now) => {
        if (settle(now))
            clearRun();
        setOverlay('none');
        setScreen('summary');
    };
    const toLobby = () => {
        runRef.current = null;
        resultRef.current = null;
        setSlot(loadRun());
        setSelected(0);
        setWanted(null);
        setScreen('lobby');
    };
    const play = (next) => {
        runRef.current = next;
        resultRef.current = null;
        setProblem(undefined);
        setOverlay('none');
        setFilm(null);
        setMenu('main');
        setChoice(0);
        setSaveFailed(!saveRun(next));
        // A run that ended just before the window closed goes straight to its results.
        if (next.phase === 'over') {
            showSummary(next);
            return;
        }
        if (next.phase === 'home')
            settle(next);
        setScreen('run');
    };
    const begin = (kind) => {
        // Another window may have started one since this lobby opened.
        const now = loadRun();
        if (now.status === 'busy') {
            setSlot(now);
            setWanted(null);
            return;
        }
        if (now.status === 'ok') {
            act(now.run, { type: 'leave' });
            const paid = settleRun(now.run);
            if (!paid.saved) {
                setProblem('The paused run could not be paid out, so it was kept. Try again in a moment.');
                setWanted(null);
                return;
            }
            clearRun();
            onSettled?.();
        }
        setWanted(null);
        play(startRun(kind === 'daily' ? 'daily' : 'standard', seed));
    };
    const pick = (item) => {
        setProblem(undefined);
        if (item === 'back')
            exit();
        else if (item === 'archive')
            setScreen('archive');
        else if (item === 'continue') {
            const now = loadRun();
            setSlot(now);
            if (now.status === 'ok')
                play(now.run);
        }
        else if (slot.status === 'ok')
            setWanted(item);
        else
            begin(item);
    };
    const send = (action) => {
        const now = runRef.current;
        // The story is paid before the Deep opens, or its reward could be lost down there.
        if (now.phase === 'home' && !settle(now)) {
            redraw(n => n + 1);
            return;
        }
        const deeper = now.phase === 'home' && action.type === 'choose' && action.index === 1;
        if (!act(now, action)) {
            redraw(n => n + 1);
            return;
        }
        if (deeper)
            resultRef.current = null;
        setSaveFailed(!saveRun(now));
        if (now.beats?.length) {
            setMenu('main');
            setChoice(0);
            setFilm({ beats: now.beats, i: 0, t: 0 });
        }
        else if (now.phase === 'over') {
            showSummary(now);
            return;
        }
        if (now.phase === 'home')
            settle(now);
        redraw(n => n + 1);
    };
    const quit = () => {
        const now = runRef.current;
        if (!saveRun(now, false)) {
            setSaveFailed(true);
            setOverlay('none');
            return;
        }
        runRef.current = null;
        exit();
    };
    useInput((input, key) => {
        if (gone.current)
            return;
        const lower = input.toLowerCase();
        const dx = key.leftArrow || lower === 'a' ? -1 : key.rightArrow || lower === 'd' ? 1 : 0;
        const dy = dx ? 0 : key.upArrow || lower === 'w' ? -1 : key.downArrow || lower === 's' ? 1 : 0;
        const moving = dx !== 0 || dy !== 0;
        if (screen === 'summary') {
            if (!ready || key.isRepeat)
                return;
            const now = runRef.current;
            if (!resultRef.current?.saved && !settle(now)) {
                redraw(n => n + 1);
                if (lower !== 'r')
                    exit();
                return;
            }
            if (lower !== 'r') {
                clearRun();
                exit();
                return;
            }
            clearRun();
            begin(now.daily ? 'daily' : 'new');
            return;
        }
        if (screen === 'archive') {
            if (key.escape) {
                toLobby();
                return;
            }
            if (/^[1-4]$/.test(input))
                setTab(Number(input) - 1);
            else if (dx)
                setTab(t => (t + dx + TABS.length) % TABS.length);
            else if (dy && TABS[tab] === 'Codex')
                setPage(p => (p + dy + LORE.length) % LORE.length);
            return;
        }
        if (screen === 'lobby') {
            if (key.isRepeat)
                return;
            if (wanted) {
                if (lower === 'y')
                    begin(wanted);
                else if (key.escape || lower === 'n')
                    setWanted(null);
                return;
            }
            const items = lobbyItems(slot);
            if (key.escape)
                exit();
            else if (dy)
                setSelected(i => (i + dy + items.length) % items.length);
            else if (key.return || input === ' ')
                pick(items[selected]);
            return;
        }
        const now = runRef.current;
        const marking = overlay === 'inspect' || overlay === 'blink';
        if (overlay === 'none' && film) {
            // Held from walking into the fight: not a wish to skip it.
            const held = key.isRepeat || (film.i === 0 && film.t < 4 && film.beats[0].kind === 'open');
            if (!held)
                setFilm(null);
            return;
        }
        // Holding a key walks, but never into a fight and never confirms anything.
        if (key.isRepeat && !(moving && (marking || (overlay === 'none' && now.phase === 'explore' && !inDanger(now)))))
            return;
        if (overlay === 'menu') {
            if (key.escape)
                setOverlay('none');
            else if (lower === 's')
                quit();
            else if (lower === 'l')
                setOverlay('leave');
            else if (input === '?')
                setOverlay('help');
            return;
        }
        if (overlay === 'leave') {
            if (lower === 'y') {
                setOverlay('none');
                send({ type: 'leave' });
            }
            else if (key.escape || lower === 'n')
                setOverlay('none');
            return;
        }
        if (overlay === 'help') {
            setOverlay('none');
            return;
        }
        if (marking) {
            if (moving) {
                setCursor(c => ({
                    x: Math.max(0, Math.min(now.floor.width - 1, c.x + dx)),
                    y: Math.max(0, Math.min(now.floor.height - 1, c.y + dy)),
                }));
            }
            else if (key.escape || (overlay === 'inspect' && (lower === 'x' || key.return)))
                setOverlay('none');
            else if (overlay === 'blink' && (key.return || lower === 'b')) {
                const belt = now.belt.blink;
                send({ type: 'blink', ...cursor });
                // A refused landing keeps the marker up, with the reason next to it.
                if (now.belt.blink < belt)
                    setOverlay('none');
            }
            return;
        }
        if (key.escape && now.phase === 'battle' && menu !== 'main') {
            setMenu('main');
            setChoice(0);
            return;
        }
        if (key.escape) {
            setOverlay('menu');
            return;
        }
        if (input === '?') {
            setOverlay('help');
            return;
        }
        if (now.phase === 'battle') {
            const entries = menuEntries(now, menu);
            const foes = foesOf(now);
            const at = targetOf(now, aim);
            const digit = /^[1-5]$/.test(input) ? Number(input) - 1 : -1;
            if (dy)
                setChoice(i => (i + dy + entries.length) % entries.length);
            else if (dx)
                setAim(foes[(foes.findIndex(e => e.id === at) + dx + foes.length) % foes.length]?.id);
            else if (key.return || input === ' ' || entries[digit]) {
                const picked = entries[entries[digit] ? digit : choice];
                if (picked.opens) {
                    setMenu(picked.opens);
                    setChoice(0);
                }
                else if (picked.blocked)
                    setChoice(entries.indexOf(picked));
                else
                    send({ type: 'battle', command: picked.command, target: at });
            }
            return;
        }
        if (now.phase !== 'explore') {
            if (/^[1-6]$/.test(input))
                send({ type: 'choose', index: Number(input) - 1 });
            else if (now.phase === 'draft' && lower === 'r')
                send({ type: 'reroll' });
            else if ((now.phase === 'draft' || now.phase === 'replace') && lower === 'k')
                send({ type: 'skip' });
            else if (now.phase === 'campfire' && input === ' ')
                send({ type: 'skip' });
            return;
        }
        if (moving)
            send({ type: 'move', dx, dy });
        else if (input === '.' || input === ' ')
            send({ type: 'wait' });
        else if (lower === 'f')
            send({ type: 'scan' });
        else if (lower === 'e' || key.return)
            send({ type: 'interact' });
        else if (lower === 'i')
            send({ type: 'patch' });
        else if (lower === 'g')
            send({ type: 'emp' });
        else if (lower === 'x') {
            setCursor({ ...now.player });
            setOverlay('inspect');
        }
        else if (lower === 'b') {
            if (now.belt.blink > 0) {
                setCursor({ ...now.player });
                setOverlay('blink');
            }
            else
                send({ type: 'blink', ...now.player });
        }
    });
    if (screen === 'archive')
        return React.createElement(Archive, { tab: TABS[tab], page: page });
    if (screen === 'lobby' || !run)
        return React.createElement(Lobby, { slot: slot, selected: selected, confirming: wanted !== null, problem: problem });
    // The run belongs to the pet that started it, also when another one is active now.
    const companion = collectedPets(getGlobalConfig()).find(p => p.id === run.pet.id);
    const result = resultRef.current;
    if (screen === 'summary' && result)
        return React.createElement(Summary, { run: run, result: result, companion: companion, line: line, ready: ready });
    const homeNote = !result?.saved
        ? 'The reward could not be saved yet. Any choice tries again.'
        : result.repeat ? 'This part of the run is already paid.' : `Score ${result.score.toLocaleString('en-US')}. ${payLine(result.reward)}`;
    const warning = saveFailed ? 'This run cannot be saved right now. Closing the window would lose the latest moves.' : undefined;
    if (fighting) {
        return (React.createElement(BattleScreen, { run: run, companion: companion, beat: film?.beats[film.i], t: film?.t ?? 0, tick: tick, menu: menu, selected: choice, target: targetOf(run, aim), warning: warning }));
    }
    return (React.createElement(RunScreen, { run: run, overlay: overlay, cursor: cursor, companion: companion, line: line, homeNote: homeNote, warning: warning }));
}
