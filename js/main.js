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
  // Browsers only allow audio after a user gesture; start the current screen's music then.
  document.addEventListener('pointerdown', () => {
    BPD.sfx.unlock();
    BPD.music.track = null;
    setTimeout(() => BPD.music.forScreen(UI.state.screen), 50);
  }, { once: true });
  // Save when the tab is hidden or closed.
  G.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') UI.save(); });
  G.addEventListener('beforeunload', () => UI.save());
  // Debug/test hook.
  G.__bpd = { BPD, UI, get P() { return UI.state.P; } };
  UI.show('title');
})(typeof window !== 'undefined' ? window : globalThis);
