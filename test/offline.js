// オフラインで動くかの検査。 node test/offline.js （playwright が必要）
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), ty = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let part = false, down = false, hang = false, edit = null, held = [];
const s = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (down) return q.socket.destroy(); if (hang) return held.push(q.socket); const f = path.join(root, u.replace(/^\/app\//, '') + (u.endsWith('/') ? 'index.html' : ''));
  if (!u.startsWith('/app/') || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } let b = fs.readFileSync(f); if (edit) b = edit(u, b); if (part && u.endsWith('/')) { r.writeHead(200, { 'content-type': 'text/html' }); r.write(b.subarray(0, 3000)); return held.push(q.socket); } r.writeHead(200, { 'content-type': ty[path.extname(f)] || 'text/plain', 'cache-control': 'max-age=600' }); r.end(b); });
const ok = (n, v, x = '') => { console.log(v ? 'OK  ' : 'NG  ', n, x); if (!v) process.exitCode = 1; };
s.listen(0, async () => {
  const url = `http://localhost:${s.address().port}/app/`, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 390, height: 760 } }), out = []; c.on('request', q => { if (!q.url().startsWith(url) && !/^(data|blob):/.test(q.url())) out.push(q.url()); });
  await c.addInitScript(() => { if (!localStorage.getItem('garage-shijo-set')) localStorage.setItem('garage-shijo-set', '{"hq":0,"others":0,"auto":1}'); });
  const p = await c.newPage(), err = []; p.on('pageerror', e => err.push(e.message));
  const start = async () => { await p.goto(url); await p.waitForFunction('window.__ok', null, { timeout: 40000 }); }, ready = t => p.waitForFunction(t => document.getElementById('offT').textContent.includes(t), t, { timeout: 40000 }).then(() => true, () => false);
  await start(); ok('初回で準備ができる', await ready('準備できました'));
  await p.evaluate(async () => { await caches.open('other-app-v1'); });
  down = true; const t0 = Date.now(); await start(); ok('電波なしで開ける', true, Date.now() - t0 + 'ms'); ok('電波なしでも「準備できました」', await ready('準備できました'));
  ok('文字の形も読める', await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status == 'loaded').length >= 3; }));
  for (const id of ['circuit', 'coast', 'night', 'quarry']) { await p.evaluate(id => __g.toDrive(id), id); const go = await p.waitForFunction(id => __g.course?.def.id == id && __g.drv?.v > 0, id, { timeout: 8000 }).then(() => '', async () => JSON.stringify(await p.evaluate(() => [__g.course?.def.id, __g.drv?.v, __g.drv?.auto, __g.set.auto]))); ok('電波なしで試乗 ' + id, !go, go); await p.evaluate(() => __g.toGarage()); }
  down = false; hang = true; const t1 = Date.now(); await start(); const ms = Date.now() - t1; ok('電波が弱く返事がなくても開ける', ms < 15000, ms + 'ms'); hang = false; held.forEach(h => h.destroy());
  part = true; const t2 = Date.now(); await start(); ok('途中で電波が切れても開ける', true, Date.now() - t2 + 'ms'); part = false; held.forEach(h => h.destroy());
  await p.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('garage-shijo-')) await caches.delete(k); }); await start(); ok('消されたファイルを取り直す', await ready('準備できました') && await p.evaluate(async () => { const k = (await caches.keys()).find(k => k.startsWith('garage-shijo-')); return (await (await caches.open(k)).keys()).length; }) >= 10);
  // 新しい版。最初は中身が食いちがう状態、つぎに正しい状態
  const v = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/garage-shijo-' \+ '(\w+)'|= PRE \+ '(\w+)'/), old = v[1] || v[2], crypto = require('crypto'), nh = Buffer.concat([fs.readFileSync(path.join(root, 'index.html')), Buffer.from('<!-- 2 -->')]), H = b => crypto.createHash('sha256').update(b).digest('hex');
  const sw2 = b => Buffer.from(b.toString().replaceAll(old, 'newver').replace(H(fs.readFileSync(path.join(root, 'index.html'))), H(nh)));
  edit = (u, b) => u.endsWith('sw.js') ? sw2(b) : b; await start(); await p.waitForTimeout(4000); let ks = await p.evaluate(() => caches.keys()); ok('食いちがう版は入れず、前の版を残す', ks.includes('garage-shijo-' + old), ks.join());
  edit = (u, b) => u.endsWith('sw.js') ? sw2(b) : u.endsWith('/') || u.endsWith('index.html') ? nh : b; await start(); await p.waitForTimeout(4000); ks = await p.evaluate(() => caches.keys()); ok('新しい版に入れかわる・ほかのアプリの分は残る', ks.includes('garage-shijo-newver') && !ks.includes('garage-shijo-' + old) && ks.includes('other-app-v1'), ks.join());
  down = true; await start(); ok('新しい版も電波なしで開ける', await p.evaluate(async () => (await (await fetch('./')).text()).includes('<!-- 2 -->'))); ok('外への通信なし', !out.length, out.join()); ok('エラーなし', !err.length, err.join());
  await b.close(); s.close(); s.closeAllConnections?.();
});
