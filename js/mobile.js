/* 平板 / 手机离线版：触屏优先、全屏入口、横屏锁定（能力允许时） */
(function () {
  'use strict';
  const root = document.documentElement;
  root.classList.add('mobile-edition');
  window.SQ_MOBILE_EDITION = true;

  // 苹果 iOS / iPadOS：首触解锁音频并阻止双指缩放手势
  const unlockIosAudio = () => {
    if (window.SQ && SQ.Audio && SQ.Audio.unlock) {
      try { SQ.Audio.unlock(); } catch (e) {}
    }
  };
  window.addEventListener('touchstart', unlockIosAudio, { passive: true });
  window.addEventListener('touchend', unlockIosAudio, { passive: true });
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });

  const canFullscreen = !!(root.requestFullscreen || root.webkitRequestFullscreen);
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

  function label(btn) {
    const on = !!fsElement();
    const hud = btn.classList.contains('mobile-fs-hud');
    if (hud) {
      btn.innerHTML = `<span class="ico">${on ? '⤡' : '⛶'}</span>`;
    } else {
      btn.innerHTML = on ? '<span class="ico">⤡</span><span class="txt">退出</span>' : '<span class="ico">⛶</span><span class="txt">全屏</span>';
    }
    btn.setAttribute('aria-label', on ? '退出全屏' : '全屏并横屏');
    btn.title = on ? '退出全屏' : '全屏并横屏';
  }

  function toggle() {
    if (!canFullscreen) return;
    if (!fsElement()) {
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      let p;
      try { p = req.call(root); } catch (err) { return; }
      if (p && p.then) {
        p.then(() => {
          if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        }).catch(() => {});
      }
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      try { exit.call(document); } catch (err) {}
    }
  }

  function make(btnClass) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = btnClass;
    label(b);
    b.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      toggle();
    });
    return b;
  }

  function attach() {
    if (!canFullscreen) return;
    const tools = document.querySelector('.title-tools');
    if (tools && !document.getElementById('btn-mobile-fs-title')) {
      const b = make('icon-pill mobile-fs-title');
      b.id = 'btn-mobile-fs-title';
      tools.insertBefore(b, tools.firstChild);
    }
    const hud = document.querySelector('.hud-right');
    if (hud && !document.getElementById('btn-mobile-fs-hud')) {
      const b = make('icon-btn mobile-fs-hud');
      b.id = 'btn-mobile-fs-hud';
      const pause = document.getElementById('btn-pause');
      if (pause && pause.parentNode === hud) hud.insertBefore(b, pause);
      else hud.appendChild(b);
    }
  }

  const refresh = () => {
    ['btn-mobile-fs-title', 'btn-mobile-fs-hud'].forEach((id) => {
      const b = document.getElementById(id);
      if (b) label(b);
    });
    attach();
  };

  document.addEventListener('fullscreenchange', refresh);
  document.addEventListener('webkitfullscreenchange', refresh);
  window.addEventListener('orientationchange', () => setTimeout(refresh, 120));
  window.addEventListener('resize', () => setTimeout(refresh, 120));
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(refresh, 0));
  } else {
    setTimeout(refresh, 0);
  }
  setTimeout(refresh, 800);
})();
