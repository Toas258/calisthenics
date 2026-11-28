// Oberfläche: Heute, Übungen, Fortschritt, Einstellungen und das laufende Training.
import { PATHS, WARMUP, NEEDS_NAMES, availablePaths, getPath, clampLevel, targetText } from './exercises.js';
import { buildWorkout, estimateSec, FOCUS, DURATIONS } from './workout.js';
import { createStore, addSession, setLevel, deleteSession, defaultState } from './store.js';
import { streak, weekCount, totals, weeklyVolume, heatmap, dayKey, pathHistory } from './progress.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const store = createStore(localStorage);
let state = store.load();
const save = () => store.save(state);

const DURATION_NAMES = { 5: 'Mal eben', 10: 'Kurz', 20: 'Normal', 30: 'Voll' };
const CHOICE_KEY = 'calisthenics.choice';
let choice = { minutes: 10, focus: 'ganz' };
try {
  const c = JSON.parse(localStorage.getItem(CHOICE_KEY));
  if (c && DURATIONS.includes(c.minutes) && FOCUS.some((f) => f.id === c.focus)) choice = c;
} catch { /* Standard behalten */ }
const saveChoice = () => { try { localStorage.setItem(CHOICE_KEY, JSON.stringify(choice)); } catch { /* egal */ } };

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}

const fmtClock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const fmtHold = (sec) => (sec >= 60 ? `${Math.round(sec / 60)} min` : `${sec} s`);
const fmtNum = (n) => n.toLocaleString('de-DE');
const unit = (level) => (level.type === 'hold' ? ' s' : '');

function whenText(iso) {
  const d = new Date(iso);
  const today = dayKey(new Date());
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (dayKey(d) === today) return 'Heute';
  if (dayKey(d) === dayKey(y)) return 'Gestern';
  return d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}

function itemText(it) {
  const p = getPath(it.pathId);
  const l = p.levels[it.levelIdx];
  return `${l.name} ${it.sets.join(' · ')}${it.hold ? ' s' : ''}`;
}

/* ---------- Navigation ---------- */
const TITLES = { today: 'Heute', skills: 'Übungen', progress: 'Fortschritt' };
let view = 'today';
function showView(v) {
  view = v;
  $$('.view').forEach((s) => s.classList.toggle('active', s.id === `view-${v}`));
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === v));
  $('#top-title').textContent = TITLES[v];
  $('#top-sub').textContent = v === 'today' ? new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  render();
  window.scrollTo(0, 0);
}
$$('.tab').forEach((t) => t.addEventListener('click', () => showView(t.dataset.view)));

function render() {
  if (view === 'today') renderToday();
  if (view === 'skills') renderSkills();
  if (view === 'progress') renderProgress();
}

/* ---------- Heute ---------- */
const currentWorkout = () => buildWorkout({
  minutes: choice.minutes, focus: choice.focus, paths: availablePaths(state.settings), levels: state.levels, day: state.sessions.length,
});

function renderToday() {
  const now = new Date();
  const n = weekCount(state.sessions, now);
  const goal = state.settings.weeklyGoal;
  const C = 2 * Math.PI * 50;
  const ring = $('#week-ring');
  ring.style.strokeDasharray = String(C);
  ring.style.strokeDashoffset = String(C * (1 - Math.min(1, n / goal)));
  $('#week-n').textContent = n;
  $('#week-goal').textContent = `von ${goal}`;
  const today = state.sessions.some((s) => dayKey(s.date) === dayKey(now));
  $('#hero-msg').textContent = n >= goal ? 'Wochenziel geschafft!'
    : today ? 'Heute schon trainiert ✓'
      : n === 0 ? 'Leg los – schon 5 Minuten zählen.'
        : `Noch ${goal - n} bis zum Wochenziel`;
  const st = streak(state.sessions, now);
  $('#streak').textContent = st;
  $('#streak-label').textContent = st === 1 ? 'Tag am Stück' : 'Tage am Stück';

  $('#durations').innerHTML = DURATIONS.map((m) => `<button type="button" class="chip" role="radio" aria-checked="${m === choice.minutes}" data-m="${m}"><b>${m}</b><small>${DURATION_NAMES[m]}</small></button>`).join('');
  $('#focus').innerHTML = FOCUS.map((f) => `<button type="button" role="radio" aria-checked="${f.id === choice.focus}" data-f="${f.id}">${f.name}</button>`).join('');

  const w = currentWorkout();
  $('#est').textContent = `ca. ${Math.max(1, Math.round(estimateSec(w) / 60))} min`;
  const rows = w.blocks.map((b) => {
    const p = getPath(b.pathId);
    return `<li><div><div class="name">${esc(b.level.name)}</div><div class="sub">${esc(p.name)} · Stufe ${b.levelIdx + 1}</div></div><div class="tgt">${b.sets} × ${b.level.min}–${b.level.goal}${unit(b.level)}</div></li>`;
  });
  if (w.warmup) rows.unshift(`<li><div><div class="name">Aufwärmen</div><div class="sub">${w.warmupSec / 20} kurze Bewegungen</div></div><div class="tgt">${w.warmupSec / 60} min</div></li>`);
  $('#preview').innerHTML = rows.join('');

  const last = state.sessions[state.sessions.length - 1];
  $('#last-card').hidden = !last;
  if (last) {
    $('#last-when').textContent = whenText(last.date);
    $('#last-body').innerHTML = `<p class="muted small" style="margin:0">${last.minutes} min · ${last.items.map((it) => esc(itemText(it))).join('<br>')}</p>`;
  }
}

$('#durations').addEventListener('click', (e) => {
  const b = e.target.closest('[data-m]');
  if (!b) return;
  choice = { ...choice, minutes: Number(b.dataset.m) };
  saveChoice();
  renderToday();
});
$('#focus').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  choice = { ...choice, focus: b.dataset.f };
  saveChoice();
  renderToday();
});

/* ---------- Übungen ---------- */
function dots(p, cur) {
  return `<div class="dots">${p.levels.map((_, i) => `<i class="${i < cur ? 'on' : i === cur ? 'cur' : ''}"></i>`).join('')}</div>`;
}

function renderSkills() {
  const paths = availablePaths(state.settings);
  $('#paths').innerHTML = paths.map((p) => {
    const cur = clampLevel(p, state.levels[p.id]);
    const l = p.levels[cur];
    return `<button type="button" class="path" data-p="${p.id}">
      <div class="path-top"><span class="path-name">${esc(p.name)}</span><span class="pill">Stufe ${cur + 1}/${p.levels.length}</span></div>
      <div class="path-level muted small">${esc(l.name)} · Ziel ${targetText(l)}</div>${dots(p, cur)}</button>`;
  }).join('');
  const missing = PATHS.filter((p) => p.needs && !state.settings[p.needs]).map((p) => `${p.name} (${NEEDS_NAMES[p.needs]})`);
  $('#eq-note').textContent = missing.length ? `Nicht angezeigt: ${missing.join(', ')}. Schalte die Ausstattung in den Einstellungen ein, wenn du sie hast.` : '';
}

let openPathId = null;
function openPath(id) {
  const p = getPath(id);
  if (!p) return;
  openPathId = id;
  const cur = clampLevel(p, state.levels[id]);
  $('#ps-title').textContent = p.name;
  $('#ps-muscles').textContent = `Trainiert: ${p.muscles}`;
  $('#ps-levels').innerHTML = p.levels.map((l, i) => `<li class="${i === cur ? 'cur' : ''}">
    <div class="lv-head"><span class="lv-name">${i + 1}. ${esc(l.name)}</span>${i === cur ? '<span class="pill">Aktuell</span>' : `<button type="button" class="link" data-lv="${i}">Wählen</button>`}</div>
    <div class="lv-how">${esc(l.how)}</div>
    <div class="muted small">Aufstieg: jeder Satz ${l.goal}${unit(l)} (mindestens 2 Sätze)</div>
    <ul class="lv-cues">${l.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></li>`).join('');
  $('#path-sheet').hidden = false;
}
$('#paths').addEventListener('click', (e) => {
  const b = e.target.closest('[data-p]');
  if (b) openPath(b.dataset.p);
});
$('#ps-levels').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lv]');
  if (!b || !openPathId) return;
  state = setLevel(state, openPathId, Number(b.dataset.lv));
  save();
  openPath(openPathId);
  render();
});
$('#ps-close').addEventListener('click', () => { $('#path-sheet').hidden = true; });

/* ---------- Fortschritt ---------- */
function renderProgress() {
  const now = new Date();
  const t = totals(state.sessions);
  $('#t-sessions').textContent = fmtNum(t.sessions);
  $('#t-reps').textContent = fmtNum(t.reps);
  $('#t-hold').textContent = fmtHold(t.holdSec);
  $('#t-min').textContent = fmtNum(t.minutes);

  const cells = heatmap(state.sessions, now, 12);
  const first = new Date(cells[0].key + 'T12:00');
  const pad = (first.getDay() + 6) % 7;
  const todayKey = dayKey(now);
  $('#heat').innerHTML = '<i style="visibility:hidden"></i>'.repeat(pad)
    + cells.map((c) => `<i class="${c.count >= 2 ? 'l2' : c.count === 1 ? 'l1' : ''}${c.key === todayKey ? ' today' : ''}" title="${c.key}"></i>`).join('');

  const weeks = weeklyVolume(state.sessions, now, 8);
  const max = Math.max(1, ...weeks.map((w) => w.reps));
  $('#bars').innerHTML = weeks.map((w) => `<div class="bar"><span>${w.reps || ''}</span><i class="${w.reps ? '' : 'zero'}" style="height:${Math.round((w.reps / max) * 80)}%"></i><small>${w.start.getDate()}.${w.start.getMonth() + 1}.</small></div>`).join('');

  $('#levels').innerHTML = availablePaths(state.settings).map((p) => {
    const cur = clampLevel(p, state.levels[p.id]);
    const hist = pathHistory(state.sessions, p.id).filter((h) => h.levelIdx === cur);
    const best = hist.length ? Math.max(...hist.map((h) => h.best)) : null;
    return `<div class="lvl-row"><span>${esc(p.name)}: <b>${esc(p.levels[cur].name)}</b></span><span class="muted">${best !== null ? `Rekord ${best}${unit(p.levels[cur])}` : `Stufe ${cur + 1}/${p.levels.length}`}</span></div>`;
  }).join('');

  const list = [...state.sessions].reverse().slice(0, 30);
  $('#history-empty').hidden = list.length > 0;
  $('#history').innerHTML = list.map((s) => `<li><div><b>${esc(whenText(s.date))}</b> <span class="muted small">· ${s.minutes} min</span>
    <div class="h-items">${s.items.map((it) => esc(itemText(it))).join('<br>')}</div></div>
    <button type="button" class="del" data-del="${esc(s.id)}" aria-label="Training löschen">×</button></li>`).join('');
}
$('#history').addEventListener('click', (e) => {
  const b = e.target.closest('[data-del]');
  if (!b || !confirm('Dieses Training löschen? Deine Stufen bleiben, wie sie sind.')) return;
  state = deleteSession(state, b.dataset.del);
  save();
  renderProgress();
});

/* ---------- Ton, Vibration, Bildschirm an ---------- */
let actx = null;
function unlockAudio() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    actx.resume();
  } catch { actx = null; }
}
function beep(times = 1, freq = 880) {
  if (state.settings.sound && actx) {
    if (actx.state !== 'running') actx.resume().catch(() => {});
    for (let i = 0; i < times; i++) {
      const t = actx.currentTime + i * 0.22;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(actx.destination);
      o.start(t);
      o.stop(t + 0.2);
    }
  }
  if (state.settings.vibrate && navigator.vibrate) navigator.vibrate(times > 1 ? [150, 80, 150] : 150);
}

let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (run && document.visibilityState === 'visible') keepAwake();
});

/* ---------- Training ---------- */
let run = null;
const RUN_KEY = 'calisthenics.run';

function persistRun() {
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify({ startedAt: run.startedAt, planned: run.w.minutes, items: [...run.results.values()] }));
  } catch { /* egal */ }
}
function clearPersistedRun() {
  try { localStorage.removeItem(RUN_KEY); } catch { /* egal */ }
}
function trainedMinutes(startedAt, planned) {
  // Wanduhr-Zeit, aber höchstens doppelt so lang wie geplant (App offen liegen gelassen).
  return Math.max(1, Math.min(planned * 2, Math.round((Date.now() - startedAt) / 60_000)));
}
/** Ein unterbrochenes Training (App wurde beendet) beim nächsten Start nachträglich speichern. */
function recoverRun() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(RUN_KEY)); } catch { saved = null; }
  clearPersistedRun();
  if (!saved || !Array.isArray(saved.items) || !saved.items.length || !Number.isFinite(saved.startedAt)) return;
  const items = saved.items.filter((it) => it && getPath(it.pathId) && Number.isInteger(it.levelIdx) && Array.isArray(it.sets));
  if (!items.length) return;
  const res = addSession(state, { minutes: Number.isFinite(saved.planned) ? saved.planned : 10, items }, new Date(saved.startedAt));
  state = res.state;
  save();
  toast('Dein unterbrochenes Training wurde gespeichert.');
}

function buildSteps(w) {
  const steps = [];
  run.warm = WARMUP.slice(0, Math.round(w.warmupSec / 20));
  run.warm.forEach((x, i) => steps.push({ kind: 'warm', i }));
  w.blocks.forEach((b, bi) => {
    for (let s = 1; s <= b.sets; s++) {
      steps.push({ kind: 'set', bi, s });
      const last = bi === w.blocks.length - 1 && s === b.sets;
      if (!last) steps.push({ kind: 'rest', bi, s });
    }
  });
  return steps;
}

function lastBest(pathId, levelIdx) {
  const h = pathHistory(state.sessions, pathId).filter((x) => x.levelIdx === levelIdx);
  return h.length ? h[h.length - 1].best : null;
}

function startRun() {
  unlockAudio();
  const w = currentWorkout();
  if (!w.blocks.length) { toast('Keine passenden Übungen gefunden.'); return; }
  // Die Vorschau-Objekte nicht verändern: jede Übung bekommt eine eigene Kopie.
  w.blocks = w.blocks.map((b) => ({ ...b }));
  run = { w, steps: [], i: -1, startedAt: Date.now(), results: new Map(), phaseEnd: 0, count: 0, holdStart: 0 };
  $('#run').hidden = false;
  document.body.style.overflow = 'hidden';
  keepAwake();
  run.steps = buildSteps(w);
  run.tick = setInterval(tick, 250);
  next();
}
$('#start').addEventListener('click', startRun);

function showPhase(id) {
  ['warm', 'set', 'rest', 'done'].forEach((p) => { $(`#phase-${p}`).hidden = p !== id; });
}

function blockLevel(b) {
  return getPath(b.pathId).levels[b.levelIdx];
}

function next() {
  run.i++;
  stopHold(false);
  $('#run-bar').style.width = `${Math.round((run.i / run.steps.length) * 100)}%`;
  if (run.i >= run.steps.length) { finish(); return; }
  const st = run.steps[run.i];
  const n = run.w.blocks.length;
  if (st.kind === 'warm') {
    const x = run.warm[st.i];
    showPhase('warm');
    $('#run-pos').textContent = `Aufwärmen ${st.i + 1}/${run.warm.length}`;
    $('#warm-name').textContent = x.name;
    $('#warm-next').textContent = st.i + 1 < run.warm.length ? `Danach: ${run.warm[st.i + 1].name}` : 'Danach geht es los.';
    run.phaseEnd = Date.now() + x.sec * 1000;
  } else if (st.kind === 'set') {
    const b = run.w.blocks[st.bi];
    showPhase('set');
    $('#run-pos').textContent = `Übung ${st.bi + 1}/${n}`;
    renderSet();
    run.phaseEnd = 0;
  } else {
    const b = run.w.blocks[st.bi];
    showPhase('rest');
    const nx = run.steps[run.i + 1];
    const nb = run.w.blocks[nx.bi];
    $('#rest-next').textContent = `Als Nächstes: ${blockLevel(nb).name} · Satz ${nx.s}/${nb.sets}`;
    run.phaseEnd = Date.now() + b.rest * 1000;
  }
  tick();
}

function resultKey(b) { return `${b.pathId}:${b.levelIdx}`; }

function renderSet() {
  const st = run.steps[run.i];
  const b = run.w.blocks[st.bi];
  const p = getPath(b.pathId);
  const l = blockLevel(b);
  $('#set-label').textContent = `${p.name} · Stufe ${b.levelIdx + 1} · Satz ${st.s}/${b.sets}`;
  $('#set-name').textContent = l.name;
  $('#set-how').textContent = l.how;
  $('#set-cues').innerHTML = l.cues.map((c) => `<li>${esc(c)}</li>`).join('');
  $('#set-target').innerHTML = `Ziel: <b>${l.min}–${l.goal}${unit(l)}</b> · Aufstieg: jeder Satz ${l.goal}${unit(l)}`;
  const done = run.results.get(resultKey(b))?.sets || [];
  const prev = done.length ? done[done.length - 1] : lastBest(b.pathId, b.levelIdx);
  // Höchstens knapp unter dem Ziel vorbelegen: Für den Aufstieg tippst du selbst auf +.
  run.count = prev !== null && prev !== undefined ? Math.max(l.min, Math.min(prev, l.goal - 1)) : l.min;
  if (l.type === 'hold' && !done.length) run.count = 0;
  $('#hold-box').hidden = l.type !== 'hold';
  $('#hold-time').textContent = '0 s';
  $('#hold-btn').textContent = 'Start';
  $('#count-unit').textContent = l.type === 'hold' ? 'Sekunden gehalten' : 'Wiederholungen geschafft';
  $('#easier').disabled = b.levelIdx === 0;
  $('#harder').disabled = b.levelIdx === p.levels.length - 1;
  showCount();
}

function showCount() { $('#count').textContent = run.count; }
$('#minus').addEventListener('click', () => { run.count = Math.max(0, run.count - 1); showCount(); });
$('#plus').addEventListener('click', () => { run.count += 1; showCount(); });

function stopHold(record) {
  if (!run || !run.holdStart) return;
  const sec = Math.floor((Date.now() - run.holdStart) / 1000);
  run.holdStart = 0;
  $('#hold-btn').textContent = 'Start';
  if (record) { run.count = sec; showCount(); }
}
$('#hold-btn').addEventListener('click', () => {
  unlockAudio();
  if (run.holdStart) { stopHold(true); return; }
  run.holdStart = Date.now();
  run.holdGoalBeeped = false;
  $('#hold-btn').textContent = 'Stopp';
});

$('#set-done').addEventListener('click', () => {
  unlockAudio();
  if (run.holdStart) stopHold(true);
  const b = run.w.blocks[run.steps[run.i].bi];
  if (run.count > 0) {
    const key = resultKey(b);
    const r = run.results.get(key) || { pathId: b.pathId, levelIdx: b.levelIdx, sets: [] };
    r.sets.push(run.count);
    run.results.set(key, r);
    persistRun();
  }
  next();
});

function changeLevel(delta) {
  const b = run.w.blocks[run.steps[run.i].bi];
  const p = getPath(b.pathId);
  const to = clampLevel(p, b.levelIdx + delta);
  if (to === b.levelIdx) return;
  stopHold(false);
  b.levelIdx = to;
  renderSet();
  toast(`${delta < 0 ? 'Leichter' : 'Schwerer'}: ${p.levels[to].name}`);
}
$('#easier').addEventListener('click', () => changeLevel(-1));
$('#harder').addEventListener('click', () => changeLevel(1));
$('#skip-ex').addEventListener('click', () => {
  const bi = run.steps[run.i].bi;
  let j = run.i + 1;
  while (j < run.steps.length && !(run.steps[j].kind === 'set' && run.steps[j].bi !== bi)) j++;
  run.i = j - 1;
  next();
});

$('#warm-skip').addEventListener('click', () => {
  let j = run.i;
  while (j < run.steps.length && run.steps[j].kind === 'warm') j++;
  run.i = j - 1;
  next();
});
$('#rest-more').addEventListener('click', () => { run.phaseEnd += 15_000; tick(); });
$('#rest-skip').addEventListener('click', () => { unlockAudio(); next(); });

function tick() {
  if (!run) return;
  $('#run-clock').textContent = fmtClock((Date.now() - run.startedAt) / 1000);
  const st = run.steps[run.i];
  if (!st) return;
  if (st.kind === 'set' && run.holdStart) {
    const sec = Math.floor((Date.now() - run.holdStart) / 1000);
    $('#hold-time').textContent = `${sec} s`;
    const l = blockLevel(run.w.blocks[st.bi]);
    if (sec >= l.goal && !run.holdGoalBeeped) { run.holdGoalBeeped = true; beep(2); }
  }
  if (!run.phaseEnd) return;
  const left = Math.max(0, Math.ceil((run.phaseEnd - Date.now()) / 1000));
  if (st.kind === 'warm') $('#warm-left').textContent = `${left} s`;
  if (st.kind === 'rest') $('#rest-left').textContent = fmtClock(left);
  if (left <= 0) {
    run.phaseEnd = 0;
    beep(st.kind === 'rest' ? 2 : 1, st.kind === 'rest' ? 988 : 660);
    next();
  }
}

function finish() {
  clearInterval(run.tick);
  run.tick = null;
  stopHold(false);
  const items = [...run.results.values()];
  const minutes = trainedMinutes(run.startedAt, run.w.minutes);
  clearPersistedRun();
  showPhase('done');
  $('#run-clock').textContent = fmtClock((Date.now() - run.startedAt) / 1000);
  $('#run-pos').textContent = 'Fertig';
  $('#run-bar').style.width = '100%';
  if (!items.length) {
    $('#done-title').textContent = 'Training beendet';
    $('#done-sum').textContent = 'Kein Satz eingetragen – es wurde nichts gespeichert.';
    $('#done-changes').innerHTML = '';
    return;
  }
  $('#done-title').textContent = 'Stark gemacht!';
  const res = addSession(state, { minutes, items }, new Date());
  state = res.state;
  save();
  const reps = items.filter((it) => blockLevelOf(it).type !== 'hold').reduce((a, it) => a + it.sets.reduce((x, y) => x + y, 0), 0);
  const hold = items.filter((it) => blockLevelOf(it).type === 'hold').reduce((a, it) => a + it.sets.reduce((x, y) => x + y, 0), 0);
  const parts = [`${minutes} min`];
  if (reps) parts.push(`${reps} Wiederholungen`);
  if (hold) parts.push(`${hold} s gehalten`);
  $('#done-sum').textContent = parts.join(' · ');
  $('#done-changes').innerHTML = res.changes.map((c) => {
    const p = getPath(c.pathId);
    return c.dir === 'up'
      ? `<li class="up"><b>Neue Stufe!</b> ${esc(p.name)}: ${esc(p.levels[c.from].name)} → ${esc(p.levels[c.to].name)}</li>`
      : `<li class="down"><b>Tipp:</b> ${esc(p.levels[c.from].name)} war heute sehr schwer. Unter „Übungen“ kannst du ${esc(p.levels[c.to].name)} wählen.</li>`;
  }).join('');
}
const blockLevelOf = (it) => getPath(it.pathId).levels[it.levelIdx];

function closeRun() {
  clearPersistedRun();
  if (run?.tick) clearInterval(run.tick);
  run = null;
  $('#run').hidden = true;
  document.body.style.overflow = '';
  wakeLock?.release?.().catch(() => {});
  wakeLock = null;
  render();
}
$('#done-close').addEventListener('click', closeRun);
$('#run-close').addEventListener('click', () => {
  if (!run) return;
  if (!run.tick) { closeRun(); return; }
  const any = run.results.size > 0;
  if (!confirm(any ? 'Training beenden? Deine abgeschlossenen Sätze werden gespeichert, der aktuelle Satz nicht.' : 'Training abbrechen?')) return;
  if (any) finish();
  else closeRun();
});

/* ---------- Einstellungen ---------- */
function renderSettings() {
  const s = state.settings;
  $('#eq-bar').checked = s.bar;
  $('#eq-dips').checked = s.dips;
  $('#opt-sound').checked = s.sound;
  $('#opt-vibrate').checked = s.vibrate;
  $('#goal-n').textContent = s.weeklyGoal;
}
function setSetting(key, value) {
  state = { ...state, settings: { ...state.settings, [key]: value } };
  save();
  renderSettings();
  render();
}
$('#settings-btn').addEventListener('click', () => { renderSettings(); $('#import-error').textContent = ''; $('#settings').hidden = false; });
$('#settings-close').addEventListener('click', () => { $('#settings').hidden = true; });
$('#eq-bar').addEventListener('change', (e) => setSetting('bar', e.target.checked));
$('#eq-dips').addEventListener('change', (e) => setSetting('dips', e.target.checked));
$('#opt-sound').addEventListener('change', (e) => { unlockAudio(); setSetting('sound', e.target.checked); });
$('#opt-vibrate').addEventListener('change', (e) => setSetting('vibrate', e.target.checked));
$('#goal-minus').addEventListener('click', () => setSetting('weeklyGoal', Math.max(1, state.settings.weeklyGoal - 1)));
$('#goal-plus').addEventListener('click', () => setSetting('weeklyGoal', Math.min(7, state.settings.weeklyGoal + 1)));

$('#export').addEventListener('click', () => {
  const blob = new Blob([store.exportJson(state)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `calisthenics-${dayKey(new Date())}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#import-file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    state = store.importJson(await f.text());
    $('#import-error').textContent = '';
    renderSettings();
    render();
    toast('Sicherung geladen.');
  } catch (err) {
    $('#import-error').textContent = err.message;
  }
});
$('#reset').addEventListener('click', () => {
  if (!confirm('Wirklich alle Trainings, Stufen und Einstellungen löschen? Das lässt sich nicht rückgängig machen.')) return;
  state = defaultState();
  save();
  renderSettings();
  render();
  toast('Alle Daten gelöscht.');
});

// Sheets schließen: Tippen auf den dunklen Rand oder Escape.
$$('.overlay').forEach((o) => o.addEventListener('click', (e) => { if (e.target === o) o.hidden = true; }));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $$('.overlay').forEach((o) => { o.hidden = true; });
});

/* ---------- Start ---------- */
recoverRun();
showView('today');
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
