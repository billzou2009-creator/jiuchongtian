/* 火柴人 · 九重关 — 离线缓存 */
const VERSION = 'jiuchong-v70';
const CORE = [
  './',
  './index.html',
  './styles.css',
  './js/util.js',
  './js/util.js?v=77',
  './js/audio.js',
  './js/audio.js?v=77',
  './js/fx.js',
  './js/fx.js?v=77',
  './js/rig.js',
  './js/rig.js?v=77',
  './js/data.js',
  './js/data.js?v=77',
  './js/background.js',
  './js/background.js?v=77',
  './js/entities.js',
  './js/entities.js?v=77',
  './js/game.js',
  './js/game.js?v=77',
  './js/ui.js',
  './js/ui.js?v=77',
  './js/main.js',
  './js/main.js?v=77',
  './styles.css?v=77',
  './manifest.json',
  './icons/favicon.svg',
  './icons/icon-1024.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './portraits/archer.webp',
  './portraits/assassin.webp',
  './portraits/bailu.webp',
  './portraits/blade.webp',
  './portraits/bomber.webp',
  './portraits/bossChilian.webp',
  './portraits/bossFrost.webp',
  './portraits/bossGuixu.webp',
  './portraits/bossLava.webp',
  './portraits/bossLinyu.webp',
  './portraits/bossTaixu.webp',
  './portraits/bossVoid.webp',
  './portraits/bossZhongyan.webp',
  './portraits/bossZhuoyuan.webp',
  './portraits/chixiao.webp',
  './portraits/flyer.webp',
  './portraits/mage.webp',
  './portraits/qinglan.webp',
  './portraits/shield.webp',
  './portraits/thug.webp',
  './portraits/xuantie.webp',
  './sprites/archer_anim5.webp',
  './sprites/assassin_anim5.webp',
  './sprites/bailu_anim9.webp',
  './sprites/blade_anim5.webp',
  './sprites/bomber_anim5.webp',
  './sprites/bossChilian_anim5.webp',
  './sprites/bossFrost_anim5.webp',
  './sprites/bossGuixu_anim5.webp',
  './sprites/bossLava_anim5.webp',
  './sprites/bossLinyu_anim5.webp',
  './sprites/bossTaixu_anim5.webp',
  './sprites/bossVoid_anim5.webp',
  './sprites/bossZhongyan_anim5.webp',
  './sprites/bossZhuoyuan_anim5.webp',
  './sprites/chixiao_anim9.webp',
  './sprites/eliteArcher_anim5.webp',
  './sprites/eliteAssassin_anim5.webp',
  './sprites/eliteBlade_anim5.webp',
  './sprites/eliteBomber_anim5.webp',
  './sprites/eliteFlyer_anim5.webp',
  './sprites/eliteMage_anim5.webp',
  './sprites/eliteShield_anim5.webp',
  './sprites/flyer_anim5.webp',
  './sprites/mage_anim5.webp',
  './sprites/qinglan_anim9.webp',
  './sprites/shield_anim5.webp',
  './sprites/thug_anim5.webp',
  './sprites/xuantie_anim9.webp',
  './backgrounds/ch1.webp',
  './backgrounds/ch1_2x2_0.webp',
  './backgrounds/ch1_2x2_1.webp',
  './backgrounds/ch1_2x2_2.webp',
  './backgrounds/ch1_2x2_3.webp',
  './backgrounds/ch1_2x2_4.webp',
  './backgrounds/ch1_2x2_5.webp',
  './backgrounds/ch1_2x2_6.webp',
  './backgrounds/ch1_2x2_7.webp',
  './backgrounds/ch1_2x2_8.webp',
  './backgrounds/ch1_2x2_9.webp',
  './backgrounds/ch1_2x2_10.webp',
  './backgrounds/ch1_2x2_11.webp',
  './backgrounds/ch1_2x2_12.webp',
  './backgrounds/ch1_2x2_13.webp',
  './backgrounds/ch1_2x2_14.webp',
  './backgrounds/ch2_anim5.webp',
  './backgrounds/ch2_2x2_0.webp',
  './backgrounds/ch2_2x2_1.webp',
  './backgrounds/ch2_2x2_2.webp',
  './backgrounds/ch2_2x2_3.webp',
  './backgrounds/ch2_2x2_4.webp',
  './backgrounds/ch2_2x2_5.webp',
  './backgrounds/ch2_2x2_6.webp',
  './backgrounds/ch2_2x2_7.webp',
  './backgrounds/ch2_2x2_8.webp',
  './backgrounds/ch2_2x2_9.webp',
  './backgrounds/ch2_2x2_10.webp',
  './backgrounds/ch2_2x2_11.webp',
  './backgrounds/ch2_2x2_12.webp',
  './backgrounds/ch2_2x2_13.webp',
  './backgrounds/ch2_2x2_14.webp',
  './backgrounds/ch3_anim5.webp',
  './backgrounds/ch3_2x2_0.webp',
  './backgrounds/ch3_2x2_1.webp',
  './backgrounds/ch3_2x2_2.webp',
  './backgrounds/ch3_2x2_3.webp',
  './backgrounds/ch3_2x2_4.webp',
  './backgrounds/ch3_2x2_5.webp',
  './backgrounds/ch3_2x2_6.webp',
  './backgrounds/ch3_2x2_7.webp',
  './backgrounds/ch3_2x2_8.webp',
  './backgrounds/ch3_2x2_9.webp',
  './backgrounds/ch3_2x2_10.webp',
  './backgrounds/ch3_2x2_11.webp',
  './backgrounds/ch3_2x2_12.webp',
  './backgrounds/ch3_2x2_13.webp',
  './backgrounds/ch3_2x2_14.webp',
  './backgrounds/ch4_anim5.webp',
  './backgrounds/ch4_2x2_0.webp',
  './backgrounds/ch4_2x2_1.webp',
  './backgrounds/ch4_2x2_2.webp',
  './backgrounds/ch4_2x2_3.webp',
  './backgrounds/ch4_2x2_4.webp',
  './backgrounds/ch4_2x2_5.webp',
  './backgrounds/ch4_2x2_6.webp',
  './backgrounds/ch4_2x2_7.webp',
  './backgrounds/ch4_2x2_8.webp',
  './backgrounds/ch4_2x2_9.webp',
  './backgrounds/ch4_2x2_10.webp',
  './backgrounds/ch4_2x2_11.webp',
  './backgrounds/ch4_2x2_12.webp',
  './backgrounds/ch4_2x2_13.webp',
  './backgrounds/ch4_2x2_14.webp',
  './backgrounds/ch5_anim5.webp',
  './backgrounds/ch5_2x2_0.webp',
  './backgrounds/ch5_2x2_1.webp',
  './backgrounds/ch5_2x2_2.webp',
  './backgrounds/ch5_2x2_3.webp',
  './backgrounds/ch5_2x2_4.webp',
  './backgrounds/ch5_2x2_5.webp',
  './backgrounds/ch5_2x2_6.webp',
  './backgrounds/ch5_2x2_7.webp',
  './backgrounds/ch5_2x2_8.webp',
  './backgrounds/ch5_2x2_9.webp',
  './backgrounds/ch5_2x2_10.webp',
  './backgrounds/ch5_2x2_11.webp',
  './backgrounds/ch5_2x2_12.webp',
  './backgrounds/ch5_2x2_13.webp',
  './backgrounds/ch5_2x2_14.webp',
  './backgrounds/ch6_anim5.webp',
  './backgrounds/ch6_2x2_0.webp',
  './backgrounds/ch6_2x2_1.webp',
  './backgrounds/ch6_2x2_2.webp',
  './backgrounds/ch6_2x2_3.webp',
  './backgrounds/ch6_2x2_4.webp',
  './backgrounds/ch6_2x2_5.webp',
  './backgrounds/ch6_2x2_6.webp',
  './backgrounds/ch6_2x2_7.webp',
  './backgrounds/ch6_2x2_8.webp',
  './backgrounds/ch6_2x2_9.webp',
  './backgrounds/ch6_2x2_10.webp',
  './backgrounds/ch6_2x2_11.webp',
  './backgrounds/ch6_2x2_12.webp',
  './backgrounds/ch6_2x2_13.webp',
  './backgrounds/ch6_2x2_14.webp',
  './backgrounds/ch7_anim5.webp',
  './backgrounds/ch7_2x2_0.webp',
  './backgrounds/ch7_2x2_1.webp',
  './backgrounds/ch7_2x2_2.webp',
  './backgrounds/ch7_2x2_3.webp',
  './backgrounds/ch7_2x2_4.webp',
  './backgrounds/ch7_2x2_5.webp',
  './backgrounds/ch7_2x2_6.webp',
  './backgrounds/ch7_2x2_7.webp',
  './backgrounds/ch7_2x2_8.webp',
  './backgrounds/ch7_2x2_9.webp',
  './backgrounds/ch7_2x2_10.webp',
  './backgrounds/ch7_2x2_11.webp',
  './backgrounds/ch7_2x2_12.webp',
  './backgrounds/ch7_2x2_13.webp',
  './backgrounds/ch7_2x2_14.webp',
  './backgrounds/ch8_anim5.webp',
  './backgrounds/ch8_2x2_0.webp',
  './backgrounds/ch8_2x2_1.webp',
  './backgrounds/ch8_2x2_2.webp',
  './backgrounds/ch8_2x2_3.webp',
  './backgrounds/ch8_2x2_4.webp',
  './backgrounds/ch8_2x2_5.webp',
  './backgrounds/ch8_2x2_6.webp',
  './backgrounds/ch8_2x2_7.webp',
  './backgrounds/ch8_2x2_8.webp',
  './backgrounds/ch8_2x2_9.webp',
  './backgrounds/ch8_2x2_10.webp',
  './backgrounds/ch8_2x2_11.webp',
  './backgrounds/ch8_2x2_12.webp',
  './backgrounds/ch8_2x2_13.webp',
  './backgrounds/ch8_2x2_14.webp',
  './backgrounds/ch9_anim5.webp',
  './backgrounds/home_anim5.webp',
  './vfx/bailu_anim9.webp',
  './vfx/bossChilian_anim5.webp',
  './vfx/bossGuixu_anim5.webp',
  './vfx/bossLinyu_anim5.webp',
  './vfx/bossTaixu_anim5.webp',
  './vfx/bossZhongyan_anim5.webp',
  './vfx/bossZhuoyuan_anim5.webp',
  './vfx/boss_anim5.webp',
  './vfx/chixiao_anim9.webp',
  './vfx/eliteMelee_anim5.webp',
  './vfx/eliteRanged_anim5.webp',
  './vfx/hit_anim5.webp',
  './vfx/qinglan_anim9.webp',
  './vfx/xuantie_anim9.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const code = /\.(?:js|css|html)$/.test(url.pathname);
  // 页面/脚本/样式优先走网络，部署新版本后刷新一次就能拿到新代码
  if (request.mode === 'navigate' || code) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      const network = fetch(request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
