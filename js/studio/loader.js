'use strict';
// Opens the 3D studio after the page is usable. Until then, and on phones without 3D, portraits stand in
// (the "lite" class) and the game plays the same.

const wardrobe = {};
// What the rest of the game may call at any time. studio.js replaces the methods once it has loaded.
const Studio = {
  podiums: [],
  confetti: {},
  theme: 'normal',
  camMode: 'host',
  setCam(mode) {
    this.camMode = mode;
    this.since = performance.now();
  },
  syncPodiums(list) {
    this.wish = [...list];
  },
  preview() {},
  setPodiumStatus() {},
  react() {},
  spawnPopup() {},
};
document.body.classList.add('lite');

const stageUrl = file => (file.includes('?') ? file : file + freshStamp);
// A failed download can be asked for again.
const stageScripts = new Map();
function stageScript(file) {
  if (window.INLINE_ASSETS) return Promise.resolve();
  if (!stageScripts.has(file))
    stageScripts.set(
      file,
      new Promise((done, fail) => {
        const el = document.createElement('script');
        el.async = false;
        el.src = stageUrl(file);
        el.onload = done;
        el.onerror = () => {
          stageScripts.delete(file);
          el.remove();
          fail(Error('Could not load ' + file));
        };
        document.head.append(el);
      })
    );
  return stageScripts.get(file);
}
// Lets the page answer taps between heavy steps.
const breathe = () => new Promise(r => setTimeout(r, 0));
// Safe to call often: it opens once, and tries again after a failed download.
function openStudio() {
  return (Studio.opening ??= raiseCurtain().catch(e => {
    console.warn('Studio not loaded', e.message);
    if (!Studio.broken) Studio.opening = null;
  }));
}
async function raiseCurtain() {
  // Download together but run one after the other, so a retry continues at the file that failed.
  if (!window.INLINE_ASSETS)
    for (const file of STAGE_FILES) {
      const hint = Object.assign(document.createElement('link'), { rel: 'preload', as: 'script', href: stageUrl(file) });
      document.head.append(hint);
    }
  for (const file of STAGE_FILES) await stageScript(file);
  await unpackHost();
  try {
    await liveStudio.init.call(Studio);
  } catch (e) {
    Studio.broken = true;
    throw e;
  }
  Object.assign(Studio, liveStudio);
  if (Studio.wish) Studio.syncPodiums(Studio.wish);
  await Studio.start();
  // On the title screen, get ready for the quick game: the player and the three bots.
  if (document.body.dataset.view === 'view-start' && !navigator.connection?.saveData)
    Studio.warm([profile7, ...[1, 2, 3].map(i => styleOf({}, i === profile7.face ? 0 : i))]).catch(() => {});
}
