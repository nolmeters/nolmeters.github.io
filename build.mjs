// Rakit halaman dari template.html dan data.json ke folder _site.
import { readFile, writeFile, cp, rm, mkdir } from 'node:fs/promises';

const data = JSON.parse(await readFile('data.json', 'utf8'));
const situs = (process.env.SITE_URL ?? '').replace(/\/?$/, '/');
const e = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const luar = 'target="_blank" rel="noopener"';
const tonton = v => `https://www.youtube.com/${v.panjang ? 'watch?v=' : 'shorts/'}${encodeURIComponent(v.id)}`;
const sampul = v => e(v.img ?? `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/maxresdefault.jpg`);
const gambar = (v, malas) => `<img src="${sampul(v)}" width="${v.panjang ? 1280 : 402}" height="720"${malas ? ' loading="lazy"' : ''} alt="Sampul: ${e(v.judul)}">`;
const main = (w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 16 18" aria-hidden="true"><path d="M1 1v16l14-8Z" fill="#08060c"/></svg>`;
const mata = '<svg viewBox="-42 -16 84 34" aria-hidden="true"><g class="lid"><path d="M-37-11-4-2A17 17 0 0 1-37-2ZM37-11 4-2A17 17 0 0 0 37-2Z" fill="#ffd43d"/><g class="pup" fill="#08060c"><ellipse cx="-20" cy="1" rx="4.2" ry="10.5"/><ellipse cx="20" cy="1" rx="4.2" ry="10.5"/></g></g></svg>';
const daftar = s => `https://www.youtube.com/playlist?list=${encodeURIComponent(s.playlist)}`;
const huruf = i => (i < 3 ? 'ABC'[i] : '');

const pilihan = data.seri.slice(0, 3).map((s, i) => {
  const ket = s.tamat ? `Tamat, ${s.part.length} part` : i ? 'Belum tamat' : 'Seri terbaru, belum tamat';
  return `    <a href="#${slug(s.nama)}"><span class="l ${'abc'[i]} i">${huruf(i)}</span><span><b class="i">${e(s.nama)}</b><small>${ket}</small></span></a>`;
}).join('\n');

const seri = data.seri.map((s, i) => {
  const akhir = s.part.at(-1)?.no ?? 0, kotak = s.playlist && s.part.length % 3 !== 0;
  const part = s.part.map(p => `    <a class="ep" href="${tonton(p)}" ${luar}>${gambar(p, i > 0)}Part ${p.no}${s.tamat && p.no === akhir ? ', tamat' : ''}</a>`);
  if (!s.tamat) part.push(`    <div class="soon">${mata}<span><b class="i">Part ${akhir + 1} nyusul</b><br>Pilihan kalian yang nentuin.</span></div>`);
  else if (kotak) part.push(`    <a class="ep" href="${daftar(s)}" ${luar}><span class="all i">${main(34, 38)}Putar semua part</span></a>`);
  return `<section class="band seri" id="${slug(s.nama)}" style="background:${e(s.warna)}">
  <div class="txt">
    <h2>${huruf(i) && `<span class="l ${'abc'[i]}">${huruf(i)}</span>`}${e(s.nama)}</h2>
    <p>${e(s.teks)}</p>${s.catatan ? `\n    <p>${e(s.catatan)}</p>` : ''}${s.playlist && (!kotak || !s.tamat) ? `\n    <a class="pill i" href="${daftar(s)}" ${luar}>${main(16, 18)}Putar semua part</a>` : ''}
  </div>
  <div class="eps${s.part.length < 3 && !s.tamat ? ' two' : ''}">
${part.join('\n')}
  </div>
</section>`;
}).join('\n\n');

let lepas = '';
if (data.lepas.length === 1) {
  const v = data.lepas[0];
  lepas = `<section class="band koper">
  <a href="${tonton(v)}" ${luar}>${gambar(v, true)}</a>
  <div>
    <h2>${e(v.judul)}</h2>${v.teks ? `\n    <p>${e(v.teks)}</p>` : ''}
    <a class="pill i" href="${tonton(v)}" ${luar}>${main(16, 18)}Tonton</a>
  </div>
</section>`;
} else if (data.lepas.length) {
  lepas = `<section class="band seri" id="video-lain" style="background:#b3202a">
  <div class="txt"><h2>Video lain</h2><p>Cerita yang berdiri sendiri, nggak perlu nonton dari Part 1.</p></div>
  <div class="eps">
${data.lepas.map(v => `    <a class="ep${v.panjang ? ' lebar' : ''}" href="${tonton(v)}" ${luar}>${gambar(v, true)}${e(v.judul)}</a>`).join('\n')}
  </div>
</section>`;
}

const og = situs === '/' ? '' : `<meta property="og:title" content="Nol Meter">
<meta property="og:description" content="Horor animasi POV. Kalian yang tentuin jalan ceritanya.">
<meta property="og:url" content="${e(situs)}">
<meta property="og:image" content="${sampul(data.seri[0]?.part.at(-1) ?? data.lepas[0])}">
<meta name="twitter:card" content="summary_large_image">`;

let html = await readFile('template.html', 'utf8');
for (const [tanda, isi] of Object.entries({ OG: og, PILIHAN: pilihan, SERI: seri, LEPAS: lepas })) html = html.replace(`<!--${tanda}-->`, () => isi);
await rm('_site', { recursive: true, force: true });
await mkdir('_site');
await cp('favicon.svg', '_site/favicon.svg');
await writeFile('_site/index.html', html);
console.log(`Jadi: ${data.seri.length} seri, ${data.seri.reduce((n, s) => n + s.part.length, 0)} part, ${data.lepas.length} video lain.`);
