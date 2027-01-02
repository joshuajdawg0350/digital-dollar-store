/* Gentle entrance music; never autoplay against browser or user preferences. */
(() => {
  'use strict';
  const player = document.getElementById('lobby-music');
  const control = document.getElementById('sound');
  if (!player || !control) return;
  let leaving = false;
  player.volume = 0.78;
  function enabled() {
    if (control.getAttribute('aria-pressed') === 'false') return false;
    try { return localStorage.getItem('hcDoorAudio') !== 'off'; } catch { return true; }
  }
  function label() {
    const text = enabled() ? 'Mute arcade music and door sound' : 'Enable arcade music and door sound';
    control.title = text;
    control.setAttribute('aria-label', text);
  }
  function sync() {
    label();
    if (!enabled() || document.hidden || leaving) {
      player.pause();
      return;
    }
    // The first visitor gesture unlocks sound if the browser blocks autoplay.
    if (player.paused) player.play().catch(() => {});
  }
  control.addEventListener('click', sync);
  document.addEventListener('click', (event) => {
    if (!control.contains(event.target)) sync();
  });
  document.addEventListener('keydown', (event) => {
    if (!event.altKey && !event.ctrlKey && !event.metaKey && !control.contains(event.target)) sync();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { leaving = true; player.pause(); });
  window.addEventListener('pageshow', () => { leaving = false; sync(); });
  window.addEventListener('storage', (event) => { if (event.key === 'hcDoorAudio') sync(); });
  sync();
})();
