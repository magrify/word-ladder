// Word Ladder: turn the start word into the target word, one letter at a time.
// Every rung of the ladder must be a real word from the dictionary in words.js,
// and only the letter you pick may change. Fewer steps and a faster clock score
// more; the par for each level is the shortest possible ladder, which the game
// proves with its own breadth-first search over the dictionary when it loads.
import { WORDS, LEVELS } from './words.js';

const DICT = new Set(WORDS.split(' '));
const app = document.getElementById('app');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

/** Every dictionary word one letter away from w. */
function neighbors(w) {
  const out = [];
  for (let i = 0; i < 4; i++) {
    for (let c = 97; c < 123; c++) {
      const n = w.slice(0, i) + String.fromCharCode(c) + w.slice(i + 1);
      if (n !== w && DICT.has(n)) out.push(n);
    }
  }
  return out;
}

/** Shortest ladder from a to b as an array of words, or null when none exists. */
function shortest(a, b) {
  if (a === b) return [a];
  const prev = new Map([[a, null]]);
  const queue = [a];
  while (queue.length) {
    const w = queue.shift();
    for (const n of neighbors(w)) {
      if (prev.has(n)) continue;
      prev.set(n, w);
      if (n === b) {
        const path = [];
        let cur = b;
        while (cur) { path.unshift(cur); cur = prev.get(cur); }
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

// Prove every level before play: par is the BFS distance, and a level with no
// ladder is dropped (there is none in the shipped set; this is the guarantee).
// The proof runs inside init() below, deferred a tick after the module loads
// and retried once if anything hiccups, so a transient load-time fault can
// never leave a blank page.
function computePlayable() {
  return LEVELS
    .map((lv) => ({ ...lv, path: shortest(lv.from.toLowerCase(), lv.to.toLowerCase()) }))
    .filter((lv) => lv.path !== null)
    .map((lv) => ({ from: lv.from, to: lv.to, par: lv.path.length - 1, path: lv.path }));
}
let PLAYABLE = null;

const state = {
  screen: 'title', // title | play | win
  level: 0,
  ladder: [],
  sel: 0,
  steps: 0,
  hints: 0,
  startedAt: 0,
  elapsed: 0,
  totalScore: 0,
  lastScore: 0,
  msg: '',
  msgKind: '',
  shake: -1,
};

function levelScore() {
  const lv = PLAYABLE[state.level];
  const over = Math.max(0, state.steps - lv.par);
  return Math.max(10, 120 - 15 * over - 15 * state.hints - Math.floor(state.elapsed / 10));
}

function stars() {
  const lv = PLAYABLE[state.level];
  if (state.steps <= lv.par) return 3;
  if (state.steps <= lv.par + 2) return 2;
  return 1;
}

function startLevel(i) {
  state.level = i;
  state.ladder = [PLAYABLE[i].from.toLowerCase()];
  state.sel = 0;
  state.steps = 0;
  state.hints = 0;
  state.startedAt = Date.now();
  state.elapsed = 0;
  state.msg = '';
  state.screen = 'play';
  render();
}

function current() { return state.ladder[state.ladder.length - 1]; }

function tryLetter(ch) {
  const cur = current();
  const cand = cur.slice(0, state.sel) + ch + cur.slice(state.sel + 1);
  if (cand === cur) return;
  if (!DICT.has(cand)) {
    state.shake = state.sel;
    state.msg = `${cand.toUpperCase()} is not in the dictionary. Pick another letter.`;
    state.msgKind = 'bad';
    render();
    return;
  }
  state.ladder.push(cand);
  state.steps += 1;
  state.elapsed = (Date.now() - state.startedAt) / 1000;
  const lv = PLAYABLE[state.level];
  if (cand === lv.to.toLowerCase()) {
    state.lastScore = levelScore();
    state.totalScore += state.lastScore;
    state.screen = 'win';
    state.msg = '';
  } else {
    state.msg = `${cand.toUpperCase()} works. ${lv.to.toUpperCase()} is ${shortest(cand, lv.to.toLowerCase()).length - 1} step(s) away at best.`;
    state.msgKind = 'good';
  }
  render();
}

function undo() {
  if (state.ladder.length > 1) {
    state.ladder.pop();
    state.steps -= 1;
    state.msg = 'Stepped back.';
    state.msgKind = '';
    render();
  }
}

function hint() {
  const lv = PLAYABLE[state.level];
  const path = shortest(current(), lv.to.toLowerCase());
  if (path && path.length > 1) {
    state.hints += 1;
    const next = path[1];
    let i = 0;
    while (next[i] === current()[i]) i++;
    state.sel = i;
    state.msg = `Hint: position ${i + 1} wants a ${next[i].toUpperCase()} (${next.toUpperCase()}). A hint costs 15 points.`;
    state.msgKind = '';
    render();
  }
}

function rungHtml(word, cls, interactive) {
  const tiles = [...word].map((ch, i) =>
    `<div class="tile${interactive && state.sel === i ? ' sel' : ''}${state.shake === i && interactive ? ' shake' : ''}" data-i="${i}">${ch.toUpperCase()}</div>`).join('');
  return `<div class="rung ${cls}">${tiles}</div>`;
}

function render() {
  const lv = PLAYABLE[state.level];
  if (state.screen === 'title') {
    app.innerHTML = `
      <h1>WORD <span class="a">LADDER</span></h1>
      <p class="sub">One letter at a time. Every rung a real word.</p>
      <div class="card rules">
        <p><b>How to play.</b> You get a start word and a target word, like
        <b>COLD</b> and <b>WARM</b>. Change exactly one letter to make a new word,
        then do it again, until the ladder reaches the target.</p>
        <p><b>Controls.</b> Click a letter tile (or use the arrow keys) to pick the
        letter to change, then click a letter on the keyboard below, or type on a
        real keyboard. A word that is not in the dictionary does not count.
        Backspace or Undo steps back. A hint shows the next letter of a shortest
        ladder and costs 15 points.</p>
        <p><b>Scoring.</b> Each level has a par, the fewest steps possible. Finish
        at par for the full 120 points; every extra step costs 15, and slow play
        costs a point every 10 seconds. There are ${PLAYABLE.length} levels,
        short ones first.</p>
      </div>
      <div class="btns"><button class="act primary" id="go">Start level 1: ${PLAYABLE[0].from} to ${PLAYABLE[0].to}</button></div>`;
    document.getElementById('go').addEventListener('click', () => startLevel(0));
  } else if (state.screen === 'play') {
    const rows = state.ladder.map((w, i) => {
      const last = i === state.ladder.length - 1;
      const cls = i === 0 ? 'start' : last ? 'current' : 'done';
      return rungHtml(w, cls, last);
    }).join('');
    const kb = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map((row) =>
      `<div class="krow">${[...row].map((ch) => `<button class="key" data-k="${ch.toLowerCase()}">${ch}</button>`).join('')}</div>`).join('');
    app.innerHTML = `
      <h1>WORD <span class="a">LADDER</span></h1>
      <div class="hud"><span>Level <b>${state.level + 1} of ${PLAYABLE.length}</b></span>
      <span>Steps <b>${state.steps}</b> · Par <b>${lv.par}</b></span>
      <span>Score <b>${state.totalScore}</b></span></div>
      <div class="goal"><span>Climb from</span>${rungHtml(lv.from.toLowerCase(), 'start', false)}
      <span class="arrow">➜</span>${rungHtml(lv.to.toLowerCase(), 'target', false)}</div>
      <div class="card"><div class="ladder">${rows}</div>
      <div class="msg ${state.msgKind}">${state.msg}</div>
      <div class="keys">${kb}</div>
      <div class="btns">
        <button class="act" id="undo">Undo</button>
        <button class="act" id="hint">Hint (−15)</button>
        <button class="act" id="restart">Restart level</button>
      </div></div>`;
    app.querySelectorAll('.rung.current .tile').forEach((t) =>
      t.addEventListener('click', () => { state.sel = Number(t.dataset.i); state.shake = -1; render(); }));
    app.querySelectorAll('.key').forEach((k) =>
      k.addEventListener('click', () => tryLetter(k.dataset.k)));
    document.getElementById('undo').addEventListener('click', undo);
    document.getElementById('hint').addEventListener('click', hint);
    document.getElementById('restart').addEventListener('click', () => startLevel(state.level));
    status.textContent = `Level ${state.level + 1}: ${current().toUpperCase()}, ${state.steps} steps taken, par ${lv.par}.`;
  } else {
    const last = state.level + 1 >= PLAYABLE.length;
    app.innerHTML = `
      <h1>WORD <span class="a">LADDER</span></h1>
      <p class="sub">${last ? 'That was the last level.' : 'Level complete.'}</p>
      <div class="card">
        <div class="stars">${'★'.repeat(stars())}${'☆'.repeat(3 - stars())}</div>
        <div class="ladder">${state.ladder.map((w, i) =>
          rungHtml(w, i === state.ladder.length - 1 ? 'win' : i === 0 ? 'start' : 'done', false)).join('')}</div>
        <p class="big">${lv.from} ➜ ${lv.to} in ${state.steps} step(s), par ${lv.par}: <b>+${state.lastScore} points</b></p>
        <p class="big">Total score: <b>${state.totalScore}</b></p>
        <div class="btns">${last
          ? '<button class="act primary" id="again">Play again from level 1</button>'
          : `<button class="act primary" id="next">Next level: ${PLAYABLE[state.level + 1].from} to ${PLAYABLE[state.level + 1].to}</button>`}
        </div>
      </div>`;
    const btn = document.getElementById(last ? 'again' : 'next');
    btn.addEventListener('click', () => {
      if (last) state.totalScore = 0;
      startLevel(last ? 0 : state.level + 1);
    });
    status.textContent = `Level complete in ${state.steps} steps. Total score ${state.totalScore}.`;
  }
  state.shake = -1;
}

document.addEventListener('keydown', (e) => {
  if (state.screen !== 'play') return;
  if (/^[a-zA-Z]$/.test(e.key)) tryLetter(e.key.toLowerCase());
  else if (e.key === 'Backspace') { e.preventDefault(); undo(); }
  else if (e.key === 'ArrowLeft') { state.sel = Math.max(0, state.sel - 1); render(); }
  else if (e.key === 'ArrowRight') { state.sel = Math.min(3, state.sel + 1); render(); }
});

// Screenshot staging: a fixed, deterministic scene per shot name, built from the
// game's own rules (the play scene is a real shortest ladder, part-climbed).
function stageShot(name) {
  const idx = (SEED + 1) % PLAYABLE.length; // seed 1 -> level 3, SALT to SAND
  const lv = PLAYABLE[idx];
  state.level = idx;
  state.totalScore = 0;
  if (name === 'play' || name === 'end') {
    const path = lv.path;
    const climbed = name === 'end' ? path : path.slice(0, 3);
    state.ladder = [...climbed];
    state.steps = climbed.length - 1;
    state.hints = 0;
    state.elapsed = 25;
    if (name === 'end') {
      state.lastScore = levelScore();
      state.totalScore = state.lastScore;
      state.screen = 'win';
    } else {
      state.screen = 'play';
      state.sel = 2;
      state.msg = `${current().toUpperCase()} works. ${lv.to.toUpperCase()} is 1 step away at best.`;
      state.msgKind = 'good';
    }
  } else {
    state.screen = 'title';
  }
  render();
  window.__shotReady = true;
}

function init(attempt) {
  try {
    PLAYABLE = computePlayable();
  } catch (err) {
    if (attempt < 2) {
      setTimeout(() => init(attempt + 1), 300);
      return;
    }
    app.innerHTML = '<h1>WORD <span class="a">LADDER</span></h1><div class="card"><p>The game could not start in this browser. Reloading the page usually fixes it.</p></div>';
    window.__shotReady = true;
    return;
  }
  if (SHOT) stageShot(SHOT);
  else render();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(() => init(1), 0));
else setTimeout(() => init(1), 0);
