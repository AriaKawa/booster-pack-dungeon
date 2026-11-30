// Booster Pack Dungeon — boot.
(function (G) {
  const BPD = G.BPD, UI = BPD.UI;
  let P = BPD.loadProfile();
  if (!P) { P = BPD.newProfile(); BPD.saveProfile(P); }
  UI.state.P = P;
  BPD.sfx.muted = !!P.settings.muted;
  BPD.music.enabled = P.settings.music !== false;
  UI.fit();
  G.addEventListener('resize', UI.fit);
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey) UI.toggleMute();
  });
  // Capture the gesture before the button or card handler queues its first cue.
  const activateAudio = (event) => {
    if (event.isTrusted && BPD.sfx.unlock()) BPD.music.forScreen(UI.state.screen);
  };
  document.addEventListener('pointerdown', activateAudio, true);
  document.addEventListener('click', activateAudio, true);
  document.addEventListener('keydown', (event) => {
    if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
      (event.key.length === 1 || event.key === 'Enter')) activateAudio(event);
  }, true);
  // Save when the tab is hidden or closed.
  G.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') UI.save(); });
  G.addEventListener('beforeunload', () => UI.save());
  // Debug/test hook.
  G.__bpd = { BPD, UI, get P() { return UI.state.P; } };
  // Generated art is embedded as data URIs; decode it before the first screen.
  BPD.art.loadAssets().then(() => {
    // Expose generated UI art to CSS as variables (e.g. --ui-frame).
    for (const k of ['ui_frame', 'ui_frame_wide', 'ui_btn_gold', 'ui_btn_slate', 'ui_ribbon', 'ui_orb', 'ui_tab']) {
      if (BPD.art.hasImg(k)) document.documentElement.style.setProperty('--' + k.replace(/_/g, '-'), `url(${BPD.art.assetURL(k, 1)})`);
    }
    return document.fonts && document.fonts.load ? Promise.all(['20px Jersey10', '20px Jersey15', '10px Silkscreen'].map((f) => document.fonts.load(f).catch(() => null))) : null;
  }).then(() => UI.show('hub'));
})(typeof window !== 'undefined' ? window : globalThis);
