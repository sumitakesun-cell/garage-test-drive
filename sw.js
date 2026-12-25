// ガレージ試乗会のオフライン用のしくみ（サービスワーカー）
// 必要なファイルを全部そろえて端末にとっておき、電波がないときはそれで動かす。
// このファイルは tools/build.mjs が作る。直すときは src/sw.js を直す。
const PRE = 'garage-shijo-';
const CACHE = PRE + 'd59e46355ac2';
// [ファイル, 中身の確認用の値]
const FILES = [
 [
  "./index.html",
  "19b79209d06f9d6836069c310fb01129bbb759728c99e8fb8aea9c10e71bf382"
 ],
 [
  "./manifest.webmanifest",
  "a4982446f8846912169097a67d497b6312306fffebf3ef6322200a4a2579a9ef"
 ],
 [
  "./vendor/three-0.180.0/three.module.min.js",
  "e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6"
 ],
 [
  "./vendor/three-0.180.0/three.core.min.js",
  "61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de"
 ],
 [
  "./fonts/DelaGothicOne-400-188a112f.woff2",
  "188a112f0bbecb4879f600e16bcce419f0f6fd0fc7fe37c52674b87d30b8d9dc"
 ],
 [
  "./fonts/ZenKakuGothicNew-500-43957737.woff2",
  "4395773784d35d993bf068d6da225bbe3e78049f347c4cf826716c0b6e11e978"
 ],
 [
  "./fonts/ZenKakuGothicNew-700-0a854ab2.woff2",
  "0a854ab227ac55dfc6442189d5ce8d62ba909cab174738cb5186421536101ecb"
 ],
 [
  "./fonts/ZenKakuGothicNew-900-8b01180e.woff2",
  "8b01180e7363ea86a25952ab93fd01325240e0b9a392b0a64e7a2f8506dbafe5"
 ],
 [
  "./icons/icon-192.png",
  "2e58f0079765a49210153058134e87267ea8b32887a58ea3bc1bf696c51a7d00"
 ],
 [
  "./icons/icon-512.png",
  "b5a005076564b402c39b0a00f06001304cd55d15c5e1fc11ec8194c101797484"
 ],
 [
  "./icons/apple-touch-icon.png",
  "4a07f841f7f295ad9ccf4435bbfa3e3be5900cccf85bba61545af86af855f6ff"
 ]
];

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
  e.waitUntil(fill().then(() => e.ports[0].postMessage({ ok: true, v: 'd59e46355ac2' }), x => e.ports[0].postMessage({ ok: false, why: String(x && x.message || x) })));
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
