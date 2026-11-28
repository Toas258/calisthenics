// Oberfläche: Heute, Übungen, Fortschritt, Einstellungen und das laufende Training.
import { PATHS, WARMUP, STRETCH, NEEDS_NAMES, availablePaths, getPath, clampLevel, targetText, canCount } from './exercises.js';
import { buildWorkout, FOCUS, DURATIONS } from './workout.js';
import {
  createStore, addSession, setLevel, deleteSession, defaultState, rateSession, addMaxTest,
  startChallenge, stopChallenge, markChallengeDay, syncAchievements, addGoal, removeGoal, syncGoals, syncMonth,
  syncQuests, startProgram, stopProgram, markProgramDay,
} from './store.js';
import { dailyQuests, weeklyQuest, questProgress, QUEST_XP } from './quests.js';
import { availablePrograms, programStatus, programWorkout } from './programs.js';
import { quoteOfDay, tipOfDay, posterSvg, QUOTES } from './poster.js';
import { GOAL_TEMPLATES, goalProgress, goalText, daysLeft, monthChallenge, xpTotal, levelInfo } from './goals.js';
import { streak, weekCount, totals, weeklyVolume, heatmap, dayKey, pathHistory } from './progress.js';
import { levelProgress, findRecords, ACHIEVEMENTS, weekStreak, CHALLENGES, challengeStatus, planAdjust, availableChallenges, challengeDoneToday } from './motivation.js';
import { figureSvg } from './figures.js';
import { createRepCounter } from './repcounter.js';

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

/** Eigener Bestätigungs-Dialog (statt Browser-Popup): Knöpfe unten, groß, im Stil der App. */
let askDone = null;
function ask(text, { ok = 'OK', danger = false } = {}) {
  askDone?.(false);
  $('#ask-text').textContent = text;
  $('#ask-ok').textContent = ok;
  $('#ask-ok').classList.toggle('danger', danger);
  $('#ask').hidden = false;
  return new Promise((resolve) => {
    askDone = (v) => { askDone = null; $('#ask').hidden = true; resolve(v); };
  });
}
$('#ask-ok').addEventListener('click', () => askDone?.(true));
$('#ask-cancel').addEventListener('click', () => askDone?.(false));
// Wird der Dialog anders geschlossen (Zurück, Rand, Escape), gilt das als Abbrechen.
new MutationObserver(() => { if ($('#ask').hidden) askDone?.(false); }).observe($('#ask'), { attributes: true, attributeFilter: ['hidden'] });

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
const fig = (pathId, idx, opts = {}) => figureSvg(pathId, idx, { ...opts, label: esc(opts.label || getPath(pathId).levels[idx].name) });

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
  minutes: choice.minutes, focus: choice.focus, paths: availablePaths(state.settings), levels: state.levels,
  day: state.sessions.length, adjust: planAdjust(state.sessions),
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
  const ws = weekStreak(state.sessions, goal, now);
  $('#week-streak').innerHTML = ws.weeks || ws.shields
    ? `<span aria-hidden="true">📅</span> <b>${ws.weeks}</b> ${ws.weeks === 1 ? 'Woche' : 'Wochen'} Ziel in Folge${ws.shields ? ` · <span title="Schutz: überbrückt eine verpasste Woche">${'🛡️'.repeat(ws.shields)}</span>` : ''}`
    : '';

  renderMotivation(now);
  renderRank();
  renderPlan(now);
  renderQuests(now);
  renderGoals(now);
  renderMonth(now);
  renderChallenge(now);

  $('#durations').innerHTML = DURATIONS.map((m) => `<button type="button" class="chip" role="radio" aria-checked="${m === choice.minutes}" data-m="${m}"><b>${m}</b><small>${DURATION_NAMES[m]}</small></button>`).join('');
  $('#focus').innerHTML = FOCUS.map((f) => `<button type="button" role="radio" aria-checked="${f.id === choice.focus}" data-f="${f.id}">${f.name}</button>`).join('');

  const w = currentWorkout();
  $('#preview').innerHTML = previewRows(w);
  const adj = planAdjust(state.sessions);
  $('#adjust-note').textContent = adj.setDelta < 0 || adj.restDelta > 0 ? 'Etwas leichter, weil das letzte Training zu schwer war.'
    : adj.setDelta > 0 || adj.restDelta < 0 ? 'Etwas fordernder, weil es zuletzt zu leicht war.' : '';

  const last = state.sessions[state.sessions.length - 1];
  $('#last-card').hidden = !last;
  if (last) {
    $('#last-when').textContent = whenText(last.date);
    $('#last-body').innerHTML = `<p class="muted small" style="margin:0">${last.minutes} min · ${last.items.map((it) => esc(itemText(it))).join('<br>')}</p>`;
  }
}

/** Vorschau-Liste eines Trainings (Aufwärmen, Übungen, Dehnen). */
function previewRows(w) {
  const circuit = w.style === 'circuit';
  const rounds = circuit ? Math.max(...w.blocks.map((b) => b.sets)) : 0;
  const rows = w.blocks.map((b) => {
    const p = getPath(b.pathId);
    return `<li><span class="thumb">${fig(b.pathId, b.levelIdx, { at: 'b' })}</span><div class="grow"><div class="name">${esc(b.level.name)}</div><div class="sub">${esc(p.name)} · Stufe ${b.levelIdx + 1}</div></div><div class="tgt">${circuit ? '' : `${b.sets} × `}${b.level.min}–${b.level.goal}${unit(b.level)}</div></li>`;
  });
  if (circuit) rows.unshift(`<li><span class="thumb icon" aria-hidden="true">🔄</span><div class="grow"><div class="name">Zirkel: ${rounds} Runden</div><div class="sub">Alle Übungen nacheinander, kurze Wechsel, Pause nach jeder Runde</div></div></li>`);
  if (w.warmup) rows.unshift(`<li><span class="thumb icon" aria-hidden="true">🔥</span><div class="grow"><div class="name">Aufwärmen</div><div class="sub">${w.warmupSec / 20} kurze Bewegungen</div></div><div class="tgt">${w.warmupSec / 60} min</div></li>`);
  if (hasCooldown(w.minutes)) rows.push(`<li><span class="thumb icon" aria-hidden="true">🧘</span><div class="grow"><div class="name">Dehnen</div><div class="sub">${STRETCH.length} ruhige Übungen</div></div><div class="tgt">2 min</div></li>`);
  return rows.join('');
}

/* ---------- Motivation des Tages ---------- */
let quoteShift = 0;
function renderMotivation(now) {
  const last = state.sessions[state.sessions.length - 1];
  const away = last ? Math.floor((now - new Date(last.date)) / 86_400_000) : null;
  const today = last && dayKey(last.date) === dayKey(now);
  // Passende Überschrift je nach Lage: Neustart, Comeback, heute schon trainiert.
  const label = away === null ? 'Dein Start' : today ? 'Heute geschafft' : away >= 4 ? 'Willkommen zurück' : 'Spruch des Tages';
  const quote = away === null && !quoteShift ? 'Jeder Profi war mal Anfänger.'
    : away >= 4 && !quoteShift ? 'Rückschläge sind Anlauf.' : quoteOfDay(now, quoteShift);
  const seed = Math.floor(now.getTime() / 86_400_000) + quoteShift;
  $('#motivation-card').innerHTML = posterSvg({ seed, quote, label })
    + `<span class="tip"><span aria-hidden="true">💡</span> ${esc(tipOfDay(now, quoteShift))}</span>`;
}
$('#motivation-card').addEventListener('click', () => {
  quoteShift = (quoteShift + 1) % QUOTES.length;
  renderMotivation(new Date());
});

/* ---------- Trainingsplan ---------- */
/** Plan-Steigerung und „Wie war's?“ zusammen: War es zu schwer, gibt es keinen Extra-Satz. */
function mergeAdjust(plan, rating) {
  if (!plan) return rating;
  if (!rating) return plan;
  return { setDelta: Math.max(-1, Math.min(1, (plan.setDelta || 0) + (rating.setDelta || 0))), restDelta: (plan.restDelta || 0) + (rating.restDelta || 0) };
}

function planWorkout(now) {
  const ps = programStatus(state.program, now);
  if (!ps) return null;
  const pw = programWorkout(ps.program, ps);
  const w = buildWorkout({
    minutes: pw.minutes, focus: pw.focus, paths: availablePaths(state.settings), levels: state.levels,
    day: state.sessions.length, adjust: mergeAdjust(pw.adjust, planAdjust(state.sessions)), only: pw.only, style: pw.style,
  });
  return { ps, pw, w };
}

function renderPlan(now) {
  const card = $('#plan-card');
  const pl = planWorkout(now);
  if (!pl) {
    const doneN = (state.programsDone || []).length;
    card.innerHTML = `<div class="card-head"><h2>Trainingspläne</h2>${doneN ? `<span class="pill">${doneN} geschafft</span>` : ''}</div>
      <p class="muted small">Ein fester Plan über mehrere Wochen: Die App sagt dir jeden Tag, was dran ist, und steigert langsam.</p>
      <details class="plans"><summary>Pläne ansehen</summary><div class="ch-list">${availablePrograms(state.settings).map((p) => `<button type="button" class="ch-opt" data-prog="${p.id}"><span><b><span aria-hidden="true">${p.icon}</span> ${esc(p.name)}</b><small class="ch-desc">${esc(p.text)}</small></span><small>${p.weeks} Wo. · ${p.perWeek}×</small></button>`).join('')}</div></details>`;
    return;
  }
  const { ps, pw, w } = pl;
  const p = ps.program;
  const note = pw.deload ? 'Letzte Woche: etwas leichter, damit dein Körper aufholt.' : '';
  card.innerHTML = `<div class="card-head"><h2><span aria-hidden="true">${p.icon}</span> ${esc(p.name)}</h2><span class="pill">Woche ${ps.week}/${p.weeks}</span></div>
    <div class="pbar"><i style="width:${Math.round(ps.pct * 100)}%"></i></div>
    <p class="muted small">${ps.done} von ${ps.total} Trainings · ${ps.doneToday ? `Heute erledigt ✓ Nächstes Mal: <b>${esc(pw.name)}</b>` : `Heute dran: <b>${esc(pw.name)}</b> · ${pw.minutes} min${pw.style === 'circuit' ? ' · Zirkel' : ''}`}</p>
    ${ps.doneToday ? '' : `<ol class="preview">${previewRows(w)}</ol>${note ? `<p class="muted small">${note}</p>` : ''}`}
    <div class="row">${ps.doneToday ? '' : '<button type="button" class="btn primary" id="plan-go">Plan-Training starten</button>'}<button type="button" class="link danger" id="plan-stop">Plan beenden</button></div>`;
}

$('#plan-card').addEventListener('click', (e) => {
  const opt = e.target.closest('[data-prog]');
  if (opt) {
    const p = availablePrograms(state.settings).find((x) => x.id === opt.dataset.prog);
    ask(`Plan „${p.name}“ starten? ${p.weeks} Wochen, ${p.perWeek} Trainings pro Woche.`, { ok: 'Starten' }).then((yes) => {
      if (!yes) return;
      state = startProgram(state, p.id, new Date());
      save();
      renderToday();
    });
    return;
  }
  if (e.target.closest('#plan-go')) { startRun('normal', null, { program: true }); return; }
  if (e.target.closest('#plan-stop')) {
    ask('Plan wirklich beenden? Dein Fortschritt im Plan geht verloren (deine Trainings bleiben gespeichert).', { ok: 'Beenden', danger: true }).then((yes) => {
      if (!yes) return;
      state = stopProgram(state);
      save();
      renderToday();
    });
  }
});

/* ---------- Tagesaufgaben ---------- */
function questRow(q, now) {
  const pr = questProgress(state, q, now);
  const v = Math.min(pr.value, pr.target);
  return `<li class="quest${pr.done ? ' done' : ''}"><span class="q-icon" aria-hidden="true">${pr.done ? '✅' : q.icon}</span><div class="grow"><div class="q-top"><span>${esc(q.text)}</span><small>${pr.done ? 'geschafft' : `${v}/${pr.target}`}</small></div><div class="pbar small-bar"><i style="width:${Math.round((v / pr.target) * 100)}%"></i></div></div></li>`;
}

function renderQuests(now) {
  const daily = dailyQuests(now, state.settings);
  const weekly = weeklyQuest(now, state.settings);
  const n = daily.filter((q) => questProgress(state, q, now).done).length;
  $('#quests-card').innerHTML = `<div class="card-head"><h2>Tagesaufgaben</h2><span class="pill">${n}/3</span></div>
    <ul class="quest-list">${daily.map((q) => questRow(q, now)).join('')}</ul>
    <p class="muted small">+${QUEST_XP.daily} Punkte je Aufgabe, +${QUEST_XP.all} für alle drei. Morgen gibt es neue.</p>
    ${weekly ? `<div class="q-week"><div class="label">Wochenaufgabe · +${QUEST_XP.weekly} Punkte</div><ul class="quest-list">${questRow(weekly, now)}</ul></div>` : ''}`;
}

/** Geschaffte Aufgaben gutschreiben. Gibt Zeilen für den Abschluss-Bildschirm zurück. */
function creditQuests(now) {
  const r = syncQuests(state, now);
  state = r.state;
  return r.fresh.map((q) => (q.id === 'all'
    ? `<li class="ach-new"><span aria-hidden="true">🌟</span> <b>Alle Tagesaufgaben geschafft!</b> +${QUEST_XP.all} Punkte</li>`
    : `<li class="ach-new"><span aria-hidden="true">${q.icon}</span> <b>${q.weekly ? 'Wochenaufgabe' : 'Aufgabe'} geschafft:</b> ${esc(q.text)}</li>`));
}

function renderRank() {
  const li = levelInfo(xpTotal(state));
  $('#rank-card').innerHTML = `<span class="rank-badge">${li.level}</span><div class="grow"><div class="rank-top"><b>Level ${li.level} · ${esc(li.rank)}</b><span class="muted small">${li.into}/${li.need} Punkte</span></div><div class="pbar small-bar"><i style="width:${Math.round(li.pct * 100)}%"></i></div></div>`;
}
$('#rank-card').addEventListener('click', () => toast('Punkte gibt es für jede Wiederholung, Haltezeit, Trainings, Tagesaufgaben, Pläne, Challenges, Ziele und Erfolge.'));

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function renderMonth(now) {
  const m = monthChallenge(state.sessions, now, state.settings.weeklyGoal);
  const name = MONTHS[now.getMonth()];
  $('#month-card').innerHTML = `<div class="card-head"><h2>${name}-Challenge</h2><span class="pill">${m.finished ? 'Geschafft 🏅' : `noch ${m.daysLeft} ${m.daysLeft === 1 ? 'Tag' : 'Tage'}`}</span></div>
    <p class="muted small">${m.target} Trainings in diesem Monat – etwas mehr als zuletzt. Du hast <b>${m.done}</b>.</p>
    <div class="pbar"><i style="width:${Math.round(m.pct * 100)}%"></i></div>`;
}

function goalLine(g, now) {
  const p = goalProgress(state, g);
  const dl = daysLeft(g, now);
  const unitTxt = g.kind === 'level' ? `Stufe ${p.value}/${p.target}` : `${fmtNum(p.value)}/${fmtNum(p.target)}`;
  const due = g.doneAt ? `geschafft am ${new Date(g.doneAt).toLocaleDateString('de-DE')}`
    : dl === null ? '' : dl < 0 ? 'Frist vorbei – weiter geht\'s trotzdem' : dl === 0 ? 'Frist: heute' : `noch ${dl} ${dl === 1 ? 'Tag' : 'Tage'}`;
  return `<li class="goal${g.doneAt ? ' done' : ''}"><div class="goal-top"><b>${g.doneAt ? '✓ ' : ''}${esc(goalText(g))}</b><button type="button" class="del" data-goal-del="${esc(g.id)}" aria-label="Ziel löschen">×</button></div>
    <div class="pbar small-bar"><i style="width:${Math.round((g.doneAt ? 1 : p.pct) * 100)}%"></i></div>
    <div class="muted small">${unitTxt}${due ? ' · ' + due : ''}</div></li>`;
}

function renderGoals(now) {
  const goals = state.goals || [];
  const open = goals.filter((g) => !g.doneAt);
  const done = goals.filter((g) => g.doneAt).slice(-3).reverse();
  $('#goals-card').innerHTML = `<div class="card-head"><h2>Deine Ziele</h2><button type="button" class="link" id="goal-add">+ Ziel</button></div>
    ${open.length ? `<ul class="goal-list">${open.map((g) => goalLine(g, now)).join('')}</ul>` : '<p class="muted small">Setz dir ein Ziel, zum Beispiel den ersten Klimmzug oder 50 Liegestütze am Stück. Die App zeigt dir, wie nah du dran bist.</p>'}
    ${done.length ? `<details class="goal-done"><summary class="muted small">${goals.filter((g) => g.doneAt).length} erreicht</summary><ul class="goal-list">${done.map((g) => goalLine(g, now)).join('')}</ul></details>` : ''}`;
}

$('#goals-card').addEventListener('click', (e) => {
  if (e.target.closest('#goal-add')) { openGoalSheet(); return; }
  const del = e.target.closest('[data-goal-del]');
  if (del) {
    ask('Dieses Ziel löschen?', { ok: 'Löschen', danger: true }).then((yes) => {
      if (!yes) return;
      state = removeGoal(state, del.dataset.goalDel);
      save();
      renderToday();
    });
  }
});

/* ---------- Ziel anlegen ---------- */
const eqOk = (needs) => !needs || state.settings[needs];
function openGoalSheet() {
  const now = new Date();
  const have = new Set((state.goals || []).filter((g) => !g.doneAt).map((g) => goalText(g)));
  $('#gs-templates').innerHTML = GOAL_TEMPLATES.filter((t) => eqOk(t.needs) && !have.has(goalText(t))).map((t) => {
    const p = goalProgress(state, { ...t, createdAt: now.toISOString() });
    return `<button type="button" class="tpl" data-tpl="${t.id}"><span class="tpl-icon" aria-hidden="true">${t.icon}</span><span class="grow">${esc(goalText(t))}</span>${p.done ? '<small class="muted">schon geschafft</small>' : ''}</button>`;
  }).join('');
  $('#gf-path').innerHTML = availablePaths(state.settings).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  $('#gf-path').value = 'push';
  delete $('#gf-level').dataset.path;
  $('#gf-deadline').min = dayKey(now);
  $('#gf-deadline').value = '';
  $('#gf-error').textContent = '';
  syncGoalForm();
  $('#goal-sheet').hidden = false;
}
function syncGoalForm() {
  const p = getPath($('#gf-path').value);
  const kind = $('#gf-kind').value;
  const keep = $('#gf-level').dataset.path === p.id && $('#gf-level').value !== '' ? Number($('#gf-level').value) : null;
  $('#gf-level').dataset.path = p.id;
  $('#gf-level').innerHTML = p.levels.map((l, i) => `<option value="${i}">${i + 1}. ${esc(l.name)}</option>`).join('');
  $('#gf-level').value = String(keep !== null && keep < p.levels.length ? keep : clampLevel(p, state.levels[p.id]));
  $('#gf-level-wrap').hidden = kind === 'total';
  $('#gf-target-wrap').hidden = kind === 'level';
  const l = p.levels[Number($('#gf-level').value)];
  $('#gf-target-label').textContent = kind === 'total' ? 'Wiederholungen bzw. Sekunden insgesamt' : l.type === 'hold' ? 'Sekunden' : 'Wiederholungen';
  const g = readGoalForm();
  $('#gf-preview').textContent = g ? `Ziel: ${goalText(g)}` : '';
}
function readGoalForm() {
  const kind = $('#gf-kind').value;
  const g = { kind, pathId: $('#gf-path').value, level: Number($('#gf-level').value), target: Math.round(Number($('#gf-target').value)) };
  if (kind === 'level') delete g.target;
  if (kind === 'total') delete g.level;
  if (kind !== 'level' && !(g.target > 0 && g.target <= 100000)) return null;
  return g;
}
function addGoalAndClose(g) {
  const before = (state.goals || []).length;
  state = addGoal(state, { ...g, deadline: $('#gf-deadline').value || null }, new Date());
  if (state.goals.length === before) {
    const open = state.goals.filter((x) => !x.doneAt).length;
    $('#gf-error').textContent = open >= 12 ? 'Du hast schon 12 offene Ziele. Lösch erst eins.' : 'Dieses Ziel passt nicht – bitte Angaben prüfen.';
    return;
  }
  const r = syncGoals(state, new Date());
  state = r.state;
  save();
  $('#goal-sheet').hidden = true;
  renderToday();
  toast(r.fresh.length ? 'Ziel angelegt – und schon geschafft! 🎉' : 'Ziel angelegt. Los geht\'s!');
}
['#gf-path', '#gf-kind', '#gf-level'].forEach((id) => $(id).addEventListener('change', syncGoalForm));
$('#gf-target').addEventListener('input', syncGoalForm);
$('#gf-add').addEventListener('click', () => {
  const g = readGoalForm();
  if (!g) { $('#gf-error').textContent = 'Bitte eine Zahl zwischen 1 und 100.000 eingeben.'; return; }
  addGoalAndClose(g);
});
$('#gs-templates').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tpl]');
  if (!b) return;
  const t = GOAL_TEMPLATES.find((x) => x.id === b.dataset.tpl);
  addGoalAndClose({ kind: t.kind, pathId: t.pathId, level: t.level, target: t.target });
});
$('#gs-close').addEventListener('click', () => { $('#goal-sheet').hidden = true; });

const hasCooldown = (minutes) => state.settings.cooldown && minutes >= 10;

function challengeLevel(c) {
  const p = getPath(c.pathId);
  return Number.isInteger(c.level) ? c.level : clampLevel(p, state.levels[c.pathId]);
}

function renderChallenge(now) {
  const a = state.challenge.active;
  const card = $('#challenge-card');
  if (!a) {
    const doneN = state.challenge.completed.length;
    card.innerHTML = `<div class="card-head"><h2>Challenges</h2>${doneN ? `<span class="pill">${doneN} geschafft</span>` : ''}</div>
      <p class="muted small">Jeden Tag ein bisschen mehr. Verpasste Tage sind kein Problem – es geht einfach mit dem nächsten Tag weiter.</p>
      <div class="ch-list">${availableChallenges(state.settings).map((c) => `<button type="button" class="ch-opt" data-ch="${c.id}"><span><b>${esc(c.name)}</b>${c.desc ? `<small class="ch-desc">${esc(c.desc)}</small>` : ''}</span><small>${c.kind === 'workout' ? `${c.days} Tage` : `${c.base} → ${c.base + c.step * (c.days - 1)} ${esc(c.unit)}`}</small></button>`).join('')}</div>`;
    return;
  }
  const s = challengeStatus(a, now);
  const c = s.challenge;
  const have = c.kind === 'workout' ? 0 : challengeDoneToday(state.sessions, c, now);
  const left = Math.max(0, s.target - have);
  card.innerHTML = `<div class="card-head"><h2>${esc(c.name)}</h2><span class="pill">Tag ${s.doneToday ? s.done : s.day}/${c.days}</span></div>
    <div class="pbar"><i style="width:${Math.round((s.done / c.days) * 100)}%"></i></div>
    <p class="muted small">${c.kind === 'workout'
    ? (s.doneToday ? 'Heute erledigt ✓ Morgen wieder ein Training.' : 'Heute: <b>ein Training</b>, egal welche Dauer.')
    : s.doneToday ? `Heute erledigt ✓ Morgen: ${c.base + c.step * s.done} ${esc(c.unit)}.` : !have ? `Heute: <b>${s.target} ${esc(c.unit)}</b> insgesamt, in so vielen Sätzen wie du brauchst.`
      : left ? `Heute: <b>${s.target} ${esc(c.unit)}</b> insgesamt – ${have} hast du schon, noch <b>${left}</b>.`
        : `Heute schon ${have} ${esc(c.unit)} geschafft – Tagesziel erreicht!`}</p>
    <div class="row">${s.doneToday ? '' : left || c.kind === 'workout' ? '<button type="button" class="btn primary" id="ch-go">Jetzt machen</button>' : '<button type="button" class="btn primary" id="ch-mark">Tag abhaken</button>'}<button type="button" class="link danger" id="ch-stop">Aufgeben</button></div>`;
}

$('#challenge-card').addEventListener('click', (e) => {
  const opt = e.target.closest('[data-ch]');
  if (opt) {
    state = startChallenge(state, opt.dataset.ch, new Date());
    save();
    renderToday();
    return;
  }
  if (e.target.closest('#ch-mark')) {
    const now = new Date();
    const s = challengeStatus(state.challenge.active, now);
    if (challengeDoneToday(state.sessions, s.challenge, now) >= s.target) {
      state = markChallengeDay(state, now);
      state = syncAchievements(state, now).state;
      save();
      confetti();
      toast(state.challenge.active ? `Tag ${s.day} geschafft!` : 'Challenge abgeschlossen! 🏅');
      renderToday();
    }
    return;
  }
  if (e.target.closest('#ch-go')) {
    const c = CHALLENGES.find((x) => x.id === state.challenge.active?.id);
    startRun(c?.kind === 'workout' ? 'normal' : 'challenge');
  }
  if (e.target.closest('#ch-stop')) {
    ask('Challenge wirklich aufgeben? Dein Fortschritt darin geht verloren.', { ok: 'Aufgeben', danger: true }).then((yes) => {
      if (!yes) return;
      state = stopChallenge(state);
      save();
      renderToday();
    });
  }
});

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

function progressText(p, lp) {
  const l = p.levels[lp.levelIdx];
  if (lp.last) return 'Höchste Stufe erreicht';
  if (!lp.value) return `Ziel für den Aufstieg: jeder Satz ${l.goal}${unit(l)}`;
  if (!lp.missing) return 'Ziel erreicht – nächstes Mal in mindestens 2 Sätzen halten';
  return `Noch ${lp.missing}${unit(l)} im schwächsten Satz bis zur nächsten Stufe`;
}

function renderSkills() {
  const paths = availablePaths(state.settings);
  $('#paths').innerHTML = paths.map((p) => {
    const lp = levelProgress(state, p.id);
    const cur = lp.levelIdx;
    const l = p.levels[cur];
    return `<button type="button" class="path" data-p="${p.id}">
      <div class="path-fig">${fig(p.id, cur)}</div>
      <div class="path-top"><span class="path-name">${esc(p.name)}</span><span class="pill">Stufe ${cur + 1}/${p.levels.length}</span></div>
      <div class="path-level muted small">${esc(l.name)} · Ziel ${targetText(l)}</div>${dots(p, cur)}
      <div class="pbar small-bar"><i style="width:${Math.round((lp.last ? 1 : lp.pct) * 100)}%"></i></div>
      <div class="muted small">${esc(progressText(p, lp))}</div></button>`;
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
  const l = p.levels[cur];
  $('#ps-title').textContent = p.name;
  $('#ps-muscles').textContent = `Trainiert: ${p.muscles}`;
  const tests = state.maxTests.filter((m) => m.pathId === id && m.levelIdx === cur);
  const best = tests.length ? Math.max(...tests.map((m) => m.value)) : null;
  $('#ps-max').innerHTML = `<div class="max-box"><div><b>Max-Test</b><div class="muted small">${esc(l.name)}: so viele${l.type === 'hold' ? ' Sekunden' : ' saubere Wiederholungen'} wie möglich, ein Satz.${best !== null ? ` Bisher bestes: ${best}${unit(l)}` : ''}</div></div><button type="button" class="btn ghost" id="ps-maxtest">Starten</button></div>`;
  $('#ps-levels').innerHTML = p.levels.map((lv, i) => `<li class="${i === cur ? 'cur' : ''}">
    <div class="lv-head"><span class="lv-name">${i + 1}. ${esc(lv.name)}</span>${i === cur ? '<span class="pill">Aktuell</span>' : `<button type="button" class="link" data-lv="${i}">Wählen</button>`}</div>
    <div class="lv-fig">${fig(id, i)}</div>
    <div class="lv-how">${esc(lv.how)}</div>
    <div class="muted small">Aufstieg: jeder Satz ${lv.goal}${unit(lv)} (mindestens 2 Sätze)</div>
    <ul class="lv-cues">${lv.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></li>`).join('');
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
$('#ps-max').addEventListener('click', (e) => {
  if (!e.target.closest('#ps-maxtest') || !openPathId) return;
  const id = openPathId;
  $('#path-sheet').hidden = true;
  startRun('maxtest', id);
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

  const got = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  $('#ach-count').textContent = `${got}/${ACHIEVEMENTS.length}`;
  $('#ach').innerHTML = ACHIEVEMENTS.map((a) => {
    const on = state.achievements[a.id];
    const when = on ? ` · ${new Date(on).toLocaleDateString('de-DE')}` : '';
    return `<div class="ach-item${on ? ' on' : ''}" title="${esc(a.desc + when)}"><span class="ach-icon" aria-hidden="true">${a.icon}</span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></div>`;
  }).join('');

  const months = Object.keys(state.months || {}).sort().reverse();
  $('#month-badges').innerHTML = months.length
    ? months.map((k) => { const [y, m] = k.split('-').map(Number); return `<span class="mbadge">🏅 ${MONTHS[m - 1].slice(0, 3)} ${y}</span>`; }).join('')
    : '<span class="muted small">Schaffe eine Monats-Challenge, dann erscheint hier ein Abzeichen.</span>';
  const groups = new Map();
  for (const m of state.maxTests) {
    const k = `${m.pathId}:${m.levelIdx}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  }
  $('#max-empty').hidden = groups.size > 0;
  $('#max-list').innerHTML = [...groups.values()].map((list) => {
    const p = getPath(list[0].pathId);
    const l = p.levels[list[0].levelIdx];
    const recent = list.slice(-8);
    const max = Math.max(...recent.map((m) => m.value));
    return `<div class="max-row"><div class="lvl-row"><span><b>${esc(l.name)}</b></span><span class="muted">Bestwert ${Math.max(...list.map((m) => m.value))}${unit(l)}</span></div>
      <div class="mini-bars">${recent.map((m) => `<div title="${new Date(m.date).toLocaleDateString('de-DE')}"><span>${m.value}</span><i style="height:${Math.round((m.value / max) * 100)}%"></i></div>`).join('')}</div></div>`;
  }).join('');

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
  const RATE = { '-1': 'zu leicht', 0: 'passte', 1: 'zu schwer' };
  $('#history').innerHTML = list.map((s) => `<li><div><b>${esc(whenText(s.date))}</b> <span class="muted small">· ${s.minutes} min${s.rating !== undefined ? ` · ${RATE[s.rating]}` : ''}</span>
    <div class="h-items">${s.items.map((it) => esc(itemText(it))).join('<br>')}</div></div>
    <button type="button" class="del" data-del="${esc(s.id)}" aria-label="Training löschen">×</button></li>`).join('');
}
$('#history').addEventListener('click', (e) => {
  const b = e.target.closest('[data-del]');
  if (!b) return;
  ask('Dieses Training löschen? Deine Stufen bleiben, wie sie sind.', { ok: 'Löschen', danger: true }).then((yes) => {
    if (!yes) return;
    state = deleteSession(state, b.dataset.del);
    save();
    renderProgress();
  });
});

/* ---------- Ton, Sprache, Vibration, Bildschirm an ---------- */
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

const synth = window.speechSynthesis || null;
let germanVoice = null;
function pickVoice() {
  const voices = synth?.getVoices?.() || [];
  germanVoice = voices.find((v) => v.lang === 'de-DE') || voices.find((v) => v.lang?.startsWith('de')) || null;
}
if (synth) { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); }
/** iOS spricht nur, wenn das erste Sprechen aus einem Tippen kommt. */
function unlockVoice() {
  if (!synth || !state.settings.voice) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    synth.speak(u);
  } catch { /* egal */ }
}
function say(text, { interrupt = true } = {}) {
  if (!synth || !state.settings.voice || !text) return;
  try {
    if (interrupt) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    if (germanVoice) u.voice = germanVoice;
    u.rate = 1.05;
    synth.speak(u);
  } catch { /* egal */ }
}

let wakeLock = null;
async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (!run) return;
  if (document.visibilityState === 'visible') keepAwake();
  else if (counter) closeCounter(true); // Kamera nie im Hintergrund laufen lassen
});

/* ---------- Konfetti ---------- */
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#confetti');
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr;
  cv.height = innerHeight * dpr;
  cv.hidden = false;
  const colors = ['#c6f36d', '#ffae5c', '#7dd3fc', '#f9a8d4', '#f1f0ec'];
  const parts = Array.from({ length: 140 }, () => ({
    x: innerWidth * (0.2 + Math.random() * 0.6), y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 9,
    r: 3 + Math.random() * 4, c: colors[Math.floor(Math.random() * colors.length)], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3,
  }));
  const start = performance.now();
  const frame = (t) => {
    const age = t - start;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.25; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.globalAlpha = Math.max(0, 1 - age / 2600);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    }
    if (age < 2600) requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, innerWidth, innerHeight); cv.hidden = true; }
  };
  requestAnimationFrame(frame);
}

/* ---------- Training ---------- */
let run = null;
const RUN_KEY = 'calisthenics.run';

function persistRun() {
  if (run.mode === 'maxtest') return;
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify({ startedAt: run.startedAt, planned: run.w.minutes, mode: run.mode, program: !!run.program, items: [...run.results.values()] }));
  } catch { /* egal */ }
}
function clearPersistedRun() {
  try { localStorage.removeItem(RUN_KEY); } catch { /* egal */ }
}
function trainedMinutes(startedAt, planned) {
  // Wanduhr-Zeit, aber höchstens doppelt so lang wie geplant (App offen liegen gelassen).
  return Math.max(1, Math.min(planned * 2, Math.round((Date.now() - startedAt) / 60_000)));
}
const sumSets = (items) => items.reduce((a, it) => a + it.sets.reduce((x, y) => x + y, 0), 0);

/** Ein unterbrochenes Training (App wurde beendet) beim nächsten Start nachträglich speichern. */
function recoverRun() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(RUN_KEY)); } catch { saved = null; }
  clearPersistedRun();
  if (!saved || !Array.isArray(saved.items) || !saved.items.length || !Number.isFinite(saved.startedAt)) return;
  const items = saved.items.filter((it) => it && getPath(it.pathId) && Number.isInteger(it.levelIdx) && Array.isArray(it.sets));
  if (!items.length) return;
  const when = new Date(saved.startedAt);
  const res = addSession(state, { minutes: Number.isFinite(saved.planned) ? saved.planned : 10, items }, when);
  state = res.state;
  if (state.challenge.active && dayKey(when) === dayKey(new Date())) {
    const s = challengeStatus(state.challenge.active, when);
    const isWorkout = s.challenge.kind === 'workout';
    if ((saved.mode === 'challenge' && !isWorkout && challengeDoneToday(state.sessions, s.challenge, when) >= s.target) || (saved.mode !== 'challenge' && isWorkout)) state = markChallengeDay(state, when);
  }
  if (saved.program && saved.mode === 'normal' && state.program) state = markProgramDay(state, when);
  state = syncGoals(state, new Date()).state;
  state = syncQuests(state, when).state;
  state = syncMonth(state, when).state; // falls das Training noch im Vormonat lag
  state = syncMonth(state, new Date()).state;
  state = syncAchievements(state, new Date()).state;
  save();
  toast('Dein unterbrochenes Training wurde gespeichert.');
}

function buildSteps(w, mode) {
  const steps = [];
  run.warm = WARMUP.slice(0, Math.round(w.warmupSec / 20));
  run.warm.forEach((x, i) => steps.push({ kind: 'warm', i }));
  // Reihenfolge: Satz für Satz je Übung – oder im Zirkel Runde für Runde durch alle Übungen.
  const seq = [];
  if (w.style === 'circuit') {
    const rounds = Math.max(...w.blocks.map((b) => b.sets));
    for (let s = 1; s <= rounds; s++) w.blocks.forEach((b, bi) => { if (s <= b.sets) seq.push({ bi, s }); });
  } else {
    w.blocks.forEach((b, bi) => { for (let s = 1; s <= b.sets; s++) seq.push({ bi, s }); });
  }
  seq.forEach((x, k) => {
    steps.push({ kind: 'set', ...x });
    const nx = seq[k + 1];
    if (!nx) return;
    const sec = w.style === 'circuit' && nx.s !== x.s ? w.roundRest : w.blocks[x.bi].rest;
    steps.push({ kind: 'rest', ...x, sec });
  });
  if (mode === 'normal' && hasCooldown(w.minutes)) STRETCH.forEach((x, i) => steps.push({ kind: 'cool', i }));
  return steps;
}

function lastBest(pathId, levelIdx) {
  const h = pathHistory(state.sessions, pathId).filter((x) => x.levelIdx === levelIdx);
  return h.length ? h[h.length - 1].best : null;
}

function workoutFor(mode, pathId, opts = {}) {
  if (mode === 'normal') {
    const w = (opts.program && planWorkout(new Date())?.w) || currentWorkout();
    // Die Vorschau-Objekte nicht verändern: jede Übung bekommt eine eigene Kopie.
    w.blocks = w.blocks.map((b) => ({ ...b }));
    return w;
  }
  if (mode === 'challenge') {
    const s = challengeStatus(state.challenge.active, new Date());
    const c = s.challenge;
    const levelIdx = challengeLevel(c);
    const level = getPath(c.pathId).levels[levelIdx];
    // Viele mögliche Sätze; das Training endet, sobald das Tagesziel erreicht ist.
    return { minutes: 5, warmup: false, warmupSec: 0, target: s.target, already: challengeDoneToday(state.sessions, c, new Date()), blocks: [{ pathId: c.pathId, levelIdx, level, sets: 12, rest: 40 }] };
  }
  const p = getPath(pathId);
  const levelIdx = clampLevel(p, state.levels[pathId]);
  return { minutes: 3, warmup: false, warmupSec: 0, blocks: [{ pathId, levelIdx, level: p.levels[levelIdx], sets: 1, rest: 0 }] };
}

function startRun(mode = 'normal', pathId = null, opts = {}) {
  unlockAudio();
  unlockVoice();
  if (mode === 'challenge' && !state.challenge.active) return;
  const w = workoutFor(mode, pathId, opts);
  if (!w.blocks.length) { toast('Keine passenden Übungen gefunden.'); return; }
  run = { mode, program: !!(opts.program && state.program), w, steps: [], i: -1, startedAt: Date.now(), results: new Map(), phaseEnd: 0, count: 0, holdStart: 0, said: -1 };
  $('#run').hidden = false;
  document.body.style.overflow = 'hidden';
  keepAwake();
  run.steps = buildSteps(w, mode);
  run.tick = setInterval(tick, 250);
  next();
}
$('#start').addEventListener('click', () => startRun('normal'));

function showPhase(id) {
  stopSteppers?.();
  ['warm', 'set', 'rest', 'done'].forEach((p) => { $(`#phase-${p}`).hidden = p !== id; });
}

function blockLevel(b) {
  return getPath(b.pathId).levels[b.levelIdx];
}

/** Heute schon geschafft (frühere Versuche, andere Trainings) plus dieser Lauf. */
function challengeTotal() {
  return (run.w.already || 0) + sumSets([...run.results.values()]);
}

function next() {
  run.i++;
  stopHold(false);
  closeCounter(false);
  // Challenge: fertig, sobald das Tagesziel geschafft ist.
  if (run.mode === 'challenge' && challengeTotal() >= run.w.target) run.i = run.steps.length;
  $('#run-bar').style.width = `${Math.round((run.i / run.steps.length) * 100)}%`;
  if (run.i >= run.steps.length) { finish(); return; }
  const st = run.steps[run.i];
  const n = run.w.blocks.length;
  if (st.kind === 'warm' || st.kind === 'cool') {
    const list = st.kind === 'warm' ? run.warm : STRETCH;
    const x = list[st.i];
    const nextSame = run.steps[run.i + 1]?.kind === st.kind;
    showPhase('warm');
    $('#warm-label').textContent = st.kind === 'warm' ? 'Aufwärmen' : 'Dehnen';
    $('#run-pos').textContent = `${st.kind === 'warm' ? 'Aufwärmen' : 'Dehnen'} ${st.i + 1}/${list.length}`;
    $('#warm-name').textContent = x.name;
    $('#warm-next').textContent = nextSame ? `Danach: ${list[st.i + 1].name}` : st.kind === 'warm' ? 'Danach geht es los.' : 'Danach bist du fertig.';
    $('#warm-skip').textContent = st.kind === 'warm' ? 'Aufwärmen überspringen' : 'Dehnen überspringen';
    run.phaseEnd = Date.now() + x.sec * 1000;
    say(st.i === 0 ? `${st.kind === 'warm' ? 'Aufwärmen' : 'Dehnen'}. ${x.name}` : x.name);
  } else if (st.kind === 'set') {
    const b = run.w.blocks[st.bi];
    const l = blockLevel(b);
    showPhase('set');
    $('#run-pos').textContent = run.mode === 'maxtest' ? 'Max-Test' : run.mode === 'challenge' ? 'Challenge' : run.w.style === 'circuit' ? `Runde ${st.s} · Übung ${st.bi + 1}/${n}` : `Übung ${st.bi + 1}/${n}`;
    renderSet();
    run.phaseEnd = 0;
    if (run.mode === 'maxtest') say(`Max-Test. ${l.name}. So viele wie möglich.`);
    else if (run.mode === 'challenge') say(`${l.name}. Noch ${Math.max(0, run.w.target - challengeTotal())}${l.type === 'hold' ? ' Sekunden' : ''}.`);
    else if (run.w.style === 'circuit') say(`${l.name}. Ziel ${l.min} bis ${l.goal}${l.type === 'hold' ? ' Sekunden' : ''}.`);
    else say(`${st.s === 1 ? `${l.name}. ` : ''}Satz ${st.s} von ${b.sets}. Ziel ${l.min} bis ${l.goal}${l.type === 'hold' ? ' Sekunden' : ''}.`);
  } else {
    const b = run.w.blocks[st.bi];
    showPhase('rest');
    const nx = run.steps[run.i + 1];
    const nb = run.w.blocks[nx.bi];
    $('#rest-next').textContent = run.mode === 'challenge'
      ? `Noch ${Math.max(0, run.w.target - challengeTotal())}${unit(blockLevel(nb))} bis zum Tagesziel`
      : `Als Nächstes: ${blockLevel(nb).name} · Satz ${nx.s}/${nb.sets}`;
    const restSec = st.sec ?? b.rest;
    if (run.w.style === 'circuit' && nx.s !== st.s) $('#rest-next').textContent = `Runde ${st.s} geschafft! Als Nächstes: ${blockLevel(nb).name}`;
    run.phaseEnd = Date.now() + restSec * 1000;
    say(`${run.w.style === 'circuit' && nx.s !== st.s ? `Runde ${st.s} geschafft. ` : ''}Pause, ${restSec} Sekunden.${nx.bi !== st.bi ? ` Als Nächstes ${blockLevel(nb).name}.` : ''}`);
  }
  run.said = -1;
  tick();
}

function resultKey(b) { return `${b.pathId}:${b.levelIdx}`; }

function renderSet() {
  const st = run.steps[run.i];
  const b = run.w.blocks[st.bi];
  const p = getPath(b.pathId);
  const l = blockLevel(b);
  $('#set-label').textContent = run.mode === 'maxtest' ? `${p.name} · Max-Test`
    : run.mode === 'challenge' ? `${p.name} · Satz ${st.s}`
      : `${p.name} · Stufe ${b.levelIdx + 1} · Satz ${st.s}/${b.sets}`;
  $('#set-name').textContent = l.name;
  $('#set-fig').innerHTML = fig(b.pathId, b.levelIdx);
  $('#set-how').textContent = l.how;
  $('#set-cues').innerHTML = l.cues.map((c) => `<li>${esc(c)}</li>`).join('');
  const done = run.results.get(resultKey(b))?.sets || [];
  if (run.mode === 'maxtest') {
    $('#set-target').innerHTML = `<b>So viele${l.type === 'hold' ? ' Sekunden' : ' saubere Wiederholungen'} wie möglich</b> – ohne Pause, Technik vor Tempo.`;
    run.count = 0;
  } else if (run.mode === 'challenge') {
    const left = Math.max(0, run.w.target - challengeTotal());
    $('#set-target').innerHTML = `Tagesziel <b>${run.w.target}${unit(l)}</b> · noch <b>${left}${unit(l)}</b>`;
    // Wie im normalen Training knapp unter dem Ziel vorbelegen: Aufstieg nur mit echten Zahlen.
    run.count = l.type === 'hold' ? 0 : Math.max(1, Math.min(left, l.goal - 1));
  } else {
    $('#set-target').innerHTML = `Ziel: <b>${l.min}–${l.goal}${unit(l)}</b> · Aufstieg: jeder Satz ${l.goal}${unit(l)}`;
    const prev = done.length ? done[done.length - 1] : lastBest(b.pathId, b.levelIdx);
    // Höchstens knapp unter dem Ziel vorbelegen: Für den Aufstieg tippst du selbst auf +.
    run.count = prev !== null && prev !== undefined ? Math.max(l.min, Math.min(prev, l.goal - 1)) : l.min;
    if (l.type === 'hold' && !done.length) run.count = 0;
  }
  $('#hold-box').hidden = l.type !== 'hold';
  $('#hold-time').textContent = '0 s';
  $('#hold-btn').textContent = 'Start';
  $('#count-unit').textContent = l.type === 'hold' ? 'Sekunden gehalten' : 'Wiederholungen geschafft';
  const fixed = run.mode !== 'normal';
  $('#easier').hidden = fixed;
  $('#harder').hidden = fixed;
  $('#skip-ex').hidden = fixed;
  $('#easier').disabled = b.levelIdx === 0;
  $('#harder').disabled = b.levelIdx === p.levels.length - 1;
  const auto = l.type !== 'hold' && canCount(b.pathId, b.levelIdx) && state.settings.counter !== 'aus';
  $('#count-auto').hidden = !auto;
  $('#count-auto').textContent = state.settings.counter === 'kamera' ? '📷 Automatisch zählen' : '👃 Mit der Nase zählen';
  showCount();
}

function showCount() { $('#count').textContent = run.count; }
function buzz() { if (state.settings.vibrate) navigator.vibrate?.(8); }
function stepBy(d) { if (!run) return; run.count = Math.max(0, run.count + d); showCount(); buzz(); }
// Gedrückt halten: nach 400 ms schnell weiterzählen. Ein kurzes Tippen zählt genau 1.
const stepperStops = [];
const stopSteppers = () => stepperStops.forEach((f) => f());
for (const [id, d] of [['#minus', -1], ['#plus', 1]]) {
  const el = $(id);
  let hold = null, rep = null;
  const stop = () => { clearTimeout(hold); clearInterval(rep); hold = rep = null; };
  stepperStops.push(stop);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!e.isPrimary) return;
    stop();
    try { el.setPointerCapture(e.pointerId); } catch { /* egal */ }
    stepBy(d);
    hold = setTimeout(() => { rep = setInterval(() => stepBy(d), 90); }, 400);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.addEventListener(ev, stop));
  el.addEventListener('click', (e) => { if (e.detail === 0) stepBy(d); }); // Tastatur
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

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
  say('Los');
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
  if (run.w.style === 'circuit') {
    // Zirkel: die Übung kommt in keiner späteren Runde mehr; Pausen neu setzen.
    const rest = run.steps.slice(run.i + 1).filter((s) => s.kind !== 'rest' && !(s.kind === 'set' && s.bi === bi));
    const tail = [];
    rest.forEach((s, k) => {
      tail.push(s);
      const nx = rest[k + 1];
      if (s.kind === 'set' && nx?.kind === 'set') tail.push({ kind: 'rest', bi: s.bi, s: s.s, sec: nx.s !== s.s ? run.w.roundRest : run.w.blocks[s.bi].rest });
    });
    run.steps = [...run.steps.slice(0, run.i + 1), ...tail];
    next();
    return;
  }
  let j = run.i + 1;
  while (j < run.steps.length && !(run.steps[j].kind !== 'rest' && run.steps[j].bi !== bi)) j++;
  run.i = j - 1;
  next();
});

$('#warm-skip').addEventListener('click', () => {
  const kind = run.steps[run.i].kind;
  let j = run.i;
  while (j < run.steps.length && run.steps[j].kind === kind) j++;
  run.i = j - 1;
  next();
});
$('#rest-more').addEventListener('click', () => { run.phaseEnd += 15_000; run.said = -1; tick(); });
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
    const goal = run.mode === 'challenge' ? Math.max(1, run.w.target - challengeTotal()) : l.goal;
    if (run.mode !== 'maxtest' && sec >= goal && !run.holdGoalBeeped) { run.holdGoalBeeped = true; beep(2); say('Ziel erreicht'); }
  }
  if (!run.phaseEnd) return;
  const left = Math.max(0, Math.ceil((run.phaseEnd - Date.now()) / 1000));
  if (st.kind === 'warm' || st.kind === 'cool') $('#warm-left').textContent = `${left} s`;
  if (st.kind === 'rest') {
    $('#rest-left').textContent = fmtClock(left);
    if (left <= 3 && left > 0 && run.said !== left) { run.said = left; beep(1, 520); }
  }
  if (left <= 0) {
    run.phaseEnd = 0;
    beep(st.kind === 'rest' ? 2 : 1, st.kind === 'rest' ? 988 : 660);
    next();
  }
}

/* ---------- Liegestütz-Zähler (Kamera oder Nase) ---------- */
let counter = null;
let camModule = null;

function openCounter() {
  if (!run || counter) return;
  unlockAudio();
  counter = { mode: state.settings.counter === 'kamera' ? 'kamera' : 'nase', n: 0, stop: null, lastTap: 0, lastSeen: 0, gen: 0 };
  $('#counter').hidden = false;
  $('#counter-num').textContent = '0';
  startCounterMode();
}

function countRep() {
  counter.n++;
  $('#counter-num').textContent = counter.n;
  beep(1, 760);
  say(String(counter.n));
}

async function startCounterMode() {
  const c = counter;
  const gen = ++c.gen;
  c.stop?.();
  c.stop = null;
  const video = $('#counter-video');
  video.hidden = c.mode !== 'kamera';
  $('#counter-mode').textContent = c.mode === 'kamera' ? 'Kamera zählt' : 'Nase zählt';
  $('#counter-switch').textContent = c.mode === 'kamera' ? 'Lieber mit der Nase tippen' : 'Lieber mit der Kamera zählen';
  if (c.mode === 'nase') {
    $('#counter-status').textContent = 'Handy unter dein Gesicht legen und bei jedem Liegestütz unten mit der Nase den Bildschirm antippen.';
    return;
  }
  $('#counter-status').textContent = 'Gesichtserkennung lädt … (beim ersten Mal kurz)';
  const rc = createRepCounter({ onRep: () => { if (counter === c) countRep(); } });
  try {
    camModule = camModule || await import('./facecam.js');
    const stop = await camModule.startFaceCam(video, (size) => {
      if (counter !== c) return;
      const t = performance.now();
      if (size !== null) c.lastSeen = t;
      rc.update(size, t);
      const s = rc.state();
      $('#counter-status').textContent = t - c.lastSeen > 1500 && s.phase !== 'down'
        ? 'Kein Gesicht zu sehen – Handy flach unter dein Gesicht legen.'
        : s.phase === 'down' ? 'Unten – jetzt hochdrücken' : 'Bereit – runter mit dir';
    }, () => counter !== c || gen !== c.gen);
    if (!stop) return;
    if (counter !== c || gen !== c.gen) { stop(); return; }
    c.stop = stop;
  } catch (err) {
    if (counter !== c || gen !== c.gen) return;
    toast(err?.name === 'NotAllowedError' ? 'Kamera nicht erlaubt – ich zähle mit der Nase.' : 'Kamera geht hier nicht – ich zähle mit der Nase.');
    c.mode = 'nase';
    startCounterMode();
  }
}

function closeCounter(keep) {
  if (!counter) return;
  const c = counter;
  counter = null;
  c.gen++;
  c.stop?.();
  $('#counter').hidden = true;
  $('#counter-video').hidden = true;
  if (keep && run && c.n > 0) { run.count = c.n; showCount(); }
}

$('#count-auto').addEventListener('click', openCounter);
$('#counter-done').addEventListener('click', (e) => { e.stopPropagation(); closeCounter(true); });
$('#counter-switch').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!counter) return;
  counter.mode = counter.mode === 'kamera' ? 'nase' : 'kamera';
  startCounterMode();
});
$('#counter').addEventListener('pointerdown', (e) => {
  if (!counter || counter.mode !== 'nase' || e.target.closest('button')) return;
  const t = performance.now();
  if (t - counter.lastTap < 400) return;
  counter.lastTap = t;
  countRep();
});

/* ---------- Ende ---------- */
function finish() {
  clearInterval(run.tick);
  run.tick = null;
  stopHold(false);
  closeCounter(false);
  const items = [...run.results.values()];
  const minutes = trainedMinutes(run.startedAt, run.w.minutes);
  clearPersistedRun();
  showPhase('done');
  $('#run-clock').textContent = fmtClock((Date.now() - run.startedAt) / 1000);
  $('#run-pos').textContent = 'Fertig';
  $('#run-bar').style.width = '100%';
  $('#rate-box').hidden = true;
  $('#done-poster').innerHTML = '';
  if (!items.length) {
    $('#done-title').textContent = run.mode === 'maxtest' ? 'Max-Test abgebrochen' : 'Training beendet';
    $('#done-sum').textContent = 'Kein Satz eingetragen – es wurde nichts gespeichert.';
    $('#done-changes').innerHTML = '';
    return;
  }
  const now = new Date();
  const startedAt = new Date(run.startedAt);
  const lines = [];
  let party = false;
  const xpBefore = xpTotal(state);

  if (run.mode === 'maxtest') {
    const it = items[0];
    const l = blockLevelOf(it);
    const value = it.sets[0];
    const prev = state.maxTests.filter((m) => m.pathId === it.pathId && m.levelIdx === it.levelIdx);
    const prevBest = prev.length ? Math.max(...prev.map((m) => m.value)) : null;
    state = addMaxTest(state, { pathId: it.pathId, levelIdx: it.levelIdx, value }, now);
    $('#done-title').textContent = 'Max-Test geschafft';
    $('#done-sum').textContent = `${l.name}: ${value}${unit(l)}`;
    if (prevBest !== null && value > prevBest) { lines.push(`<li class="up"><b>Neuer Bestwert!</b> Vorher ${prevBest}${unit(l)}</li>`); party = true; }
    else if (prevBest !== null) lines.push(`<li>Bestwert bleibt ${prevBest}${unit(l)} – dranbleiben.</li>`);
    else lines.push('<li>Erster Max-Test auf dieser Stufe. Teste in ein paar Wochen wieder und vergleiche.</li>');
  } else {
    const records = findRecords(state.sessions, items);
    const res = addSession(state, { minutes, items }, now);
    state = res.state;
    run.sessionId = state.sessions[state.sessions.length - 1].id;
    const reps = items.filter((it) => blockLevelOf(it).type !== 'hold').reduce((a, it) => a + it.sets.reduce((x, y) => x + y, 0), 0);
    const hold = items.filter((it) => blockLevelOf(it).type === 'hold').reduce((a, it) => a + it.sets.reduce((x, y) => x + y, 0), 0);
    const parts = [`${minutes} min`];
    if (reps) parts.push(`${reps} Wiederholungen`);
    if (hold) parts.push(`${hold} s gehalten`);
    $('#done-title').textContent = 'Stark gemacht!';
    $('#done-sum').textContent = parts.join(' · ');
    if (run.mode === 'challenge' && state.challenge.active) {
      // Zählt für den Tag, an dem die Challenge gestartet wurde (auch über Mitternacht).
      const before = challengeStatus(state.challenge.active, startedAt);
      if (run.w.already + sumSets(items) >= run.w.target && !before.doneToday) {
        state = markChallengeDay(state, startedAt);
        party = true;
        lines.push(state.challenge.active
          ? `<li class="up"><b>Challenge-Tag ${before.day} geschafft!</b> Morgen: ${challengeStatus(state.challenge.active, now).target} ${esc(before.challenge.unit)}</li>`
          : `<li class="up"><b>Challenge abgeschlossen!</b> ${esc(before.challenge.name)} – alle ${before.challenge.days} Tage.</li>`);
      } else if (!before.doneToday) {
        lines.push(`<li class="down">Tagesziel noch nicht erreicht (${run.w.already + sumSets(items)} von ${run.w.target}). Starte heute einfach nochmal – es wird zusammengezählt.</li>`);
      }
    }
    const planned = run.w.blocks.reduce((a, b) => a + b.sets, 0);
    const doneSets = items.reduce((a, it) => a + it.sets.length, 0);
    if (run.program && run.mode === 'normal' && state.program && doneSets * 2 < planned) {
      lines.push('<li class="down">Für den Plan zählt ein Training ab der Hälfte der Sätze – heute noch nicht abgehakt.</li>');
    }
    if (run.program && run.mode === 'normal' && state.program && doneSets * 2 >= planned) {
      const before = programStatus(state.program, startedAt);
      if (before && !before.doneToday) {
        state = markProgramDay(state, startedAt);
        party = true;
        lines.push(state.program
          ? `<li class="up"><b>${esc(before.program.name)}:</b> Training ${before.done + 1} von ${before.total} geschafft</li>`
          : `<li class="up"><b>Plan abgeschlossen!</b> ${esc(before.program.name)} – alle ${before.total} Trainings. +400 Punkte</li>`);
      }
    }
    if (run.mode === 'normal' && state.challenge.active) {
      const before = challengeStatus(state.challenge.active, startedAt);
      if (before.challenge.kind === 'workout' && !before.doneToday) {
        state = markChallengeDay(state, startedAt);
        party = true;
        lines.push(state.challenge.active
          ? `<li class="up"><b>${esc(before.challenge.name)}: Tag ${before.day} geschafft!</b></li>`
          : `<li class="up"><b>Challenge abgeschlossen!</b> ${esc(before.challenge.name)}</li>`);
      }
    }
    for (const c of res.changes) {
      const p = getPath(c.pathId);
      if (c.dir === 'up') { party = true; lines.push(`<li class="up"><b>Neue Stufe!</b> ${esc(p.name)}: ${esc(p.levels[c.from].name)} → ${esc(p.levels[c.to].name)}</li>`); }
      else lines.push(`<li class="down"><b>Tipp:</b> ${esc(p.levels[c.from].name)} war heute sehr schwer. Unter „Übungen“ kannst du ${esc(p.levels[c.to].name)} wählen.</li>`);
    }
    for (const r of records) {
      const l = getPath(r.pathId).levels[r.levelIdx];
      party = true;
      lines.push(`<li class="up"><b>Rekord!</b> ${esc(l.name)}: ${r.value}${unit(l)} (vorher ${r.prev}${unit(l)})</li>`);
    }
    $('#rate-box').hidden = false;
    $$('#rate button').forEach((b) => b.setAttribute('aria-checked', 'false'));
    $('#rate-note').textContent = 'Danach richte ich das nächste Training aus.';
    $('#done-poster').innerHTML = posterSvg({ seed: Math.floor(Math.random() * 1000), quote: QUOTES[Math.floor(Math.random() * QUOTES.length)], label: 'Stark gemacht' });
  }
  const goals = syncGoals(state, now);
  state = goals.state;
  for (const g of goals.fresh) { party = true; lines.push(`<li class="ach-new"><span aria-hidden="true">🎯</span> <b>Ziel erreicht:</b> ${esc(goalText(g))}</li>`); }
  lines.push(...creditQuests(now));
  const month = syncMonth(state, now);
  state = month.state;
  if (month.fresh) { party = true; lines.push(`<li class="ach-new"><span aria-hidden="true">🏅</span> <b>${MONTHS[now.getMonth()]}-Challenge geschafft!</b></li>`); }
  const ach = syncAchievements(state, now);
  state = ach.state;
  for (const id of ach.fresh) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    party = true;
    lines.push(`<li class="ach-new"><span aria-hidden="true">${a.icon}</span> <b>Erfolg: ${esc(a.name)}</b> – ${esc(a.desc)}</li>`);
  }
  save();
  const xpAfter = xpTotal(state);
  const lvA = levelInfo(xpBefore), lvB = levelInfo(xpAfter);
  if (lvB.level > lvA.level) { party = true; lines.unshift(`<li class="up"><b>Level ${lvB.level} erreicht!</b>${lvB.rank !== lvA.rank ? ` Neuer Rang: ${esc(lvB.rank)}` : ''}</li>`); }
  if (xpAfter > xpBefore) lines.unshift(`<li class="xp">+${fmtNum(xpAfter - xpBefore)} Punkte · Level ${lvB.level} · ${esc(lvB.rank)}</li>`);
  $('#done-changes').innerHTML = lines.join('');
  say(party ? 'Geschafft! Stark gemacht.' : 'Training geschafft.');
  if (party) confetti();
}
const blockLevelOf = (it) => getPath(it.pathId).levels[it.levelIdx];

$('#rate').addEventListener('click', (e) => {
  const b = e.target.closest('[data-r]');
  if (!b || !run?.sessionId) return;
  const r = Number(b.dataset.r);
  state = rateSession(state, run.sessionId, r);
  const rated = state.sessions.find((s) => s.id === run.sessionId);
  const q = syncQuests(state, rated ? new Date(rated.date) : new Date());
  state = q.state;
  save();
  if (q.fresh.length) toast(q.fresh.some((x) => x.id === 'all') ? 'Alle Tagesaufgaben geschafft! 🌟' : `Aufgabe geschafft: ${q.fresh[0].text}`);
  $$('#rate button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  $('#rate-note').textContent = r === 1 ? 'Okay – nächstes Mal ein Satz weniger und mehr Pause.'
    : r === -1 ? 'Gut – nächstes Mal kürzere Pausen. Bleibt es zu leicht, kommt ein Satz dazu.' : 'Super, so bleibt es.';
});

function closeRun() {
  clearPersistedRun();
  closeCounter(false);
  if (run?.tick) clearInterval(run.tick);
  run = null;
  synth?.cancel?.();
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
  ask(any ? 'Training beenden? Deine abgeschlossenen Sätze werden gespeichert, der aktuelle Satz nicht.' : 'Training abbrechen?', { ok: any ? 'Beenden' : 'Abbrechen', danger: !any }).then((yes) => {
    if (!yes || !run?.tick) return;
    if (run.results.size > 0) finish();
    else closeRun();
  });
});

/* ---------- Einstellungen ---------- */
function renderSettings() {
  const s = state.settings;
  $('#eq-bar').checked = s.bar;
  $('#eq-dips').checked = s.dips;
  $('#opt-sound').checked = s.sound;
  $('#opt-vibrate').checked = s.vibrate;
  $('#opt-voice').checked = s.voice;
  $('#opt-cooldown').checked = s.cooldown;
  $('#opt-counter').value = s.counter;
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
$('#opt-voice').addEventListener('change', (e) => {
  setSetting('voice', e.target.checked);
  if (e.target.checked) say('Sprachansage ist an.');
});
$('#opt-cooldown').addEventListener('change', (e) => setSetting('cooldown', e.target.checked));
$('#opt-counter').addEventListener('change', (e) => setSetting('counter', e.target.value));
$('#goal-minus').addEventListener('click', () => setSetting('weeklyGoal', Math.max(1, state.settings.weeklyGoal - 1)));
$('#goal-plus').addEventListener('click', () => setSetting('weeklyGoal', Math.min(7, state.settings.weeklyGoal + 1)));

$('#export').addEventListener('click', async () => {
  const json = store.exportJson(state);
  const name = `calisthenics-${dayKey(new Date())}.json`;
  // Auf dem Handy: Teilen-Menü (In Dateien sichern, AirDrop, Mail …).
  try {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Calisthenics-Sicherung' });
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
    await copyBackup();
    return;
  }
  // Eingebettet (z. B. Expo Go) gibt es keinen Download: dann als Text kopieren.
  if (window.ReactNativeWebView) {
    await copyBackup();
    return;
  }
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `calisthenics-${dayKey(new Date())}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
async function copyBackup() {
  try {
    await navigator.clipboard.writeText(store.exportJson(state));
    toast('Sicherung kopiert. Füge sie z. B. in Notizen ein – und später hier mit „Text einfügen“.');
  } catch {
    toast('Kopieren ging nicht. Versuch es über „Exportieren“.');
  }
}
$('#copy-backup').addEventListener('click', copyBackup);
$('#paste-backup').addEventListener('click', async () => {
  $('#paste-error').textContent = '';
  $('#paste-text').value = '';
  $('#paste-sheet').hidden = false;
  try { const t = await navigator.clipboard?.readText?.(); if (t && t.trim().startsWith('{')) $('#paste-text').value = t; } catch { /* Nutzer fügt selbst ein */ }
});
$('#paste-close').addEventListener('click', () => { $('#paste-sheet').hidden = true; });
$('#paste-ok').addEventListener('click', async () => {
  const text = $('#paste-text').value.trim();
  if (!text) { $('#paste-error').textContent = 'Bitte erst den Text einfügen.'; return; }
  if (!await ask('Deine jetzigen Daten durch diese Sicherung ersetzen?', { ok: 'Ersetzen', danger: true })) return;
  try {
    state = store.importJson(text);
    $('#paste-sheet').hidden = true;
    renderSettings();
    render();
    toast('Sicherung geladen.');
  } catch (err) {
    $('#paste-error').textContent = err.message;
  }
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
$('#reset').addEventListener('click', async () => {
  if (!await ask('Wirklich alle Trainings, Stufen und Einstellungen löschen? Das lässt sich nicht rückgängig machen.', { ok: 'Alles löschen', danger: true })) return;
  state = defaultState();
  save();
  renderSettings();
  render();
  toast('Alle Daten gelöscht.');
});

/* ---------- Handy: Zurück-Geste und Wischen ---------- */
// Jedes geöffnete Fenster bekommt einen Verlaufseintrag. „Zurück“ (Android-Taste, Wischgeste,
// Expo-Hülle) schließt dann das oberste Fenster, statt die App zu verlassen.
const LAYERS = ['#ask', '#paste-sheet', '#goal-sheet', '#path-sheet', '#settings', '#counter', '#run'];
const openLayers = [];
// Der Verlauf wird nicht bei jeder Änderung einzeln angefasst, sondern einmal pro Takt abgeglichen:
// So geraten Verlauf und offene Fenster nicht durcheinander, wenn zwei Fenster gleichzeitig zugehen.
let histDepth = 0;   // so viele eigene Einträge liegen gerade über dem Start
let skipPop = 0;     // selbst ausgelöste Rücksprünge, die popstate ignorieren soll
let syncQueued = false;
function syncHistory() {
  if (syncQueued) return;
  syncQueued = true;
  setTimeout(() => {
    syncQueued = false;
    const want = openLayers.length;
    if (histDepth > want) {
      skipPop++;
      history.go(want - histDepth);
      histDepth = want;
    }
    while (histDepth < want) {
      histDepth++;
      history.pushState({ depth: histDepth }, '');
    }
  }, 0);
}
function closeLayer(sel) {
  if (sel === '#run') { $('#run-close').click(); return; }
  if (sel === '#counter') { $('#counter-done').click(); return; }
  $(sel).hidden = true;
}
for (const sel of LAYERS) {
  new MutationObserver(() => {
    const visible = !$(sel).hidden;
    const i = openLayers.indexOf(sel);
    if (visible && i < 0) openLayers.push(sel);
    else if (!visible && i >= 0) openLayers.splice(i, 1);
    else return;
    syncHistory();
  }).observe($(sel), { attributes: true, attributeFilter: ['hidden'] });
}
window.addEventListener('popstate', (e) => {
  if (skipPop) { skipPop--; return; }
  const depth = e.state?.depth || 0;
  if (depth > histDepth) {
    // Vorwärts-Wischen: nichts öffnen, einfach wieder zurück auf den richtigen Stand.
    histDepth = depth;
    syncHistory();
    return;
  }
  histDepth = depth;
  // Zurück: oberstes Fenster schließen. Das Training fragt erst nach und bleibt dann offen.
  const top = openLayers[openLayers.length - 1];
  if (top) closeLayer(top);
  syncHistory();
});

// Sheets nach unten wischen zum Schließen.
for (const sheet of $$('.overlay:not(.ask) .sheet')) {
  const grab = document.createElement('div');
  grab.className = 'grab';
  grab.setAttribute('aria-hidden', 'true');
  sheet.prepend(grab);
  let y0 = null, dy = 0;
  sheet.addEventListener('touchstart', (e) => {
    if (sheet.scrollTop > 0 || e.target.closest('input, textarea, select, button, .seg, .stepper')) { y0 = null; return; }
    y0 = e.touches[0].clientY; dy = 0;
    sheet.style.transition = 'none';
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    sheet.style.transform = dy ? `translateY(${dy}px)` : '';
  }, { passive: true });
  const endDrag = (close) => {
    if (y0 === null) return;
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (close && dy > 90) sheet.closest('.overlay').hidden = true;
    y0 = null;
  };
  sheet.addEventListener('touchend', () => endDrag(true));
  sheet.addEventListener('touchcancel', () => endDrag(false));
}

// Sheets schließen: Tippen auf den dunklen Rand oder Escape.
$$('.overlay').forEach((o) => o.addEventListener('click', (e) => { if (e.target === o) o.hidden = true; }));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#ask').hidden) { askDone?.(false); return; }
  $$('.overlay').forEach((o) => { o.hidden = true; });
});

/* ---------- Start ---------- */
recoverRun();
// Erfolge aus früheren Trainings still nachtragen (ohne Feier).
{
  const g = syncGoals(state, new Date());
  const m = syncMonth(g.state, new Date());
  const a = syncAchievements(m.state, new Date());
  state = a.state;
  if (g.fresh.length || m.fresh || a.fresh.length) save();
}
showView('today');
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
