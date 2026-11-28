// Oberfläche: verbindet die Logik-Module mit der Seite.
import { parseHHMM, formatHHMM, suggestWakeTimes, suggestBedtimes, addMinutes } from './sleep.js';
import { LATENCY_PRESETS } from './learn.js';
import { summary, localDate } from './stats.js';
import { createStore, addPlan, pendingCheckin, recordCheckin, shouldJumpToCheckin } from './store.js';
import { shortcutUrl } from './shortcut.js';
import { nightPhase, sunriseColor, shouldOfferResume } from './night.js';
import { createAlarmSound, unlockAudio, ensureRunning } from './audio.js';
import { isAppleMobile } from './platform.js';
import { tipForToday } from './tips.js';
import { energyPhases, energyCurve, idealBedtime, wakeTarget, todaysWake } from './energy.js';
import { TAGS, tagImpact } from './notes.js';
import { dialSvg } from './dial.js';
import { generateSound, encodeWav } from './sounds.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

let storage;
let storageOk = true;
try {
  localStorage.setItem('wecker.probe', '1');
  storage = localStorage;
} catch {
  storageOk = false;
  const m = new Map();
  storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
}
const store = createStore(storage);
const IOS = isAppleMobile(navigator);
const NIGHT_KEY = 'wecker.night';
let state = store.load();
const save = () => store.save(state);

const DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const DAYS_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

const fmtDur = (min) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};

function toast(text, ms = 3200) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), ms);
}

/* ---------- Navigation ---------- */
const TITLES = { today: null, alarm: 'Wecker', sleep: 'Einschlafen', stats: 'Statistik', settings: 'Einstellungen' };
let currentView = 'today';

function greeting(now) {
  const h = now.getHours();
  if (h < 5) return 'Gute Nacht';
  if (h < 11) return 'Guten Morgen';
  if (h < 17) return 'Hallo';
  if (h < 22) return 'Guten Abend';
  return 'Gute Nacht';
}

function renderHeader() {
  const now = new Date();
  $('#top-sub').textContent = `${DAYS_LONG[now.getDay()]}, ${now.getDate()}. ${MONTHS[now.getMonth()]}`;
  $('#top-title').textContent = TITLES[currentView] || greeting(now);
  $('#settings-btn').classList.toggle('on', currentView === 'settings');
  $('#settings-btn').setAttribute('aria-label', currentView === 'settings' ? 'Einstellungen schließen' : 'Einstellungen');
}

function showView(name) {
  currentView = name;
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${name}`));
  $$('.tabs button').forEach((b) => {
    const on = b.dataset.view === name;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  renderHeader();
  ({ today: renderToday, alarm: renderAlarm, sleep: renderSleep, stats: renderStats, settings: renderSettings })[name]?.();
  window.scrollTo(0, 0);
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));
$$('[data-go]').forEach((b) => b.addEventListener('click', () => showView(b.dataset.go)));
let lastTab = 'today';
$('#settings-btn').addEventListener('click', () => {
  if (currentView === 'settings') showView(lastTab);
  else { lastTab = currentView; showView('settings'); }
});

/* ---------- Heute ---------- */
function tomorrowWake(now) {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return parseHHMM(wakeTarget(state, tomorrow), new Date(midnight.getTime() - 1));
}

function currentSummary(now = new Date()) {
  return summary(state.entries, now, state.settings.goalMin, state.debtResetAt);
}

const PHASES = [
  ['inertia', 'Morgen-Tief', 'var(--night)', 'Schlafträgheit: Tageslicht und etwas Bewegung machen dich schneller wach.'],
  ['morningPeak', 'Vormittags-Hoch', 'var(--accent)', 'Vormittags-Hoch: gute Zeit für Aufgaben, die Konzentration brauchen.'],
  ['dip', 'Mittagstief', 'var(--night)', 'Mittagstief: ein kurzer Spaziergang hilft, ein Nickerchen höchstens 20 Minuten.'],
  ['eveningPeak', 'Abend-Hoch', 'var(--accent)', 'Abend-Hoch: Viele werden jetzt noch einmal wach – das ist normal.'],
  ['bedWindow', 'Bett-Fenster', 'var(--good)', 'Bett-Fenster: Jetzt fällt das Einschlafen am leichtesten.'],
];

function nowText(phases, now, wake) {
  if (now < wake) return 'Noch vor dem Aufwachen.';
  for (const [key, , , text] of PHASES) {
    if (now >= phases[key].start && now < phases[key].end) return text;
  }
  if (now >= phases.bedWindow.end) return 'Eigentlich Schlafenszeit – plane deinen Wecker.';
  if (now >= addMinutes(phases.bedWindow.start, -60)) return 'Zeit zum Runterfahren: Licht dimmen, Bildschirme weglegen.';
  if (now < phases.morningPeak.start) return 'Du wirst gerade wacher.';
  return 'Stabile Energie.';
}

function energySvg(curve, phases, now) {
  const W = 320, H = 120, top = 8, bottom = 20;
  const t0 = curve[0].t.getTime();
  const t1 = curve[curve.length - 1].t.getTime();
  const x = (t) => ((t - t0) / (t1 - t0)) * W;
  const y = (e) => top + (1 - e) * (H - top - bottom);
  const pts = curve.map((p) => `${x(p.t.getTime()).toFixed(1)},${y(p.e).toFixed(1)}`);
  const line = `M ${pts.join(' L ')}`;
  const area = `${line} L ${W},${H - bottom} L 0,${H - bottom} Z`;
  const band = (ph) => `<rect class="band" x="${x(ph.start.getTime()).toFixed(1)}" y="${top}" width="${(x(ph.end.getTime()) - x(ph.start.getTime())).toFixed(1)}" height="${H - top - bottom}" rx="4"/>`;
  const labels = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const t = new Date(t0 + f * (t1 - t0));
    const anchor = f === 0 ? 'start' : f === 1 ? 'end' : 'middle';
    return `<text x="${(f * W).toFixed(1)}" y="${H - 4}" text-anchor="${anchor}">${formatHHMM(t)}</text>`;
  }).join('');
  let nowMark = '';
  const tn = now.getTime();
  if (tn >= t0 && tn <= t1) {
    const nx = x(tn);
    const i = Math.round(((tn - t0) / (t1 - t0)) * (curve.length - 1));
    nowMark = `<line class="now" x1="${nx.toFixed(1)}" x2="${nx.toFixed(1)}" y1="${top}" y2="${H - bottom}"/>`
      + `<circle class="now-dot" cx="${nx.toFixed(1)}" cy="${y(curve[i].e).toFixed(1)}" r="5"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Geschätzte Energie über den Tag">`
    + `<defs><linearGradient id="eg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f4a259" stop-opacity="0.35"/><stop offset="1" stop-color="#f4a259" stop-opacity="0"/></linearGradient></defs>`
    + band(phases.inertia) + band(phases.dip)
    + `<path class="area" d="${area}"/><path class="curve" d="${line}"/>`
    + nowMark + labels + `</svg>`;
}

function renderToday() {
  const now = new Date();
  const s = state.settings;
  const wake = todaysWake(state, now);
  const tmw = tomorrowWake(now);
  const bed = idealBedtime({ wake: tmw, goalMin: s.goalMin, cycleMin: s.cycleMin, latencyMin: s.latencyMin });
  const sum = currentSummary(now);
  const phases = energyPhases({ wake, bedtime: bed });
  const curve = energyCurve({ wake, bedtime: bed, debtMin: sum.debt7Min });

  $('#energy-chart').innerHTML = energySvg(curve, phases, now);
  $('#energy-now').textContent = nowText(phases, now, wake);
  $('#phase-list').replaceChildren(...PHASES.map(([key, name, color]) => {
    const ph = phases[key];
    const li = document.createElement('li');
    if (now >= ph.start && now < ph.end) li.className = 'current';
    else if (now >= ph.end) li.className = 'past';
    li.innerHTML = `<i style="background:${color}"></i><span></span><span class="t">${formatHHMM(ph.start)}–${formatHHMM(ph.end)}</span>`;
    li.children[1].textContent = name;
    return li;
  }));

  $('#t-debt').textContent = sum.debt7Min ? fmtDur(sum.debt7Min) : 'keine';
  $('#t-debt-sub').textContent = state.entries.length ? 'letzte 7 Tage' : 'noch keine Daten';
  $('#t-bed').textContent = formatHHMM(bed);
  const cycles = Math.max(1, Math.round(s.goalMin / s.cycleMin));
  $('#t-bed-sub').textContent = `${cycles} Zyklen bis ${formatHHMM(tmw)}`;

  const p = nextPlan();
  $('#na-label').textContent = p ? 'Nächster Wecker' : 'Noch kein Wecker';
  $('#na-time').textContent = p ? formatHHMM(new Date(p.wake)) : 'Jetzt planen';

  renderTip();
  renderCheckin();
}

function renderTip() {
  const t = tipForToday(localDate(new Date()), state.lastTipDate);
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

/* ---------- Morgen-Rückmeldung (Karte auf „Heute“) ---------- */
let ciPlan = null;
let ciRating = null;
let ciLatency = LATENCY_PRESETS.normal;
let ciTags = new Set();
let ciDismissed = null;
let ciJumpedFor = null;

$('#ci-tags').replaceChildren(...TAGS.map((t) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.tag = t.id;
  b.textContent = t.label;
  b.addEventListener('click', () => {
    if (ciTags.has(t.id)) ciTags.delete(t.id); else ciTags.add(t.id);
    b.classList.toggle('sel', ciTags.has(t.id));
  });
  return b;
}));

function renderCheckin() {
  const card = $('#checkin');
  if (night.active) { card.hidden = true; return; }
  const p = pendingCheckin(state, new Date());
  if (!p || ciDismissed === p.id) { card.hidden = true; ciPlan = null; return; }
  ciJumpedFor = p.id; // Karte wurde gezeigt: nicht später erneut nach Heute springen.
  if (ciPlan?.id === p.id && !card.hidden) return;
  ciPlan = p;
  ciRating = null;
  ciLatency = LATENCY_PRESETS.normal;
  ciTags = new Set();
  $$('#ci-rating button').forEach((b) => b.classList.remove('sel'));
  $$('#ci-latency button').forEach((b) => b.classList.toggle('sel', b.dataset.l === 'normal'));
  $$('#ci-tags button').forEach((b) => b.classList.remove('sel'));
  $('#ci-min').value = '';
  $('#ci-error').textContent = '';
  $('#ci-wake').textContent = `Wecker ${formatHHMM(new Date(p.wake))}`;
  $('#ci-lat-q').textContent = `Wie lange nach ${formatHHMM(new Date(p.bedtime))} Uhr bist du eingeschlafen?`;
  card.hidden = false;
}

function checkCheckin() {
  const p = pendingCheckin(state, new Date());
  if (currentView === 'today') {
    renderCheckin();
  } else if (!night.active && $('#resume').hidden && ciDismissed !== p?.id && shouldJumpToCheckin(p, ciJumpedFor)) {
    ciJumpedFor = p.id;
    showView('today');
  }
}

$$('#ci-rating button').forEach((b) => b.addEventListener('click', () => {
  ciRating = Number(b.dataset.r);
  $$('#ci-rating button').forEach((x) => x.classList.toggle('sel', x === b));
  $('#ci-error').textContent = '';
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
  ciDismissed = ciPlan?.id;
  $('#checkin').hidden = true;
});
$('#ci-save').addEventListener('click', () => {
  if (!ciPlan) return;
  if (!ciRating) { $('#ci-error').textContent = 'Wähle zuerst, wie fit du dich fühlst.'; return; }
  state = recordCheckin(state, ciPlan.id, { rating: ciRating, latencyMin: ciLatency, tags: [...ciTags] }, new Date());
  save();
  $('#checkin').hidden = true;
  ciPlan = null;
  toast(`Gespeichert. Gelernt: Einschlafen ≈ ${state.settings.latencyMin} min · Zyklus ≈ ${state.settings.cycleMin} min`);
  renderToday();
});

/* ---------- Wecker ---------- */
let bedMode = 'now';
let selected = 0;
let current = null;
let latestTouched = false;

function initLatest() {
  if (latestTouched) return;
  const now = new Date();
  const guess = parseHHMM('07:00', now);
  $('#latest').value = wakeTarget(state, guess);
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

function renderAlarm() {
  current = computePlan();
  const s = state.settings;
  renderWeek();
  if (!current) return;
  if (selected >= current.options.length) selected = 0;
  const opt = current.options[selected];
  const sub = opt.tooShort ? `${fmtDur(opt.sleepMin)} Schlaf` : `${opt.cycles} Zyklen · ${fmtDur(opt.sleepMin)}`;
  $('#dial').innerHTML = dialSvg({
    bedtime: current.bedtime, wake: opt.wake, cycles: opt.cycles, cycleMin: s.cycleMin, latencyMin: s.latencyMin,
    label: formatHHMM(opt.wake), sub,
  });
  $('#too-short').hidden = !opt.tooShort;
  const alts = $('#alts');
  alts.replaceChildren();
  if (current.options.length > 1) {
    current.options.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = i === selected ? 'sel' : '';
      b.innerHTML = `${formatHHMM(o.wake)}<small>${o.cycles} Zyklen</small>`;
      b.addEventListener('click', () => { selected = i; renderAlarm(); });
      alts.append(b);
    });
  }
  $('#learned').textContent = `Gelernt: Einschlafen ≈ ${s.latencyMin} min · Zyklus ≈ ${s.cycleMin} min`;
  $('#bedtime-list').replaceChildren(...suggestBedtimes({ wake: current.latest, latencyMin: s.latencyMin, cycleMin: s.cycleMin }).map((b) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>${formatHHMM(b.bedtime)}</b><span>${b.cycles} Zyklen · ${fmtDur(b.sleepMin)}</span>`;
    return li;
  }));
}

$('#latest').addEventListener('input', () => { latestTouched = true; selected = 0; renderAlarm(); });
$('#bedtime').addEventListener('input', () => { selected = 0; renderAlarm(); });
$$('.seg button').forEach((b) => b.addEventListener('click', () => {
  bedMode = b.dataset.bed;
  $$('.seg button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  $('#bed-field').hidden = bedMode !== 'time';
  selected = 0;
  renderAlarm();
}));

function savePlan() {
  renderAlarm();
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

// Wochenplan
let weekSel = null;
function renderWeek() {
  const today = new Date().getDay();
  const order = [1, 2, 3, 4, 5, 6, 0];
  $('#week').replaceChildren(...order.map((wd) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = [wd === today ? 'today' : '', wd === weekSel ? 'sel' : ''].join(' ').trim();
    const t = state.weekPlan[wd];
    b.innerHTML = `<span>${DAYS[wd]}</span><b>${t || '–'}</b>`;
    b.setAttribute('aria-label', `${DAYS_LONG[wd]}: ${t || 'kein fester Wecker'}`);
    b.addEventListener('click', () => {
      weekSel = wd;
      $('#week-edit').hidden = false;
      $('#week-edit-label').textContent = DAYS_LONG[wd];
      $('#week-time').value = state.weekPlan[wd] || state.lastWakeByWeekday[wd] || '07:00';
      renderWeek();
    });
    return b;
  }));
}
function setWeek(value) {
  if (weekSel === null) return;
  const weekPlan = { ...state.weekPlan };
  if (value) weekPlan[weekSel] = value; else delete weekPlan[weekSel];
  state = { ...state, weekPlan };
  save();
  weekSel = null;
  $('#week-edit').hidden = true;
  latestTouched = false;
  initLatest();
  renderAlarm();
}
$('#week-save').addEventListener('click', () => setWeek($('#week-time').value));
$('#week-clear').addEventListener('click', () => setWeek(null));

// Bei "Jetzt" läuft die Zeit mit.
setInterval(() => {
  if (document.hidden) return;
  if (currentView === 'alarm' && bedMode === 'now') renderAlarm();
  if (currentView === 'today') { renderHeader(); renderToday(); }
}, 30_000);

/* ---------- Einschlafen: Geräusche ---------- */
const player = $('#sound-player');
const soundUrls = {};
let soundType = null;
let soundTimer = null;
let soundEnd = 0;

function soundUrl(type) {
  if (!soundUrls[type]) {
    const rate = 22050;
    const wav = encodeWav(generateSound(type, 24, rate, 7), rate);
    soundUrls[type] = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
  }
  return soundUrls[type];
}

function stopSound() {
  player.pause();
  soundType = null;
  clearInterval(soundTimer);
  renderSoundState();
}

async function playSound(type) {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* egal */ }
  player.src = soundUrl(type);
  soundType = type;
  soundEnd = Date.now() + Number($('#timer').value) * 60000;
  clearInterval(soundTimer);
  soundTimer = setInterval(() => {
    if (Date.now() >= soundEnd) stopSound(); else renderSoundState();
  }, 15_000);
  try {
    await player.play();
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: `Wecker – ${type[0].toUpperCase()}${type.slice(1)}` });
  } catch {
    soundType = null;
    toast('Wiedergabe wurde vom Browser blockiert. Bitte noch einmal tippen.');
  }
  renderSoundState();
}

function renderSoundState() {
  $$('.sound').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sound === soundType)));
  $('#sound-status').textContent = soundType ? `läuft noch ${Math.max(1, Math.round((soundEnd - Date.now()) / 60000))} min` : '';
}

$$('.sound').forEach((b) => b.addEventListener('click', () => {
  if (soundType === b.dataset.sound) stopSound(); else playSound(b.dataset.sound);
}));
$('#timer').addEventListener('input', () => {
  $('#timer-label').textContent = `${$('#timer').value} min`;
  if (soundType) { soundEnd = Date.now() + Number($('#timer').value) * 60000; renderSoundState(); }
});

/* ---------- Einschlafen: Atemübung ---------- */
let breath = null;
function stopBreath() {
  clearTimeout(breath?.t);
  breath = null;
  $('#breathe-circle').className = 'breathe-circle';
  $('#breathe-text').textContent = 'Bereit';
  $('#breathe-btn').textContent = '5 Minuten starten';
}
function breathStep(inhale) {
  if (!breath) return;
  if (Date.now() >= breath.end) { stopBreath(); $('#breathe-text').textContent = 'Gut gemacht'; return; }
  $('#breathe-circle').className = `breathe-circle ${inhale ? 'in' : 'out'}`;
  $('#breathe-text').textContent = inhale ? 'Einatmen' : 'Ausatmen';
  breath.t = setTimeout(() => breathStep(!inhale), inhale ? 4000 : 6000);
}
$('#breathe-btn').addEventListener('click', () => {
  if (breath) { stopBreath(); return; }
  breath = { end: Date.now() + 5 * 60000, t: null };
  $('#breathe-btn').textContent = 'Beenden';
  breathStep(true);
});

function renderSleep() {
  renderNightInfo();
  renderSoundState();
}

/* ---------- Statistik ---------- */
function renderStats() {
  const s = currentSummary();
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

  const impact = tagImpact(state.entries);
  $('#impact-empty').hidden = impact.length > 0;
  $('#impact').replaceChildren(...impact.map((it) => {
    const li = document.createElement('li');
    const cls = it.delta >= 0 ? 'pos' : 'neg';
    const w = Math.min(50, Math.abs(it.delta) * 12.5);
    const color = it.delta >= 0 ? 'var(--good)' : 'var(--bad)';
    const pos = it.delta >= 0 ? 'left:50%' : `left:${50 - w}%`;
    li.innerHTML = `<span></span><b class="${cls}">${it.delta > 0 ? '+' : ''}${it.delta.toFixed(1).replace('.', ',')} Fitness</b>`
      + `<span class="bar"><i style="${pos};width:${w}%;background:${color}"></i></span>`;
    li.firstChild.textContent = `${it.label} (${it.n} Nächte)`;
    return li;
  }));
}

$('#debt-reset').addEventListener('click', () => {
  state = { ...state, debtResetAt: new Date().toISOString() };
  save();
  toast('Schlafschuld zurückgesetzt');
  renderStats();
});

function chartSvg(series, goalMin) {
  const W = 320, H = 150, pad = 18, top = 10;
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
    return `<rect x="${(x + 1).toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(H - pad - yy).toFixed(1)}" rx="3" fill="${color(p.rating)}" fill-opacity="0.8"><title>${p.date}: ${fmtDur(p.sleepMin)}, Fitness ${p.rating}</title></rect>`;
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
    ? `Nächster Wecker: ${formatHHMM(new Date(p.wake))} · Sonnenaufgang ab ${formatHHMM(addMinutes(new Date(p.wake), -state.settings.windowMin))}`
    : 'Wähle zuerst unter „Wecker“ eine Weckzeit.';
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
  if (!resume && !p) { showView('alarm'); toast('Keine Weckzeit in der Zukunft – bitte zuerst planen.'); return; }
  if (soundType) stopSound();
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
  showView('today');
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
    initLatest();
    renderHeader();
    if (currentView === 'today') renderToday();
    if (currentView === 'alarm') renderAlarm();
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
    latestTouched = false;
    initLatest();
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
showView('today');
if (!storageOk) toast('Speichern ist in diesem Browser blockiert – Daten gehen beim Schließen verloren.', 6000);
setInterval(() => { if ($('#resume').hidden) checkCheckin(); }, 60_000);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
