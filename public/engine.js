// engine.js — exécution SQL (sql.js/WASM) + validation d'exercices.
// Agnostique : le navigateur ET le harnais Node fournissent initSqlJs + loadDataset.

export function createEngine({ initSqlJs, locateFile, loadDataset }) {
  let SQL = null;
  const datasets = {};

  async function ready() {
    if (!SQL) SQL = await initSqlJs({ locateFile });
    return true;
  }

  async function getDataset(name) {
    if (!datasets[name]) datasets[name] = await loadDataset(name);
    return datasets[name];
  }

  async function freshDb(dataset, setup) {
    await ready();
    const db = new SQL.Database();
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(await getDataset(dataset));
    if (setup) db.exec(setup);
    return db;
  }

  // Exécute un script ; renvoie le DERNIER jeu de résultats (ou null si aucun SELECT).
  function exec(db, sql) {
    const t0 = Date.now();
    const res = db.exec(sql);
    const last = res.length ? res[res.length - 1] : null;
    return {
      cols: last ? last.columns : [],
      rows: last ? last.values : [],
      nbResultats: res.length,
      ms: Date.now() - t0,
    };
  }

  return { ready, freshDb, exec, getDataset, runExercise, runFree };

  /* ---------- validation ---------- */

  async function runFree(dataset, sql) {
    const db = await freshDb(dataset);
    try {
      const t0 = Date.now();
      const res = db.exec(sql);
      return {
        ok: true,
        resultats: res.map((r) => ({ cols: r.columns, rows: r.values })),
        ms: Date.now() - t0,
      };
    } catch (e) {
      return { ok: false, error: e.message };
    } finally {
      db.close();
    }
  }

  async function runExercise(ex, userSql) {
    const type = (ex.check && ex.check.type) || 'select';
    if (type === 'select') return runSelect(ex, userSql);
    if (type === 'script') return runScript(ex, userSql);
    if (type === 'plan') return runPlan(ex, userSql);
    throw new Error('type de check inconnu : ' + type);
  }

  async function runSelect(ex, userSql) {
    const orderMatters = !!(ex.check && ex.check.orderMatters);
    let db = await freshDb(ex.dataset, ex.setup);
    let got;
    try { got = exec(db, userSql); }
    catch (e) { db.close(); return { ok: false, error: e.message }; }
    db.close();

    db = await freshDb(ex.dataset, ex.setup);
    const want = exec(db, ex.solution);
    db.close();

    // sql.js omet les SELECT à zéro ligne : un résultat vide ressemble à « aucun résultat ».
    // Si la solution attend des colonnes, on compare quand même (0 ligne reçue = feedback clair).
    if (!got.cols.length && want.cols.length) {
      got = { cols: new Array(want.cols.length).fill('?'), rows: [], nbResultats: 0, ms: got.ms };
    }
    const cmp = compareResults(got, want, orderMatters);
    return { ...cmp, got, wantShape: { cols: want.cols.length, rows: want.rows.length }, ms: got.ms };
  }

  async function runScript(ex, userSql) {
    let db = await freshDb(ex.dataset, ex.setup);
    let got;
    try {
      db.exec(userSql);
      got = exec(db, ex.check.checkQuery);
    } catch (e) { db.close(); return { ok: false, error: e.message }; }
    db.close();

    db = await freshDb(ex.dataset, ex.setup);
    db.exec(ex.solution);
    const want = exec(db, ex.check.checkQuery);
    db.close();

    const cmp = compareResults(got, want, true);
    return { ...cmp, got, wantShape: { cols: want.cols.length, rows: want.rows.length }, script: true };
  }

  async function runPlan(ex, userSql) {
    const c = ex.check;
    let db = await freshDb(ex.dataset, ex.setup);
    let planText = '';
    let got = null;
    try {
      if (c.userIsQuery) {
        const plan = db.exec('EXPLAIN QUERY PLAN ' + userSql);
        planText = planToText(plan);
        got = exec(db, userSql);
      } else {
        db.exec(userSql); // le script de l'utilisateur (index, etc.)
        const plan = db.exec('EXPLAIN QUERY PLAN ' + c.query);
        planText = planToText(plan);
        got = exec(db, c.query);
      }
    } catch (e) { db.close(); return { ok: false, error: e.message }; }
    db.close();

    const problemes = [];
    if (c.mustMatch && !new RegExp(c.mustMatch).test(planText)) {
      problemes.push('Le plan devrait contenir « ' + c.mustMatch + ' » — il affiche : ' + planText);
    }
    if (c.mustNotMatch && new RegExp(c.mustNotMatch).test(planText)) {
      problemes.push('Le plan contient encore « ' + c.mustNotMatch + ' » : ' + planText);
    }

    let cmp = { ok: true };
    if (c.resultCompare) {
      const db2 = await freshDb(ex.dataset, ex.setup);
      const want = exec(db2, ex.solution);
      db2.close();
      cmp = compareResults(got, want, false);
      if (!cmp.ok) cmp.reason = 'Le résultat de ta requête diffère de l’attendu — ' + (cmp.reason || '');
    }

    const ok = cmp.ok && problemes.length === 0;
    return { ok, reason: [cmp.ok ? null : cmp.reason, ...problemes].filter(Boolean).join(' · ') || undefined, got, plan: planText };
  }
}

/* ============================== Comparaison ============================== */

function norm(v) {
  if (v === null || v === undefined) return '∅';
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return String(v);
    return String(Math.round(v * 1e6) / 1e6);
  }
  return String(v);
}
const rowKey = (row) => row.map(norm).join('');

export function compareResults(got, want, orderMatters) {
  if (got.cols.length !== want.cols.length) {
    return { ok: false, reason: want.cols.length + ' colonne(s) attendue(s), ' + got.cols.length + ' reçue(s).' };
  }
  if (got.rows.length !== want.rows.length) {
    return { ok: false, reason: want.rows.length + ' ligne(s) attendue(s), ' + got.rows.length + ' reçue(s).' };
  }
  const a = got.rows.map(rowKey);
  const b = want.rows.map(rowKey);
  const exactEqual = a.every((k, i) => k === b[i]);
  if (exactEqual) return { ok: true };
  const sortedEqual = [...a].sort().every((k, i) => k === [...b].sort()[i]);
  if (sortedEqual) {
    if (orderMatters) return { ok: false, reason: 'Bonnes valeurs mais mauvais ORDRE des lignes : relis le ORDER BY demandé.' };
    return { ok: true };
  }
  // localiser une différence pour le feedback (sans révéler la solution)
  const setB = new Set(b);
  let enTrop = 0;
  for (const k of a) if (!setB.has(k)) enTrop++;
  return {
    ok: false,
    reason: 'Valeurs différentes : ' + enTrop + ' ligne(s) de ton résultat ne correspondent pas à l’attendu (mêmes dimensions, contenu différent — vérifie filtres, arrondis et calculs).',
  };
}

function planToText(planRes) {
  if (!planRes.length) return '';
  const r = planRes[planRes.length - 1];
  const idxDetail = r.columns.indexOf('detail');
  return r.values.map((v) => v[idxDetail >= 0 ? idxDetail : v.length - 1]).join(' | ');
}
