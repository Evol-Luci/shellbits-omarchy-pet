import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { useInput } from '../../ink.js';
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { usePauseWhenHidden } from '../components/ArcadeViewport.js';
import { MouseStage, cellIn } from '../components/Mouse.js';
import { solitaireRecord } from '../solitaireRecord.js';
import { describeMove, easyMove } from './solitaire/hints.js';
import { loadDeal, newDeal, saveDeal } from './solitaire/persistence.js';
import { COLUMNS, anyHomeMove, cardsHome, cardsOf, dealTable, dropMove, finishingMoves, homeMove, isCleared, nameOf, play, replay, suitOf, whyNoDrop, whyNotHome, } from './solitaire/rules.js';
import { settleDeal } from './solitaire/settlement.js';
import { findDeal, solve } from './solitaire/solver.js';
import { Cascade } from './solitaire/ui/Cascade.js';
import { hintMarks, spotAt } from './solitaire/ui/cards.js';
import { Lobby, lobbyItems } from './solitaire/ui/Lobby.js';
import { Menu } from './solitaire/ui/Menu.js';
import { Table } from './solitaire/ui/Table.js';
const FINISH_STEP_MS = 60;
const LOOK_DEEPER_MS = 300;
/** A key held during the last move must not skip the finale. */
const FINALE_GUARD_MS = 450;
const DOUBLE_CLICK_MS = 400;
const NO_EASY_MOVE = 'No easy move left. H looks deeper, U goes back.';
const NOT_SAVED = "This deal can't be saved right now.";
const START = { row: 'column', at: 0, index: 0 };
/** The home piles come after the stock and the waste in the top row. */
const FIRST_HOME = 3;
const sameSpot = (a, b) => a.row === b?.row && a.at === b.at && (a.row === 'top' || a.index === b.index);
const lastCard = (table, column) => ({ row: 'column', at: column, index: Math.max(0, table.columns[column].up.length - 1) });
/**
 * Solitaire: which screen is up, what the keys do, and when a deal is saved and
 * ended. The rules are in solitaire/rules.ts.
 */
export function Solitaire({ onEnd, onCancel, onMilestone, onSettled, controls, reward, seed }) {
    const onEndRef = useRef(onEnd);
    onEndRef.current = onEnd;
    const onMilestoneRef = useRef(onMilestone);
    onMilestoneRef.current = onMilestone;
    const [slot, setSlot] = useState(() => loadDeal(solitaireRecord(getGlobalConfig()).lastPaid));
    const [selected, setSelected] = useState(() => {
        const items = lobbyItems(slot);
        return items[0] === 'draw1' && solitaireRecord(getGlobalConfig()).lastDraw === 3 ? items.indexOf('draw3') : 0;
    });
    const [wanted, setWanted] = useState(null);
    const [problem, setProblem] = useState();
    const [, redraw] = useState(0);
    // Kept in a ref, so a second key that arrives with the first already sees the new screen.
    const place = useRef({ screen: 'lobby', overlay: 'none' });
    const { screen, overlay } = place.current;
    const gameRef = useRef(null);
    const view = useRef({ cursor: START, held: null, hint: null, message: '' });
    const board = useRef(null);
    /** Where the mouse button went down, when that picked something up, and the last click for a double click. */
    const drag = useRef(null);
    const lastClick = useRef(null);
    const saveFailed = useRef(false);
    /** The player knows that quitting would lose the last moves. */
    const warned = useRef(false);
    const finaleSince = useRef(0);
    /** Leaving takes a moment. Nothing may happen to the deal meanwhile. */
    const gone = useRef(false);
    const refresh = () => redraw(n => n + 1);
    const setScreen = (next) => { place.current.screen = next; refresh(); };
    const setOverlay = (next) => { place.current.overlay = next; refresh(); };
    const say = (message) => { view.current.message = message; refresh(); };
    const startClock = () => { if (gameRef.current)
        gameRef.current.since ??= Date.now(); };
    const stopClock = () => {
        const game = gameRef.current;
        if (!game || game.since === null)
            return;
        game.deal.elapsedMs += Date.now() - game.since;
        game.since = null;
    };
    const elapsed = (game) => game.deal.elapsedMs + (game.since === null ? 0 : Date.now() - game.since);
    /** Writes the deal, with the time up to now. */
    const save = (playing = true) => {
        const game = gameRef.current;
        const ok = saveDeal({ ...game.deal, elapsedMs: elapsed(game) }, playing);
        saveFailed.current = !ok;
        return ok;
    };
    // However the window goes away, another one may pick the deal up.
    useEffect(() => () => { if (gameRef.current)
        save(false); }, []);
    const running = screen === 'table' && overlay === 'none';
    useEffect(() => {
        if (!running)
            return;
        startClock();
        const timer = setInterval(refresh, 1000);
        return () => { clearInterval(timer); stopClock(); };
    }, [running]);
    const pause = () => {
        view.current = { ...view.current, held: null, hint: null, message: '' };
        setOverlay('menu');
    };
    usePauseWhenHidden(() => { if (running)
        pause(); });
    const showFinale = () => {
        finaleSince.current = Date.now();
        setScreen('finale');
    };
    // The last cards go home one by one. The deal itself is already finished and saved.
    useEffect(() => {
        if (screen !== 'finishing')
            return;
        const { deal, table } = gameRef.current;
        const left = finishingMoves(table);
        deal.moves.push(...left);
        save();
        const timer = setInterval(() => {
            const move = left.shift();
            if (move) {
                play(table, move);
                refresh();
            }
            else
                showFinale();
        }, FINISH_STEP_MS);
        return () => {
            clearInterval(timer);
            for (const move of left)
                play(table, move);
        };
    }, [screen]);
    /** The deal is over: count it, then hand over to the arcade's end screen, which pays. */
    const end = () => {
        if (gone.current)
            return;
        const { deal, table } = gameRef.current;
        const result = settleDeal(deal, table);
        if (!result.saved) {
            setOverlay('none');
            setScreen('unpaid');
            return;
        }
        gone.current = true;
        gameRef.current = null;
        if (result.news)
            onMilestoneRef.current?.(result.news);
        onEndRef.current(result.cleared, false, undefined, result.cardsHome);
    };
    const leave = () => {
        if (gameRef.current && !save(false) && place.current.screen === 'table' && !warned.current) {
            warned.current = true;
            setOverlay('none');
            say("This deal can't be saved right now. Esc, S quits anyway.");
            return;
        }
        gone.current = true;
        gameRef.current = null;
        onCancel();
    };
    const open = (deal, table, message = '') => {
        gameRef.current = { deal, table, since: null, easy: easyMove(table) };
        view.current = { cursor: lastCard(table, 0), held: null, hint: null, message };
        setProblem(undefined);
        setWanted(null);
        save();
        // The window closed after the last card but before the deal was counted.
        if (isCleared(table))
            showFinale();
        else if (finishingMoves(table))
            setScreen('finishing');
        else
            setScreen('table');
    };
    const begin = (draw) => {
        let message = '';
        // Another window may have started one since this lobby opened.
        const now = loadDeal(solitaireRecord(getGlobalConfig()).lastPaid);
        if (now.status === 'busy') {
            setSlot(now);
            setSelected(0);
            setWanted(null);
            return;
        }
        if (now.status === 'ok') {
            const paid = settleDeal(now.deal, now.table, true);
            if (!paid.saved) {
                setProblem('The paused deal could not be paid out, so it was kept. Try again in a moment.');
                setWanted(null);
                return;
            }
            if (paid.news)
                onMilestoneRef.current?.(paid.news);
            if (paid.reward)
                message = `Your old deal paid ${paid.reward}`;
            onSettled?.();
        }
        const config = getGlobalConfig();
        config.solitaire = { ...solitaireRecord(config), lastDraw: draw };
        saveGlobalConfig(config);
        const deal = newDeal(seed ?? findDeal(draw), draw);
        open(deal, dealTable(deal.seed, draw), message);
    };
    const pick = (item) => {
        if (item === 'back')
            leave();
        else if (item === 'continue') {
            const now = loadDeal(solitaireRecord(getGlobalConfig()).lastPaid);
            if (now.status === 'ok') {
                open(now.deal, now.table);
                return;
            }
            setSlot(now);
            setSelected(0);
        }
        else {
            const draw = item === 'draw3' ? 3 : 1;
            if (slot.status === 'ok')
                setWanted(draw);
            else
                begin(draw);
        }
    };
    /** Something changed on the table: save it and see whether it is over. */
    const settled = () => {
        const game = gameRef.current;
        game.easy = easyMove(game.table);
        save();
        if (isCleared(game.table)) {
            stopClock();
            showFinale();
        }
        else if (finishingMoves(game.table))
            setScreen('finishing');
        refresh();
    };
    /** `land`: the column the marker goes to. Otherwise it stays as near as it can. */
    const make = (move, land) => {
        const { deal, table } = gameRef.current;
        if (!play(table, move))
            return;
        deal.moves.push(move);
        const { cursor } = view.current;
        if (land !== undefined)
            view.current.cursor = lastCard(table, land);
        else if (cursor.row === 'column') {
            const last = Math.max(0, table.columns[cursor.at].up.length - 1);
            view.current.cursor = { ...cursor, index: Math.min(cursor.index, last) };
        }
        view.current.held = null;
        settled();
    };
    const pickUp = (source, nothing) => {
        const { table } = gameRef.current;
        const cards = cardsOf(table, source);
        if (!cards.length) {
            say(nothing);
            return;
        }
        view.current.held = source;
        if (source.kind === 'column')
            view.current.cursor = { row: 'column', at: source.column, index: source.index };
        else if (view.current.cursor.row === 'top')
            view.current.cursor = lastCard(table, Math.min(COLUMNS - 1, view.current.cursor.at));
        say(`Holding ${cards.length === 1 ? nameOf(cards[0]) : `${cards.length} cards from ${nameOf(cards[0])}`}. Pick a column or home, Esc puts back.`);
    };
    const dropOn = (column) => {
        const { table } = gameRef.current;
        const held = view.current.held;
        if (held.kind === 'column' && held.column === column) {
            view.current.held = null;
            say('');
            return;
        }
        const move = dropMove(table, held, column);
        if (move)
            make(move, column);
        else
            say(whyNoDrop(table, held, column));
    };
    /** Any home pile will do: a card only ever belongs on one of them. */
    const dropHome = () => {
        const { held } = view.current;
        if (held?.kind === 'home') {
            view.current.held = null;
            say('');
        }
        else
            sendHome();
    };
    const dropAt = (spot) => { if (spot.row === 'column')
        dropOn(spot.at);
    else
        dropHome(); };
    /** What the marker is on, if it can be picked up. */
    const sourceAt = (cursor) => {
        if (cursor.row === 'column')
            return { kind: 'column', column: cursor.at, index: cursor.index };
        if (cursor.at === 0)
            return null;
        return cursor.at === 1 ? { kind: 'waste' } : { kind: 'home', suit: cursor.at - FIRST_HOME };
    };
    const draw = () => {
        const { table } = gameRef.current;
        if (!table.stock.length && !table.waste.length)
            say('The stock is used up.');
        else
            make(['draw']);
    };
    const sendHome = () => {
        const { table } = gameRef.current;
        const { held } = view.current;
        if (held) {
            const move = homeMove(table, held);
            if (move)
                make(move);
            else
                say(whyNotHome(table, held));
            return;
        }
        const here = sourceAt(view.current.cursor);
        const move = (here && homeMove(table, here)) ?? anyHomeMove(table);
        if (move)
            make(move);
        else
            say('No card can go home right now.');
    };
    const undo = () => {
        const game = gameRef.current;
        if (!game.deal.moves.length) {
            say('Nothing to undo.');
            return;
        }
        game.deal.moves.pop();
        game.deal.undos++;
        game.table = replay(game.deal.seed, game.deal.draw, game.deal.moves);
        const { cursor } = view.current;
        if (cursor.row === 'column')
            view.current.cursor = lastCard(game.table, cursor.at);
        settled();
    };
    const startOver = () => {
        const game = gameRef.current;
        game.deal.moves = [];
        game.deal.restarts++;
        game.table = dealTable(game.deal.seed, game.deal.draw);
        view.current = { cursor: lastCard(game.table, 0), held: null, hint: null, message: 'The same cards again.' };
        setOverlay('none');
        settled();
    };
    const hint = () => {
        const game = gameRef.current;
        game.deal.hints++;
        const deep = game.easy ? null : solve(game.table, LOOK_DEEPER_MS)?.[0];
        const move = game.easy ?? deep;
        save();
        if (!move) {
            say("No way found. This deal can be won, so go back a few moves.");
            return;
        }
        view.current.hint = hintMarks(game.table, move);
        const text = describeMove(game.table, move);
        say(deep ? `This is a long shot: ${text}.` : `${text[0].toUpperCase()}${text.slice(1)}.`);
    };
    const moveCursor = (dx, dy) => {
        const { table } = gameRef.current;
        const v = view.current;
        const { cursor } = v;
        if (v.held) {
            // Holding cards, the marker only goes where they could be dropped: the last cards and the home piles.
            const homes = COLUMNS - FIRST_HOME;
            if (cursor.row === 'top') {
                if (dy > 0)
                    v.cursor = lastCard(table, cursor.at);
                else if (dx)
                    v.cursor = { row: 'top', at: FIRST_HOME + (cursor.at - FIRST_HOME + dx + homes) % homes };
            }
            else if (dx)
                v.cursor = lastCard(table, (cursor.at + dx + COLUMNS) % COLUMNS);
            else if (dy < 0)
                v.cursor = { row: 'top', at: FIRST_HOME + suitOf(cardsOf(table, v.held).at(-1)) };
        }
        else if (cursor.row === 'top') {
            if (dy > 0)
                v.cursor = { row: 'column', at: cursor.at, index: 0 };
            else if (dx) {
                // The waste covers two places, so column 3 has nothing above it.
                const at = (cursor.at + dx + COLUMNS) % COLUMNS;
                v.cursor = { row: 'top', at: at === 2 ? at + dx : at };
            }
        }
        else if (dx)
            v.cursor = lastCard(table, (cursor.at + dx + COLUMNS) % COLUMNS);
        else if (dy > 0)
            v.cursor = { ...cursor, index: Math.min(cursor.index + 1, Math.max(0, table.columns[cursor.at].up.length - 1)) };
        else if (dy < 0)
            v.cursor = cursor.index > 0 ? { ...cursor, index: cursor.index - 1 } : { row: 'top', at: cursor.at === 2 ? 1 : cursor.at };
        refresh();
    };
    /** The table with the mouse: drag cards, or click them and then the place they go to. */
    const onBoard = ({ kind, button }, spot) => {
        const { table } = gameRef.current;
        const v = view.current;
        const picked = drag.current;
        if (kind === 'drag') {
            // The marker shows where the cards would land.
            const over = spot && (spot.row === 'column' ? lastCard(table, spot.at) : spot.at >= FIRST_HOME ? spot : null);
            if (picked && over && !sameSpot(over, v.cursor)) {
                v.cursor = over;
                refresh();
            }
            return;
        }
        if (kind === 'release') {
            drag.current = null;
            // Let go where it began: that was a click, and the cards stay in hand.
            if (!picked || !v.held || (spot && spot.row === picked.row && spot.at === picked.at))
                return;
            if (spot && (spot.row === 'column' || spot.at >= FIRST_HOME))
                dropAt(spot);
            if (v.held) {
                v.held = null;
                refresh();
            }
            return;
        }
        if (button === 'middle')
            return;
        v.hint = null;
        v.message = '';
        const double = lastClick.current !== null && sameSpot(lastClick.current.spot, spot) && Date.now() - lastClick.current.at < DOUBLE_CLICK_MS;
        lastClick.current = spot && button === 'left' && !double ? { at: Date.now(), spot } : null;
        const source = spot && sourceAt(spot);
        if (button === 'right' || (double && source && homeMove(table, source))) {
            v.held = null;
            const move = source && homeMove(table, source);
            if (move)
                make(move);
            else
                say(source ? whyNotHome(table, source) : '');
            return;
        }
        if (!spot) {
            v.held = null;
            refresh();
            return;
        }
        if (spot.row === 'top' && spot.at === 0) {
            v.held = null;
            draw();
            return;
        }
        if (v.held) {
            if (spot.row === 'top' && spot.at < FIRST_HOME) {
                v.held = null;
                refresh();
            }
            else
                dropAt(spot);
            return;
        }
        v.cursor = spot;
        pickUp(source, spot.row === 'column' ? `Column ${spot.at + 1} is empty.` : 'Nothing to pick up here.');
        if (v.held)
            drag.current = spot;
    };
    const onMouse = (event) => {
        if (gone.current)
            return;
        const { screen, overlay } = place.current;
        if (screen === 'table' && overlay === 'none') {
            const cell = cellIn(board.current, event);
            onBoard(event, cell && spotAt(gameRef.current.table, cell));
        }
        else if (event.kind === 'press' && screen !== 'lobby' && (screen !== 'table' || overlay === 'help'))
            onKey(' ', { return: false });
    };
    /** A key by name, for the parts of the screen that stand for one. */
    const pressKey = (name) => { if (name === 'esc')
        onKey('', { escape: true });
    else
        onKey(name, {}); };
    const onKey = (input, key) => {
        if (gone.current)
            return;
        const { screen, overlay } = place.current;
        const lower = input.toLowerCase();
        const dx = key.leftArrow || lower === 'a' ? -1 : key.rightArrow || lower === 'd' ? 1 : 0;
        const dy = dx ? 0 : key.upArrow || lower === 'w' ? -1 : key.downArrow || lower === 's' ? 1 : 0;
        const act = key.return || input === ' ';
        // Only the marker follows a held key.
        if (key.isRepeat && !((dx || dy) && screen === 'table' && overlay === 'none'))
            return;
        if (screen === 'lobby') {
            if (wanted) {
                if (lower === 'y')
                    begin(wanted);
                else if (key.escape || lower === 'n')
                    setWanted(null);
                return;
            }
            const items = lobbyItems(slot);
            if (key.escape)
                leave();
            else if (dy)
                setSelected(i => (i + dy + items.length) % items.length);
            else if (act)
                pick(items[selected]);
            return;
        }
        if (screen === 'finishing') {
            showFinale();
            return;
        }
        if (screen === 'finale') {
            if (Date.now() - finaleSince.current >= FINALE_GUARD_MS)
                end();
            return;
        }
        if (screen === 'unpaid') {
            if (key.escape)
                leave();
            else
                end();
            return;
        }
        if (overlay === 'help') {
            setOverlay('menu');
            return;
        }
        if (overlay === 'giveup') {
            if (lower === 'y')
                end();
            else if (key.escape || lower === 'n')
                setOverlay('menu');
            return;
        }
        if (overlay === 'menu') {
            if (key.escape)
                setOverlay('none');
            else if (lower === 's')
                leave();
            else if (lower === 'r')
                startOver();
            else if (lower === 'g')
                setOverlay('giveup');
            else if (input === '?')
                setOverlay('help');
            return;
        }
        const v = view.current;
        v.hint = null;
        v.message = '';
        if (dx || dy) {
            moveCursor(dx, dy);
            return;
        }
        if (/^[1-7]$/.test(input)) {
            const column = Number(input) - 1;
            if (v.held)
                dropOn(column);
            else
                pickUp({ kind: 'column', column, index: 0 }, `Column ${input} is empty.`);
            return;
        }
        if (act) {
            if (v.held) {
                dropAt(v.cursor);
                return;
            }
            const source = sourceAt(v.cursor);
            if (source)
                pickUp(source, 'Nothing to pick up here.');
            else
                draw();
            return;
        }
        if (lower === 'f') {
            sendHome();
            return;
        }
        // Every other key first puts back what is held, and some do nothing more.
        const held = v.held;
        v.held = null;
        if (key.escape) {
            if (held)
                refresh();
            else
                pause();
        }
        else if (lower === 'e')
            draw();
        else if (lower === 'h')
            hint();
        else if (lower === 't') {
            if (held)
                refresh();
            else
                pickUp({ kind: 'waste' }, 'The waste is empty. E draws.');
        }
        else if (lower === 'u' || lower === 'z' || key.backspace || key.delete) {
            if (held)
                refresh();
            else
                undo();
        }
        else if (input === '?')
            setOverlay('help');
        else {
            v.held = held;
            refresh();
        }
    };
    useInput(onKey);
    const config = getGlobalConfig();
    const clears = config.highScores?.solitaire ?? 0;
    const fastestMs = config.highScoreTimes?.solitaire;
    const game = gameRef.current;
    // Once the deal is handed over, the last picture stays until the arcade changes the screen.
    const lastGame = useRef(null);
    if (game)
        lastGame.current = game;
    const shown = game ?? lastGame.current;
    if (screen === 'lobby' || !shown) {
        return React.createElement(MouseStage, { onMouse: onMouse },
            React.createElement(Lobby, { slot: slot, selected: selected, confirming: wanted !== null, problem: problem, clears: clears, fastestMs: fastestMs, controls: controls, reward: reward, onPick: pick, onKey: pressKey }));
    }
    const { cursor, held, hint: hinted, message } = view.current;
    const worried = screen === 'table' && !shown.easy;
    const alert = screen === 'unpaid' || (saveFailed.current && !message);
    const text = screen === 'unpaid'
        ? 'This could not be saved. Any key tries again, Esc keeps it for later.'
        : message || (saveFailed.current ? NOT_SAVED : worried ? NO_EASY_MOVE : '');
    return (React.createElement(MouseStage, { onMouse: onMouse },
        React.createElement(Table, { table: shown.table, marks: { cursor, held, hint: hinted }, numbers: { moves: shown.deal.moves.length, elapsedMs: elapsed(shown), clears, fastestMs }, message: text, alert: alert, phase: overlay !== 'none' ? 'paused' : screen === 'finale' || screen === 'finishing' || isCleared(shown.table) ? 'won' : 'playing', worried: worried, cover: screen === 'finale'
                ? React.createElement(Cascade, { onDone: end })
                : overlay !== 'none' ? React.createElement(Menu, { overlay: overlay, home: cardsHome(shown.table), onKey: pressKey }) : undefined, board: board, onKey: pressKey })));
}
