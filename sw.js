const CACHE_NAME = 'dora-pwa-v3.1.1';

// 初回インストール時に優先キャッシュする軽量コア資産
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/audio.js',
  './js/data.js',
  './js/graphics.js',
  './js/hd16.js',
  './js/battle_vfx.js',
  './js/battle.js',
  './js/main.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/monsters/slime.png'
];

// アクティベート後にバックグラウンドで順次キャッシュする音声・追加アセット
const DEFERRED_ASSETS = [
  './monster_viewer.html',
  './assets/monsters/dracky.png',
  './assets/monsters/skeleton.png',
  './assets/monsters/wizard.png',
  './assets/monsters/golem.png',
  './assets/monsters/dragon.png',
  './assets/hd16/grass.png',
  './assets/hd16/cobble.png',
  './assets/hd16/inn.png',
  './assets/hd16/weapon.png',
  './assets/hd16/tool_shop.png',
  './assets/hd16/fountain.png',
  './assets/hd16/tree.png',
  './assets/hd16/lamp.png',
  './assets/hd16/hero.png',
  './assets/hd16/villager.png',
  './assets/hd16/innkeeper.png',
  './assets/hd16/merchant.png',
  './assets/hd16/castle_floor.png',
  './assets/hd16/castle_carpet.png',
  './assets/hd16/castle_wall.png',
  './assets/hd16/castle_wall_plain.png',
  './assets/hd16/castle_wall_top.png',
  './assets/hd16/wood_floor.png',
  './assets/hd16/castle_wall_arch.png',
  './assets/hd16/castle_south_gate.png',
  './assets/hd16/wall_torch.png',
  './assets/hd16/library_table_set.png',
  './assets/hd16/weapon_rack.png',
  './assets/hd16/armory_table.png',
  './assets/hd16/brazier_bowl.png',
  './assets/hd16/armor_stand.png',
  './assets/hd16/pillar.png',
  './assets/hd16/throne.png',
  './assets/hd16/tapestry.png',
  './assets/hd16/bookshelf.png',
  './assets/hd16/king.png',
  './assets/hd16/king_seated.png',
  './assets/hd16/scholar_seated.png',
  './assets/hd16/soldier.png',
  './assets/hd16/minister.png',
  './bgm/opening.mp3',
  './bgm/field.mp3',
  './bgm/town.mp3',
  './bgm/castle.mp3',
  './bgm/dungeon.mp3',
  './bgm/battle.mp3',
  './bgm/boss.mp3',
  './bgm/ending.mp3',
  './bgm/encounter.wav',
  './bgm/victory.wav',
  './bgm/inn.wav'
];

async function cacheAssetIfMissing(cache, url) {
  try {
    const existing = await cache.match(url, { ignoreSearch: true });
    if (existing) return;
    const response = await fetch(url, { cache: 'no-cache' });
    if (response.ok) {
      await cache.put(url, response);
    }
  } catch (err) {
    console.warn('[Service Worker] Failed to cache:', url, err);
  }
}

async function warmDeferredCache() {
  const cache = await caches.open(CACHE_NAME);
  for (const url of DEFERRED_ASSETS) {
    await cacheAssetIfMissing(cache, url);
  }
}

// インストール時: 軽量なコア資産のみ先にプリキャッシュして初期帯域競合を回避
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((url) => cacheAssetIfMissing(cache, url))
      );
      self.skipWaiting();
    })
  );
});

// アクティベート時: 古いキャッシュを削除し、重量アセットはバックグラウンドで順次キャッシュ
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim()).then(() => {
      // オフライン完全対応を維持しつつ初期ロードをブロックしないよう非同期でウォームアップ
      warmDeferredCache();
    })
  );
});

// フェッチ時: シンプル＆堅牢な Cache-First
self.addEventListener('fetch', (event) => {
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      }).catch(async (err) => {
        // オフライン時のナビゲーションフォールバック
        if (event.request.mode === 'navigate' || event.request.headers.get('accept')?.includes('text/html')) {
          const fallback = await caches.match('./index.html') || await caches.match('./');
          if (fallback) return fallback;
        }
        throw err;
      });
    })
  );
});
