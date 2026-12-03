/* ═══════════════════════════════════════════════════════════
   main.js — 启动
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;

  function boot() {
    SQ.Save.load();
    SQ.Audio.init();
    SQ.Input.init();
    SQ.Game.init();
    SQ.UI.init();

    // 首次交互解锁音频
    const unlock = () => {
      SQ.Audio.unlock();
      if (SQ.Game.mode === 'menu' && SQ.UI.screen !== 'battle') {
        SQ.Audio.music('menu', 110);
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    // 菜单里的回车快捷键
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
      if (SQ.Game.mode === 'battle') return;
      if (document.querySelector('#screen-title.active')) {
        e.preventDefault();
        SQ.UI.showMap();
      } else if (document.querySelector('#screen-result.active')) {
        e.preventDefault();
        document.querySelector('#btn-result-next').click();
      } else if (document.querySelector('#screen-gameover.active')) {
        e.preventDefault();
        document.querySelector('#btn-over-retry').click();
      }
    });

    // 防止 iOS 双击缩放
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => {
      if (e.target && e.target.closest && e.target.closest('.hud')) e.preventDefault();
    }, { passive: false });

    registerServiceWorker();
    window.__SQ = SQ;
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    try {
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || window.__sqSwReloaded) return;
        // 战斗中不打断玩家；下次回到菜单/刷新时再拿新版本
        if (SQ.Game && (SQ.Game.mode === 'battle' || SQ.Game.mode === 'result')) return;
        window.__sqSwReloaded = true;
        location.reload();
      });
      navigator.serviceWorker.register('sw.js').then((reg) => {
        if (reg && reg.update) reg.update().catch(() => {});
      }).catch(() => {});
    } catch (e) { /* ignore */ }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
