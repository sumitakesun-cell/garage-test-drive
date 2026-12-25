// src/ から、公開するファイルを作る。 使い方: node tools/build.mjs
//   index.html・sw.js・manifest.webmanifest … 部品と文字を同梱した、オフラインでも動く版
//   dist/artifact.html … 部品をネットから読む1ファイル版（Claude のページ用）
import { readFileSync as rd, writeFileSync as wr, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
process.chdir(new URL('..', import.meta.url).pathname);
const sha = b => createHash('sha256').update(b).digest('hex');
const html = ['0_head.html', '1_kit.js', '2_cars.js', '3_garage.js', '4_course.js', '5_main.js'].map(f => rd('src/' + f, 'utf8')).join('');
mkdirSync('dist', { recursive: true });
wr('dist/check.mjs', html.split('<script type="module">')[1].split('</script>')[0]);
execFileSync(process.execPath, ['--check', 'dist/check.mjs'], { stdio: 'inherit' });
wr('dist/artifact.html', html);

const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('置きかえる場所が1つではありません: ' + a); return s.replace(a, () => b); };

// ゲームで使う文字だけを入れた、小さな文字ファイル。使う文字が変わったときだけ取り直す
const chars = [...new Set(html.replace(/\s/g, '') + '　 0123456789')].filter(c => c >= ' ').sort().join('');
const key = sha(chars).slice(0, 10), css = `fonts/fonts-${key}.json`;
if (!readdirSync('fonts').includes(`fonts-${key}.json`)) {
  const faces = [];
  for (const [fam, w] of [['Dela Gothic One', 400], ['Zen Kaku Gothic New', 500], ['Zen Kaku Gothic New', 700], ['Zen Kaku Gothic New', 900]]) {
    const u = `https://fonts.googleapis.com/css2?family=${fam.replace(/ /g, '+')}:wght@${w}&text=${encodeURIComponent(chars)}`;
    const get = (a, o = []) => execFileSync('curl', ['-sSfL', ...o, a], { maxBuffer: 1 << 26 });
    const c = get(u, ['-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36']).toString();
    const urls = [...c.matchAll(/url\((https:[^)]+)\) format\('woff2'\)/g)];
    if (urls.length !== 1) throw new Error(fam + ' ' + w + ': 文字ファイルが1つではありません ' + urls.length);
    const b = get(urls[0][1]);
    if (b.subarray(0, 4).toString() !== 'wOF2') throw new Error('文字ファイルではありません');
    faces.push({ fam, w, file: `${fam.replace(/ /g, '')}-${w}-${sha(b).slice(0, 8)}.woff2`, b });
  }
  for (const f of readdirSync('fonts')) if (/\.(woff2|json)$/.test(f)) rmSync('fonts/' + f);
  for (const f of faces) wr('fonts/' + f.file, f.b);
  wr(css, JSON.stringify(faces.map(({ fam, w, file }) => ({ fam, w, file })), null, 1));
}
const faces = JSON.parse(rd(css));
let page = html;
page = swap(page, /<link rel="preconnect"[^\n]*\n<link href="https:\/\/fonts\.googleapis[^\n]*\n/.exec(page)[0],
`<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="theme-color" content="#2b3234">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="ガレージ">
<style>${faces.map(f => `@font-face{font-family:"${f.fam}";font-weight:${f.w};font-display:swap;src:url(fonts/${f.file}) format("woff2")}`).join('\n')}</style>
`);
page = swap(page, 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/', './vendor/three-0.180.0/');
if (/(src|href)="https?:|url\(https?:|"https?:\/\/cdn/.test(page)) throw new Error('外から読むものが残っています');
wr('index.html', page);
wr('manifest.webmanifest', rd('src/manifest.webmanifest'));
const files = ['index.html', 'manifest.webmanifest', 'vendor/three-0.180.0/three.module.min.js', 'vendor/three-0.180.0/three.core.min.js', ...faces.map(f => 'fonts/' + f.file), 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'].map(f => ['./' + f, sha(rd(f))]);
const sw = rd('src/sw.js', 'utf8'), v = sha(JSON.stringify(files) + sw).slice(0, 12);
wr('sw.js', sw.replaceAll('__VERSION__', v).replace('__FILES__', () => JSON.stringify(files, null, 1)));
console.log('できました', v, files.length + '個', Math.round(files.reduce((n, [f]) => n + rd(f).length, 0) / 1024) + 'KB');
