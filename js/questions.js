'use strict';
// Question pools, picking, and the history of questions already seen on this device.

const QUESTIONS = [];
const questionPools = { adults: [], hard: [], classic: [], pop: [], mix: [] };
// Called by the files in questions/. Every question also joins "mix", and level 3 questions join "hard".
// "adults" plays its own questions together with the general ones in "classic".
function addQuestions(pool, list) {
  questionPools[pool] ??= [];
  for (const question of list) {
    const i = QUESTIONS.push(question) - 1;
    questionPools[pool].push(i);
    questionPools.mix.push(i);
    if (pool === 'classic') questionPools.adults.push(i);
    if (question.level === 3) questionPools.hard.push(i);
  }
}
function activePool() {
  return questionPools[$('pool8').value] || questionPools.adults;
}

// Seen questions are saved by an id made from their text, so the files can be reordered freely.
const SEEN_KEY = 'buzz_seen_ids',
  OLD_SEEN_KEY = 'buzz2026_seen_qs';
function questionId({ q }) {
  let h = 5381;
  for (let i = 0; i < q.length; i++) h = ((h * 33) ^ q.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
function loadSeen() {
  try {
    // Up to v15 positions in a fixed list were saved. Those questions have since been replaced, so start fresh.
    localStorage.removeItem(OLD_SEEN_KEY);
    const ids = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'));
    G.usedQ = new Set(QUESTIONS.flatMap((question, i) => (ids.has(questionId(question)) ? [i] : [])));
  } catch (e) {}
  updatePoolCounter();
}
function saveSeen() {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...G.usedQ].map(i => questionId(QUESTIONS[i]))));
  } catch (e) {}
  updatePoolCounter();
}
function resetSeen() {
  G.usedQ.clear();
  try {
    localStorage.removeItem(SEEN_KEY);
  } catch (e) {}
  updatePoolCounter();
  toast('♻️ Μηδενίστηκε το ιστορικό ερωτήσεων!');
}
function updatePoolCounter() {
  const el = $('pool-counter'),
    pool = activePool();
  if (el) el.textContent = pool.filter(i => G.usedQ.has(i)).length + '/' + pool.length + ' ερωτήσεις';
}

document.getElementById('pool8').onchange = updatePoolCounter;
// Picks an entry of questions/surveys.js or phrases.js that this device has not seen, until all have been used.
function pickSet(key, list, text) {
  let seen = [];
  try {
    seen = JSON.parse(localStorage.getItem('buzz_seen_' + key) || '[]');
  } catch (e) {}
  const id = x => questionId({ q: text(x) });
  let fresh = list.filter(x => !seen.includes(id(x)));
  if (!fresh.length) {
    fresh = list.filter(x => id(x) !== seen.at(-1));
    seen = [];
  }
  const pick = fresh[Math.floor(Math.random() * fresh.length)];
  try {
    localStorage.setItem('buzz_seen_' + key, JSON.stringify([...seen, id(pick)]));
  } catch (e) {}
  return pick;
}
function shuffled(n) {
  const order = [...Array(n).keys()];
  for (let k = n - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    [order[k], order[j]] = [order[j], order[k]];
  }
  return order;
}
// The entry lists the most popular answer first. rank[i] is the place of the answer on button i.
function pickSurvey() {
  const s = pickSet('surveys', SURVEY_SETS, x => x.q),
    rank = shuffled(s.answers.length);
  const shares = s.shares && rank.map(k => String(s.shares[k]).replace('.', ',') + (s.unit || '%'));
  return { cat: s.cat, q: s.q, a: rank.map(k => s.answers[k]), c: rank.indexOf(0), rank, shares, source: s.source };
}
function pickQ(levels) {
  const pool = activePool();
  let remaining = pool.filter(i => !G.usedQ.has(i));
  if (!remaining.length) {
    pool.forEach(i => G.usedQ.delete(i));
    remaining = pool;
  }
  const fitting = levels ? remaining.filter(i => levels.includes(QUESTIONS[i].level)) : [];
  if (fitting.length) remaining = fitting;
  const diff = remaining.filter(i => QUESTIONS[i].cat !== G.curQ?.cat);
  if (diff.length) remaining = diff;
  const idx = remaining[Math.floor(Math.random() * remaining.length)];
  G.usedQ.add(idx);
  saveSeen();
  const src = QUESTIONS[idx],
    order = shuffled(4);
  return { ...src, a: order.map(j => src.a[j]), c: order.indexOf(src.c) };
}
