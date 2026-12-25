// ガレージ試乗会のオフライン用のしくみ（サービスワーカー）
// 必要なファイルを全部そろえて端末にとっておき、電波がないときはそれで動かす。
// このファイルは tools/build.mjs が作る。直すときは src/sw.js を直す。
const PRE = 'garage-shijo-';
const CACHE = PRE + '__VERSION__';
// [ファイル, 中身の確認用の値]
const FILES = __FILES__;

const hex = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(v => v.toString(16).padStart(2, '0')).join('');
// 足りないファイルだけ取ってくる。中身が違うもの（古い版など）は入れない
const fill = async () => {
  const c = await caches.open(CACHE);
  await Promise.all(FILES.map(async ([f, h]) => {
    if (await c.match(f)) return;
    const r = await fetch(new Request(f, { cache: 'reload' }));
    if (!r.ok) throw new Error(f + ' ' + r.status);
    if (await hex(await r.clone().arrayBuffer()) !== h) throw new Error(f + ' 中身がちがいます');
    await c.put(f, r);
  }));
};
const kept = async f => (await caches.open(CACHE)).match(f, { ignoreSearch: true });

self.addEventListener('install', e => e.waitUntil(fill().then(() => self.skipWaiting())));

// 同じ住所にあるほかのアプリの分は消さない。自分の古い版だけ消す
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));

// 画面から「そろっている？」と聞かれたら、足りない分をうめてから答える
self.addEventListener('message', e => {
  if (e.data !== 'check' || !e.ports[0]) return;
  e.waitUntil(fill().then(() => e.ports[0].postMessage({ ok: true, v: '__VERSION__' }), x => e.ports[0].postMessage({ ok: false, why: String(x && x.message || x) })));
});

self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), base = new URL('./', self.location).pathname;
  if (q.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(base)) return;
  // ページ本体：電波があれば新しいもの。4秒待ってもだめなら、とっておいたもの
  if (u.pathname === base || u.pathname === base + 'index.html') {
    e.respondWith((async () => {
      const net = fetch(q.url, { cache: 'no-cache' }).then(async r => {
        if (!r.ok) throw new Error('http ' + r.status);
        return new Response(await r.arrayBuffer(), { headers: { 'content-type': 'text/html; charset=utf-8' } }); // 途中で電波が切れた場合も待ちすぎないよう、最後まで読んでから返す
      });
      const late = new Promise((_, no) => setTimeout(() => no(new Error('おそい')), 4000));
      try { return await Promise.race([net, late]); } catch (x) { return await kept('./index.html') || net; }
    })());
    return;
  }
  e.respondWith(kept(q).then(r => r || fetch(q)));
});
