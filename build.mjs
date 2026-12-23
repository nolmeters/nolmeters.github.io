// Rakit halaman dari template.html dan data.json ke folder _site.
import { readFile, writeFile, cp, rm, mkdir, stat } from 'node:fs/promises';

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
const views = v => (v.tonton ? `<small>${e(v.tonton)} views</small>` : '');
const bulatan = h => `<span class="l ${h.toLowerCase()} i">${h}</span>`;

// Video YouTube biasa (lebih dari 3 menit) ditonjolkan: kartu di layar pertama dan satu bagian penuh di bawahnya.
const panjang = data.lepas.filter(v => v.panjang), pendek = data.lepas.filter(v => !v.panjang);
const lama = v => (v.durasi ? `<span class="lama">${e(v.durasi)}</span>` : '');
const layar = (v, malas) => `<span class="layar">${gambar(v, malas)}${lama(v)}</span>`;
const label = v => `Video panjang${v.no ? `, Part&nbsp;${v.no}` : ''}`;
const film = panjang[0] ? `    <a class="baru film1" href="${tonton(panjang[0])}" ${luar}>${layar(panjang[0])}<span><small>Video panjang</small><b class="i">${e(panjang[0].judul)}</b></span></a>\n` : '';
const bioskop = !panjang[0] ? '' : `<section class="band film${panjang[1] ? ' ada' : ''}" id="video-panjang">
  <a class="utama" href="${tonton(panjang[0])}" ${luar}>${layar(panjang[0])}<i class="putar">${main(26, 29)}</i></a>
  <div class="txt">
    <b class="cap i">${label(panjang[0])}</b>
    <h2>${e(panjang[0].judul)}</h2>${panjang[0].teks ? `\n    <p>${e(panjang[0].teks)}</p>` : ''}
    <a class="pill i" href="${tonton(panjang[0])}" ${luar}>${main(16, 18)}Tonton di YouTube</a>
  </div>${panjang[1] ? `
  <div class="rak">
${panjang.slice(1, 5).map(v => `    <a href="${tonton(v)}" ${luar}>${layar(v, true)}<b>${e(v.judul)}</b></a>`).join('\n')}
  </div>` : ''}
</section>`;

// Kartu di bawahnya: part atau video pendek yang terakhir tayang.
const semua = [...data.seri.flatMap(s => s.part.map(p => ({ ...p, nama: `${s.nama} Part ${p.no}`, label: 'Part terbaru' }))), ...pendek.map(v => ({ ...v, nama: v.judul, judul: '', label: 'Video terbaru' }))];
const baru = semua.find(v => v.id === data.terbaru) ?? semua[data.seri[0]?.part.length - 1] ?? semua[0];
const terbaru = `${film}    <a class="baru" href="${tonton(baru)}" ${luar}><img src="${sampul(baru)}" width="402" height="720" alt=""><span><small>${baru.label}</small><b class="i">${e(baru.nama)}</b>${baru.judul ? `<em>${e(baru.judul)}</em>` : ''}</span><i>${main(20, 22)}</i></a>`;

const pilihan = data.seri.slice(0, 3).map((s, i) => {
  const ket = s.tamat ? `Tamat, ${s.part.length} part` : i ? 'Belum tamat' : 'Seri terbaru, belum tamat';
  return `    <a href="#${slug(s.nama)}"><span class="l ${'abc'[i]} i">${huruf(i)}</span><span><b class="i">${e(s.nama)}</b><small>${ket}</small></span></a>`;
}).join('\n');

const seri = data.seri.map((s, i) => {
  const akhir = s.part.at(-1)?.no ?? 0, kotak = s.playlist && s.part.length % 3 !== 0;
  const part = s.part.map(p => `    <a class="ep" href="${tonton(p)}" ${luar}>${gambar(p, i > 0)}<span>Part ${p.no}${s.tamat && p.no === akhir ? ', tamat' : ''}</span>${views(p)}</a>`);
  if (!s.tamat) part.push(`    <div class="soon">${mata}<span><b class="i">Part ${akhir + 1} nyusul</b><br>${s.vote ? `Yang divote di Part ${akhir}:` : 'Pilihan kalian yang nentuin.'}</span>${s.vote ? `<ul>${'ABC'.split('').map(h => `<li>${bulatan(h)}${e(s.vote[h])}</li>`).join('')}</ul>` : ''}</div>`);
  else if (kotak) part.push(`    <a class="ep" href="${daftar(s)}" ${luar}><span class="all i">${main(34, 38)}Putar semua part</span></a>`);
  // Hasil vote baru ditampilkan setelah part lanjutannya tayang, biar nggak bocor duluan.
  const jejak = s.part.filter(p => p.pilih && p.no < akhir);
  const vote = jejak.length ? `\n  <div class="jejak"><b class="i">Pilihan kalian</b><ol>${jejak.map(p => `<li><small>Part ${p.no}</small>${bulatan(p.pilih.huruf)}<span>${e(p.pilih.teks)}</span></li>`).join('')}</ol></div>` : '';
  return `<section class="band seri${part.length > 3 ? ' banyak' : ''}" id="${slug(s.nama)}" style="background:${e(s.warna)}">
  <div class="txt">
    <h2>${huruf(i) && `<span class="l ${'abc'[i]}">${huruf(i)}</span>`}${e(s.nama)}</h2>
    <p>${e(s.teks)}</p>${s.playlist && (!kotak || !s.tamat) ? `\n    <a class="pill i" href="${daftar(s)}" ${luar}>${main(16, 18)}Putar semua part</a>` : ''}
  </div>
  <div class="eps${s.part.length < 3 && !s.tamat ? ' two' : ''}">
${part.join('\n')}
  </div>${vote}
</section>`;
}).join('\n\n');

let lepas = '';
if (pendek.length === 1) {
  const v = pendek[0];
  lepas = `<section class="band koper">
  <a href="${tonton(v)}" ${luar}>${gambar(v, true)}</a>
  <div>
    <h2>${e(v.judul)}</h2>${v.teks ? `\n    <p>${e(v.teks)}</p>` : ''}
    <a class="pill i" href="${tonton(v)}" ${luar}>${main(16, 18)}Tonton</a>
  </div>
</section>`;
} else if (pendek.length) {
  lepas = `<section class="band seri${pendek.length > 3 ? ' banyak' : ''}" id="video-lain" style="background:#b3202a">
  <div class="txt"><h2>Video lain</h2><p>Cerita yang berdiri sendiri, nggak perlu nonton dari Part 1.</p></div>
  <div class="eps">
${pendek.map(v => `    <a class="ep" href="${tonton(v)}" ${luar}>${gambar(v, true)}<span>${e(v.judul)}</span>${views(v)}</a>`).join('\n')}
  </div>
</section>`;
}

// og.png dibuat dari _og.html di GitHub Actions. Kalau belum ada, pakai sampul video terbaru.
const adaOg = (await stat('og.png').catch(() => null))?.size > 5000;
const og = situs === '/' ? '' : `<meta property="og:title" content="Nol Meter">
<meta property="og:description" content="Horor animasi POV. Kalian yang tentuin jalan ceritanya.">
<meta property="og:url" content="${e(situs)}">
<meta property="og:image" content="${adaOg ? `${e(situs)}og.png` : sampul(baru)}">
<meta name="twitter:card" content="summary_large_image">`;

let html = await readFile('template.html', 'utf8');
for (const [tanda, isi] of Object.entries({ OG: og, TERBARU: terbaru, FILM: bioskop, PILIHAN: pilihan, SERI: seri, LEPAS: lepas })) html = html.replace(`<!--${tanda}-->`, () => isi);
await rm('_site', { recursive: true, force: true });
await mkdir('_site');
await cp('favicon.svg', '_site/favicon.svg');
if (adaOg) await cp('og.png', '_site/og.png');
await writeFile('_site/index.html', html);
await writeFile('_og.html', html.replace('</head>', '<style>body{overflow:hidden}.say,#ikut,.ping,body>:not(header){display:none!important}.hero{display:grid!important;grid-template-columns:1fr!important;height:630px;padding:0!important;place-items:center}.mark{width:820px!important}*{animation:none!important}</style></head>'));
console.log(`Jadi: ${data.seri.length} seri, ${data.seri.reduce((n, s) => n + s.part.length, 0)} part, ${panjang.length} video panjang, ${pendek.length} video lain.`);
