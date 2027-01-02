'use strict';
// Small helpers used everywhere.

const $ = id => document.getElementById(id);
const small = matchMedia('(pointer:coarse),(max-width:900px)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function toast(text, cls = 'glass-panel text-white') {
  const wrap = document.getElementById('toast-wrap');
  const el = document.createElement('div');
  el.className = `toast-msg px-3.5 py-1 rounded-full text-xs font-extrabold shadow-xl ${cls}`;
  el.textContent = text;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
