// EPUB電子書閱讀器 Service Worker：離線快取（v10 無折痕翻頁版）
// 快取名稱改版號後，舊快取會在啟用時自動刪除，手機連線開啟一次即換新版。
// 第一次連線開啟時把閱讀器檔案存進手機快取，之後斷網也能開。
// 書、書籤與進度存在 IndexedDB，不經過這裡，也不會上傳到任何伺服器。
const CACHE = "epub-reader-pwa-v10";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // stale-while-revalidate：先用快取（離線可開），背景抓新版存起來，
  // 下次開啟就是新版。導覽請求抓不到時退回快取的 index.html。
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          if (req.mode === "navigate") return caches.match("./index.html");
          return cached;
        });
      return cached || network;
    })
  );
});
