// Oberfläche: verbindet die Logik-Module mit der Seite.
import { parseHHMM, formatHHMM, suggestWakeTimes, suggestBedtimes, addMinutes } from './sleep.js';
import { LATENCY_PRESETS } from './learn.js';
import { summary, localDate } from './stats.js';
import { createStore, addPlan, pendingCheckin, recordCheckin } from './store.js';
import { shortcutUrl } from './shortcut.js';
import { nightPhase, sunriseColor, shouldOfferResume } from './night.js';
import { createAlarmSound, unlockAudio, ensureRunning } from './audio.js';
import { isAppleMobile } from './platform.js';
import { tipForToday } from './tips.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

let storage;
try {
  localStorage.setItem('wecker.probe', '1');
  storage = localStorage;
} catch {
  const m = new Map();
  storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
}
const store = createStore(storage);
const IOS = isAppleMobile(navigator);
const NIGHT_KEY = 'wecker.night';
let state = store.load();
const save = () => store.save(state);

const fmtDur = (min) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h} h ${m} min` : `${h} h`;
};

function toast(text, ms = 3200) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), ms);
}

/* ---------- Tabs ---------- */
function showView(name) {
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${name}`));
  $$('.tabs button').forEach((b) => {
    const on = b.dataset.view === name;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (name === 'stats') renderStats();
  if (name === 'night') renderNightInfo();
  if (name === 'settings') renderSettings();
  if (name === 'plan') renderPlan();
  window.scrollTo(0, 0);
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));

/* ---------- Planen ---------- */
let bedMode = 'now';
let selected = 0;
let current = null; // { bedtime, onset, latest, options: Option[] }

function initLatest() {
  const now = new Date();
  const guess = parseHHMM('07:00', now);
  const remembered = state.lastWakeByWeekday[guess.getDay()];
  if (remembered) $('#latest').value = remembered;
}

function computePlan() {
  const now = new Date();
  now.setSeconds(0, 0);
  const s = state.settings;
  const latestVal = $('#latest').value;
  if (!latestVal) return null;
  const bedtime = bedMode === 'now'
    ? now
    : parseHHMM($('#bedtime').value || '23:00', new Date(now.getTime() - 3 * 3600_000));
  const latest = parseHHMM(latestVal, bedtime > now ? bedtime : now);
  const { best, alternatives } = suggestWakeTimes({ bedtime, latest, latencyMin: s.latencyMin, cycleMin: s.cycleMin, notBefore: now });
  return { bedtime, onset: addMinutes(bedtime, s.latencyMin), latest, options: [best, ...alternatives] };
}

function renderPlan() {
  current = computePlan();
  const s = state.settings;
  if (!current) {
    $('#best-time').textContent = '--:--';
    return;
  }
  if (selected >= current.options.length) selected = 0;
  const opt = current.options[selected];
  $('#best-time').textContent = formatHHMM(opt.wake);
  $('#best-meta').textContent = opt.tooShort
    ? `${fmtDur(opt.sleepMin)} Schlaf`
    : `${opt.cycles} Zyklen · ${fmtDur(opt.sleepMin)} Schlaf`;
  $('#too-short').hidden = !opt.tooShort;
  $('.result-label').textContent = selected === 0 ? 'Beste Weckzeit' : 'Gewählte Weckzeit';

  const alts = $('#alts');
  alts.replaceChildren();
  if (current.options.length > 1) {
    current.options.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = i === selected ? 'sel' : '';
      b.innerHTML = `${formatHHMM(o.wake)}<small>${fmtDur(o.sleepMin)}</small>`;
      b.addEventListener('click', () => { selected = i; renderPlan(); });
      alts.append(b);
    });
  }

  $('#learned').textContent = `Gelernt: Einschlafen ≈ ${s.latencyMin} min · Zyklus ≈ ${s.cycleMin} min`;

  const wake = current.latest;
  const list = $('#bedtime-list');
  list.replaceChildren(...suggestBedtimes({ wake, latencyMin: s.latencyMin, cycleMin: s.cycleMin }).map((b) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>${formatHHMM(b.bedtime)}</b><span>${b.cycles} Zyklen · ${fmtDur(b.sleepMin)}</span>`;
    return li;
  }));

  renderTip();
}

function renderTip() {
  const today = localDate(new Date());
  const t = tipForToday(today, state.lastTipDate);
  $('#tip').hidden = !t;
  if (t) {
    $('#tip-text').textContent = t.tip.text;
    $('#tip-source').textContent = t.tip.source;
  }
}
$('#tip-close').addEventListener('click', () => {
  state = { ...state, lastTipDate: localDate(new Date()) };
  save();
  $('#tip').hidden = true;
});

$('#latest').addEventListener('input', () => { selected = 0; renderPlan(); });
$('#bedtime').addEventListener('input', () => { selected = 0; renderPlan(); });
$$('.seg button').forEach((b) => b.addEventListener('click', () => {
  bedMode = b.dataset.bed;
  $$('.seg button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  $('#bed-field').hidden = bedMode !== 'time';
  selected = 0;
  renderPlan();
}));

function savePlan() {
  renderPlan();
  if (!current) return null;
  const opt = current.options[selected];
  state = addPlan(state, { bedtime: current.bedtime, onset: current.onset, wake: opt.wake, latest: current.latest }, new Date());
  save();
  return opt;
}

$('#set-alarm').addEventListener('click', () => {
  const opt = savePlan();
  if (!opt) return;
  const hhmm = formatHHMM(opt.wake);
  toast(`Plan gespeichert: ${hhmm}. Kurzbefehle wird geöffnet …`);
  window.location.href = shortcutUrl(state.settings.shortcutName, hhmm);
});

$('#plan-night').addEventListener('click', () => {
  const opt = savePlan();
  if (opt) startNight();
});

// Bei "Jetzt" läuft die Zeit mit.
setInterval(() => {
  if (bedMode === 'now' && $('#view-plan').classList.contains('active') && !document.hidden) renderPlan();
}, 30_000);

/* ---------- Morgen-Rückmeldung ---------- */
let ciPlan = null;
let ciRating = null;
let ciLatency = LATENCY_PRESETS.normal;

function checkCheckin() {
  if (!$('#night').hidden) return;
  const p = pendingCheckin(state, new Date());
  if (!p || (ciPlan && ciPlan.id === p.id && !$('#checkin').hidden)) return;
  if (checkCheckin.dismissed === p.id) return;
  ciPlan = p;
  ciRating = null;
  ciLatency = LATENCY_PRESETS.normal;
  $$('#ci-rating button').forEach((b) => b.classList.remove('sel'));
  $$('#ci-latency button').forEach((b) => b.classList.toggle('sel', b.dataset.l === 'normal'));
  $('#ci-min').value = '';
  $('#ci-save').disabled = true;
  $('#ci-sub').textContent = `Geweckt um ${formatHHMM(new Date(p.wake))}. Deine Antwort hilft der App, besser zu rechnen.`;
  $('#ci-lat-q').textContent = `Wie lange nach ${formatHHMM(new Date(p.bedtime))} Uhr bist du eingeschlafen?`;
  $('#checkin').hidden = false;
}

$$('#ci-rating button').forEach((b) => b.addEventListener('click', () => {
  ciRating = Number(b.dataset.r);
  $$('#ci-rating button').forEach((x) => x.classList.toggle('sel', x === b));
  $('#ci-save').disabled = false;
}));
$$('#ci-latency button').forEach((b) => b.addEventListener('click', () => {
  ciLatency = LATENCY_PRESETS[b.dataset.l];
  $('#ci-min').value = '';
  $$('#ci-latency button').forEach((x) => x.classList.toggle('sel', x === b));
}));
$('#ci-min').addEventListener('input', () => {
  const v = Number($('#ci-min').value);
  if ($('#ci-min').value !== '' && Number.isFinite(v) && v >= 0) {
    ciLatency = Math.min(180, Math.round(v));
    $$('#ci-latency button').forEach((x) => x.classList.remove('sel'));
  }
});
$('#ci-later').addEventListener('click', () => {
  checkCheckin.dismissed = ciPlan?.id;
  $('#checkin').hidden = true;
});
$('#ci-save').addEventListener('click', () => {
  if (!ciPlan || !ciRating) return;
  state = recordCheckin(state, ciPlan.id, { rating: ciRating, latencyMin: ciLatency }, new Date());
  save();
  $('#checkin').hidden = true;
  ciPlan = null;
  toast(`Danke! Gelernt: Einschlafen ≈ ${state.settings.latencyMin} min · Zyklus ≈ ${state.settings.cycleMin} min`);
  renderPlan();
});

/* ---------- Überblick ---------- */
function renderStats() {
  const s = summary(state.entries, new Date(), state.settings.goalMin);
  const has = s.series.length > 0;
  $('#stats-empty').hidden = has;
  $('#stats-body').hidden = !has;
  const set = (id, v) => ($(id).textContent = v);
  set('#s-avg7', s.avg7Min == null ? '–' : fmtDur(s.avg7Min));
  set('#s-avg30', s.avg30Min == null ? '–' : fmtDur(s.avg30Min));
  set('#s-debt', s.debt7Min ? fmtDur(s.debt7Min) : 'keine');
  set('#s-sd', s.wakeSdMin == null ? '–' : `± ${Math.round(s.wakeSdMin)} min`);
  set('#s-sj', s.socialJetlagMin == null ? '–' : fmtDur(s.socialJetlagMin));
  $('#s-learned').textContent = `Du brauchst etwa ${state.settings.latencyMin} Minuten zum Einschlafen. `
    + `Dein Schlafzyklus dauert etwa ${state.settings.cycleMin} Minuten. `
    + `Grundlage: ${state.entries.length} Morgen-Rückmeldung${state.entries.length === 1 ? '' : 'en'}.`;
  if (has) $('#chart').innerHTML = chartSvg(s.series, state.settings.goalMin);
}

function chartSvg(series, goalMin) {
  const W = 320, H = 150, pad = 18, top = 10;
  // Achse ab 3 h, damit Unterschiede sichtbar sind.
  const minMin = 180;
  const maxMin = Math.max(goalMin + 60, ...series.map((p) => p.sleepMin));
  const y = (min) => top + (H - pad - top) * (1 - (Math.max(minMin, min) - minMin) / (maxMin - minMin));
  const n = 30;
  const bw = (W - 8) / n;
  const today = new Date();
  const dayIndex = (dateStr) => {
    const [yy, mm, dd] = dateStr.split('-').map(Number);
    const diff = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(yy, mm - 1, dd)) / 86400000);
    return n - 1 - diff;
  };
  const color = (r) => (r <= 2 ? 'var(--bad)' : r === 3 ? 'var(--mid)' : 'var(--good)');
  const bars = series.map((p) => {
    const i = dayIndex(p.date);
    if (i < 0 || i >= n) return '';
    const x = 4 + i * bw;
    const yy = y(p.sleepMin);
    return `<rect x="${(x + 1).toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(H - pad - yy).toFixed(1)}" rx="2" fill="${color(p.rating)}" fill-opacity="0.75"><title>${p.date}: ${fmtDur(p.sleepMin)}, Fitness ${p.rating}</title></rect>`;
  }).join('');
  const gy = y(goalMin).toFixed(1);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Schlafdauer der letzten 30 Nächte">`
    + `<line x1="0" x2="${W}" y1="${H - pad}" y2="${H - pad}" stroke="var(--line)"/>`
    + bars
    + `<line x1="0" x2="${W}" y1="${gy}" y2="${gy}" stroke="var(--muted)" stroke-dasharray="4 4"/>`
    + `<text x="${W - 2}" y="${Number(gy) - 4}" fill="var(--muted)" font-size="10" text-anchor="end">${fmtDur(goalMin)}</text>`
    + `<text x="4" y="${H - 4}" fill="var(--muted)" font-size="10">vor 30 Tagen</text>`
    + `<text x="${W - 4}" y="${H - 4}" fill="var(--muted)" font-size="10" text-anchor="end">heute</text>`
    + `</svg>`;
}

/* ---------- Nacht-Modus ---------- */
const night = { active: false, wake: null, snoozes: 0, timer: null, sound: null, ctx: null, lock: null, wasHidden: false, ringing: false };

function nextPlan() {
  const now = Date.now();
  const future = state.plans.filter((p) => !p.rated && new Date(p.wake).getTime() > now);
  return future.sort((a, b) => new Date(a.wake) - new Date(b.wake))[0] || null;
}

function renderNightInfo() {
  const p = nextPlan();
  $('#night-info').textContent = p
    ? `Nächste Weckzeit: ${formatHHMM(new Date(p.wake))} · Sonnenaufgang ab ${formatHHMM(addMinutes(new Date(p.wake), -state.settings.windowMin))}`
    : 'Erst unter „Planen“ eine Weckzeit wählen.';
  $('#night-start').disabled = !p;
  $('#night-hint').textContent = IOS
    ? 'Die App muss dafür offen bleiben. Der iPhone-Wecker aus „Wecker stellen“ bleibt als Sicherung bestehen.'
    : 'Auf diesem Gerät weckt nur der Nacht-Modus: Fenster offen lassen und Lautsprecher anlassen.';
}

function nightBanner(text) {
  const b = $('#night-banner');
  b.textContent = text;
  b.hidden = false;
}
const BG_TEXT = IOS
  ? 'App war im Hintergrund – nur der iPhone-Wecker klingelt sicher.'
  : 'App war im Hintergrund – bitte offen lassen, damit der Wecker klingelt.';

function persistNight() {
  try {
    storage.setItem(NIGHT_KEY, JSON.stringify({ active: night.active, wake: night.wake?.toISOString(), snoozes: night.snoozes }));
  } catch { /* egal */ }
}

async function requestWakeLock() {
  const fail = () => nightBanner(IOS
    ? 'Bildschirm bleibt evtl. nicht an – stell „Automatische Sperre“ auf „Nie“, sonst klingelt nur der iPhone-Wecker.'
    : 'Bildschirm bleibt evtl. nicht an – Energiespar-Einstellungen prüfen.');
  if (!('wakeLock' in navigator)) { fail(); return; }
  try {
    night.lock = await navigator.wakeLock.request('screen');
    night.lock.addEventListener('release', () => {
      if (night.active && !document.hidden) requestWakeLock();
    });
  } catch {
    fail();
  }
}

function startNight(resume = null) {
  const p = resume ? null : nextPlan();
  if (!resume && !p) { showView('night'); toast('Keine Weckzeit in der Zukunft – bitte unter „Planen“ wählen.'); return; }
  // iOS: Ton soll auch bei Stummschalter spielen.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* egal */ }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (Ctx) {
    night.ctx = night.ctx || new Ctx();
    unlockAudio(night.ctx);
    night.sound = createAlarmSound(night.ctx);
  }
  Object.assign(night, {
    active: true,
    wake: resume ? new Date(resume.wake) : new Date(p.wake),
    snoozes: resume ? resume.snoozes || 0 : 0,
    wasHidden: false,
    ringing: false,
  });
  persistNight();
  $('#night').hidden = false;
  $('#night-banner').hidden = true;
  $('#night-alarm').hidden = true;
  document.documentElement.requestFullscreen?.().catch(() => {});
  requestWakeLock();
  tickNight();
  night.timer = setInterval(tickNight, 1000);
}

function tickNight() {
  if (!night.active) return;
  const now = new Date();
  const { phase, progress } = nightPhase(now, night.wake, state.settings.windowMin);
  const el = $('#night');
  el.style.backgroundColor = sunriseColor(progress);
  el.classList.toggle('bright', progress > 0.55);
  $('#night-clock').textContent = formatHHMM(now);
  const left = state.settings.maxSnooze - night.snoozes;
  if (phase === 'alarm') {
    $('#night-sub').textContent = 'Guten Morgen';
    $('#night-alarm').hidden = false;
    $('#night-snooze').hidden = left <= 0;
    $('#night-snooze').textContent = `Schlummern (${state.settings.snoozeMin} min)`;
    if (!night.ringing) {
      night.ringing = true;
      night.sound?.start(night.snoozes > 0 ? 20 : 180);
    }
  } else {
    $('#night-alarm').hidden = true;
    $('#night-sub').textContent = phase === 'sunrise'
      ? `Sonnenaufgang · Wecker ${formatHHMM(night.wake)}`
      : `Wecker ${formatHHMM(night.wake)}`;
  }
}

function stopNight() {
  night.active = false;
  persistNight();
  clearInterval(night.timer);
  night.sound?.stop();
  night.ringing = false;
  night.lock?.release?.().catch(() => {});
  night.lock = null;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  $('#night').hidden = true;
  renderNightInfo();
}

$('#night-start').addEventListener('click', () => startNight());
$('#night-snooze').addEventListener('click', () => {
  if (night.snoozes >= state.settings.maxSnooze) return;
  night.snoozes++;
  night.sound?.stop();
  night.ringing = false;
  night.wake = addMinutes(new Date(), state.settings.snoozeMin);
  persistNight();
  tickNight();
});
$('#night-off').addEventListener('click', () => {
  stopNight();
  showView('plan');
  checkCheckin();
});

// Beenden nur durch 1 Sekunde gedrückt halten.
(() => {
  const btn = $('#night-exit');
  let t = null;
  const start = (e) => {
    e.preventDefault();
    btn.classList.add('holding');
    t = setTimeout(() => { btn.classList.remove('holding'); stopNight(); }, 1000);
  };
  const cancel = () => { clearTimeout(t); btn.classList.remove('holding'); };
  btn.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, cancel));
})();

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (night.active) night.wasHidden = true;
    return;
  }
  if (night.active) {
    if (night.wasHidden) nightBanner(BG_TEXT);
    requestWakeLock();
    if (night.ctx) ensureRunning(night.ctx);
    tickNight();
  } else {
    renderPlan();
    checkCheckin();
  }
});

/* ---------- Einstellungen ---------- */
const form = $('#settings-form');
function renderSettings() {
  const s = state.settings;
  form.goalH.value = s.goalMin / 60;
  form.windowMin.value = s.windowMin;
  form.snoozeMin.value = s.snoozeMin;
  form.maxSnooze.value = s.maxSnooze;
  form.shortcutName.value = s.shortcutName;
  form.latencyMin.value = s.latencyMin;
  form.cycleMin.value = s.cycleMin;
  $('#guide-name').textContent = s.shortcutName;
}

const num = (v, lo, hi, fallback) => {
  const x = Number(v);
  return v === '' || !Number.isFinite(x) ? fallback : Math.min(hi, Math.max(lo, x));
};
form.addEventListener('change', () => {
  const s = state.settings;
  state = {
    ...state,
    settings: {
      ...s,
      goalMin: Math.round(num(form.goalH.value, 4, 12, s.goalMin / 60) * 60),
      windowMin: Math.round(num(form.windowMin.value, 0, 60, s.windowMin)),
      snoozeMin: Math.round(num(form.snoozeMin.value, 1, 30, s.snoozeMin)),
      maxSnooze: Math.round(num(form.maxSnooze.value, 0, 5, s.maxSnooze)),
      shortcutName: form.shortcutName.value.trim() || s.shortcutName,
      latencyMin: Math.round(num(form.latencyMin.value, 0, 90, s.latencyMin)),
      cycleMin: Math.round(num(form.cycleMin.value, 80, 110, s.cycleMin) * 10) / 10,
    },
  };
  save();
  renderSettings();
  toast('Gespeichert', 1500);
});
form.addEventListener('submit', (e) => e.preventDefault());

$('#export').addEventListener('click', () => {
  const blob = new Blob([store.exportJson(state)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `wecker-sicherung-${localDate(new Date())}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#import').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const msg = $('#import-msg');
  try {
    state = store.importJson(await file.text());
    msg.textContent = `Sicherung geladen: ${state.entries.length} Nächte.`;
    renderSettings();
  } catch (err) {
    msg.textContent = err.message;
  }
});

/* ---------- Fortsetzen nach Neuladen ---------- */
function checkResume() {
  let saved = null;
  try { saved = JSON.parse(storage.getItem(NIGHT_KEY)); } catch { /* egal */ }
  if (!shouldOfferResume(saved, new Date())) return;
  $('#resume-sub').textContent = `Wecker ${formatHHMM(new Date(saved.wake))}. Tippe auf „Fortsetzen“, damit Licht und Ton wieder laufen.`;
  $('#resume').hidden = false;
  $('#resume-go').onclick = () => { $('#resume').hidden = true; startNight(saved); };
  $('#resume-stop').onclick = () => {
    $('#resume').hidden = true;
    night.active = false;
    persistNight();
    checkCheckin();
  };
}

/* ---------- Start ---------- */
// Auf dem iPhone würde der Nacht-Modus ohne Kurzbefehl keinen sicheren Wecker stellen.
$('#plan-night').hidden = IOS;
checkResume();
initLatest();
renderPlan();
if ($('#resume').hidden) checkCheckin();
setInterval(() => { if ($('#resume').hidden) checkCheckin(); }, 60_000);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
