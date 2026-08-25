/* Local progress persistence behind a tiny tolerant adapter. */

const KEY = 'shtus-crush-2';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const data = JSON.parse(raw);
    return typeof data === 'object' && data ? data : {};
  } catch { return {}; }
}

let state = load();
state.stars = state.stars || {};       // levelId -> 0..3
state.best = state.best || {};         // levelId -> best score
state.muted = !!state.muted;

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: play on */ }
}

export const save = {
  starsFor(id) { return state.stars[id] || 0; },
  bestFor(id) { return state.best[id] || 0; },
  get muted() { return state.muted; },
  set muted(m) { state.muted = m; persist(); },
  maxUnlocked(levelCount) {
    let max = 1;
    for (let i = 1; i <= levelCount; i++) if ((state.stars[i] || 0) > 0) max = Math.min(i + 1, levelCount);
    return max;
  },
  recordResult(id, stars, score) {
    state.stars[id] = Math.max(state.stars[id] || 0, stars);
    state.best[id] = Math.max(state.best[id] || 0, score);
    persist();
  },
  totalStars() { return Object.values(state.stars).reduce((a, b) => a + b, 0); },
};
