// 서비스 워커. 빌드할 때 아래 두 상수의 자리표시자가 채워져 dist/sw.js가 된다(vite.config.ts).
// 앱 파일 전체를 기기에 저장해 두고, 이후 요청은 저장된 것으로 답한다.
const CACHE = 'kids-draw-b7830f21990c';
const FILES = ["assets/index-B7oZZkT7.js","assets/index-Bb3rf2vA.css","bgm/bright-wish.mp3","bgm/carefree.mp3","bgm/easy-lemon.mp3","bgm/fluffing-a-duck.mp3","bgm/merry-go.mp3","bgm/monkeys-spinning-monkeys.mp3","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest"];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kids-draw-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Safari는 음악 파일을 일부 구간(Range)으로 요청한다. 저장된 전체 파일에서 그 구간만 잘라 답한다.
async function ranged(req, res) {
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return res;
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  let start = m[1] === '' ? size - Number(m[2]) : Number(m[1]);
  let end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  start = Math.max(0, start);
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      let hit = await cache.match(req.url, { ignoreSearch: true });
      // 앱 주소 자체(폴더 주소)로 들어온 요청은 index.html로 답한다.
      if (!hit && req.mode === 'navigate') hit = await cache.match('index.html');
      if (hit) return req.headers.has('range') ? ranged(req, hit) : hit;
      return fetch(req);
    })(),
  );
});
