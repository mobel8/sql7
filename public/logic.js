// logic.js — SQL7 : logique pure partagée serveur/client (état, SRS, maîtrise).
export const APP_VERSION = '1.0.0';

/* ============================== Dates locales ============================== */
export function dateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function parseKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function todayKey(now = new Date()) { return dateKey(now); }
export function addDays(k, n) {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export function diffDays(a, b) { return Math.round((parseKey(a) - parseKey(b)) / 86400000); }

/* ============================== État ============================== */
export function defaultState() {
  return {
    version: 1,
    rev: 0,
    onboarded: false,
    settings: { name: '', theme: 'dark', accent: 'bleu' },
    plan: null,                 // { startDay: 'YYYY-MM-DD' }
    lecons: {},                 // { moduleId: { luAt } }
    quiz: {},                   // { cardId: { reps, due, ok, ko, last } }
    exos: {},                   // { exoId: { statut: 'reussi'|'echoue', essais, reussiAt, solutionVue, code } }
    feynman: {},                // { moduleId: { texte, ts } }
    exam: null,                 // { score, total, parExo: {id: ok}, ts, dureeMs }
    lab: { code: '' },
  };
}

function bad(msg) { const e = new Error('op invalide : ' + msg); e.badOp = true; return e; }
function req(c, m) { if (!c) throw bad(m); }
const isStr = (v) => typeof v === 'string';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isKey = (v) => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);

/* ============================== Réducteur ============================== */
// Intervalle SRS après une bonne réponse, selon le nombre de succès d'affilée.
const SRS_STEPS = [1, 2, 4, 7];

export function reduce(state, op) {
  req(op && typeof op === 'object' && isStr(op.type), 'op sans type');
  const s = { ...state, rev: state.rev + 1 };
  switch (op.type) {
    case 'onboard.complete': {
      req(isStr(op.name) && op.name.length <= 40, 'nom invalide');
      req(isKey(op.today), 'jour manquant');
      s.settings = { ...s.settings, name: op.name.trim() };
      s.onboarded = true;
      s.plan = { startDay: op.today };
      return s;
    }
    case 'plan.restart': {
      req(isKey(op.today), 'jour manquant');
      s.plan = { startDay: op.today };
      return s;
    }
    case 'settings.update': {
      const p = op.patch || {};
      const next = { ...s.settings };
      if ('name' in p) { req(isStr(p.name) && p.name.length <= 40, 'nom invalide'); next.name = p.name.trim(); }
      if ('theme' in p) { req(['dark', 'light', 'auto'].includes(p.theme), 'thème invalide'); next.theme = p.theme; }
      if ('accent' in p) { req(['violet', 'bleu', 'cyan', 'vert', 'ambre', 'rose'].includes(p.accent), 'accent invalide'); next.accent = p.accent; }
      s.settings = next;
      return s;
    }
    case 'lecon.lue': {
      req(isStr(op.moduleId), 'module manquant');
      req(isNum(op.ts), 'ts manquant');
      s.lecons = { ...s.lecons, [op.moduleId]: { luAt: op.ts } };
      return s;
    }
    case 'quiz.answer': {
      req(isStr(op.cardId), 'carte manquante');
      req(typeof op.correct === 'boolean', 'résultat manquant');
      req(isKey(op.today), 'jour manquant');
      const prev = s.quiz[op.cardId] || { reps: 0, due: op.today, ok: 0, ko: 0, last: null };
      let next;
      if (op.correct) {
        const step = SRS_STEPS[Math.min(prev.reps, SRS_STEPS.length - 1)];
        next = { reps: prev.reps + 1, due: addDays(op.today, step), ok: prev.ok + 1, ko: prev.ko, last: 'ok' };
      } else {
        next = { reps: 0, due: addDays(op.today, 1), ok: prev.ok, ko: prev.ko + 1, last: 'ko' };
      }
      s.quiz = { ...s.quiz, [op.cardId]: next };
      return s;
    }
    case 'exo.attempt': {
      req(isStr(op.id), 'exercice manquant');
      req(typeof op.ok === 'boolean', 'résultat manquant');
      req(isNum(op.ts), 'ts manquant');
      const prev = s.exos[op.id] || { statut: null, essais: 0, reussiAt: null, solutionVue: false, code: '' };
      s.exos = {
        ...s.exos,
        [op.id]: {
          ...prev,
          statut: op.ok ? 'reussi' : (prev.statut === 'reussi' ? 'reussi' : 'echoue'),
          essais: prev.essais + 1,
          reussiAt: op.ok && !prev.reussiAt ? op.ts : prev.reussiAt,
          code: isStr(op.code) ? op.code.slice(0, 20000) : prev.code,
        },
      };
      return s;
    }
    case 'exo.solutionVue': {
      req(isStr(op.id), 'exercice manquant');
      const prev = s.exos[op.id] || { statut: null, essais: 0, reussiAt: null, solutionVue: false, code: '' };
      s.exos = { ...s.exos, [op.id]: { ...prev, solutionVue: true } };
      return s;
    }
    case 'exo.reset': {
      req(s.exos[op.id], 'exercice inconnu');
      const exos = { ...s.exos };
      delete exos[op.id];
      s.exos = exos;
      return s;
    }
    case 'feynman.save': {
      req(isStr(op.moduleId), 'module manquant');
      req(isStr(op.texte) && op.texte.length <= 4000, 'texte invalide');
      req(isNum(op.ts), 'ts manquant');
      s.feynman = { ...s.feynman, [op.moduleId]: { texte: op.texte, ts: op.ts } };
      return s;
    }
    case 'exam.submit': {
      req(isNum(op.score) && isNum(op.total) && op.total > 0, 'score invalide');
      req(op.parExo && typeof op.parExo === 'object', 'détail manquant');
      req(isNum(op.ts) && isNum(op.dureeMs), 'ts manquant');
      s.exam = { score: op.score, total: op.total, parExo: op.parExo, ts: op.ts, dureeMs: op.dureeMs };
      return s;
    }
    case 'exam.reset': {
      s.exam = null;
      return s;
    }
    case 'lab.save': {
      req(isStr(op.code) && op.code.length <= 20000, 'code invalide');
      s.lab = { code: op.code };
      return s;
    }
    default:
      throw bad('type inconnu « ' + op.type + ' »');
  }
}

/* ============================== Plan 7 jours ============================== */
export function jourRecommande(state, todayK) {
  if (!state.plan) return 1;
  const d = 1 + diffDays(todayK, state.plan.startDay);
  return Math.max(1, Math.min(7, d));
}

/* ============================== SRS / révisions ============================== */
// Cartes vues dont l'échéance est atteinte, plus anciennes d'abord.
export function cartesDues(state, allCards, todayK) {
  return allCards
    .filter((c) => state.quiz[c.id] && state.quiz[c.id].due <= todayK)
    .sort((a, b) => (state.quiz[a.id].due < state.quiz[b.id].due ? -1 : 1));
}
export function exosARefaire(state, allExos) {
  return allExos.filter((e) => state.exos[e.id] && state.exos[e.id].statut === 'echoue');
}

/* ============================== Maîtrise ============================== */
const POIDS_NIVEAU = { 2: 1, 3: 2, 4: 3 };

// Carte de maîtrise par notion : poids des exercices réussis / poids total.
export function maitriseParNotion(state, allExos) {
  const tot = {}, got = {};
  for (const e of allExos) {
    const w = POIDS_NIVEAU[e.niveau] || 1;
    for (const n of e.notions) {
      tot[n] = (tot[n] || 0) + w;
      if (state.exos[e.id] && state.exos[e.id].statut === 'reussi') got[n] = (got[n] || 0) + w;
    }
  }
  const out = {};
  for (const n of Object.keys(tot)) out[n] = { pct: (got[n] || 0) / tot[n], poidsTotal: tot[n], poidsAcquis: got[n] || 0 };
  return out;
}

export function maitriseGlobale(state, allExos) {
  let tot = 0, got = 0;
  for (const e of allExos) {
    const w = POIDS_NIVEAU[e.niveau] || 1;
    tot += w;
    if (state.exos[e.id] && state.exos[e.id].statut === 'reussi') got += w;
  }
  return tot ? got / tot : 0;
}

// Avancement d'un module : leçon lue (30 %) + exercices réussis (70 %).
export function avancementModule(state, module_, exosDuModule) {
  const lecon = state.lecons[module_.id] ? 1 : 0;
  if (!exosDuModule.length) return lecon;
  const done = exosDuModule.filter((e) => state.exos[e.id] && state.exos[e.id].statut === 'reussi').length;
  return 0.3 * lecon + 0.7 * (done / exosDuModule.length);
}

/* ============================== Verdict ============================== */
export function verdict(state, allExos) {
  if (!state.exam) return { code: 'pas_passe', label: 'Examen non passé' };
  const scorePct = state.exam.score / state.exam.total;
  const maitrise = maitriseGlobale(state, allExos);
  if (scorePct >= 0.8 && maitrise >= 0.65) return { code: 'senior', label: 'Niveau senior validé', scorePct, maitrise };
  if (scorePct >= 0.6) return { code: 'proche', label: 'Presque senior : consolide les notions faibles', scorePct, maitrise };
  return { code: 'encore', label: 'Continue : refais les exercices ratés puis retente', scorePct, maitrise };
}

/* ============================== Formats ============================== */
export function fmtDuration(ms) {
  const s = Math.round(ms / 1000);
  if (s < 60) return s + ' s';
  const m = Math.round(s / 60);
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60), rm = m % 60;
  return rm ? h + ' h ' + String(rm).padStart(2, '0') : h + ' h';
}
export function plur(n, one, many) { return n + ' ' + (n > 1 ? (many || one + 's') : one); }
