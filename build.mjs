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
const views = v => (v.tonton ? `<small>${e(v.tonton)} views</small>` : '');
const bulatan = h => `<span class="l ${h.toLowerCase()} i">${h}</span>`;

// Video YouTube biasa (lebih dari 3 menit) ditonjolkan: kartu di layar pertama dan satu bagian penuh di bawahnya.
const panjang = data.lepas.filter(v => v.panjang), pendek = data.lepas.filter(v => !v.panjang);
const lama = v => (v.durasi ? `<span class="lama">${e(v.durasi)}</span>` : '');
const layar = (v, malas) => `<span class="layar">${gambar(v, malas)}${lama(v)}</span>`;
const label = v => `Video panjang${v.no ? `, Part&nbsp;${v.no}` : ''}`;
const film = panjang[0] ? `    <a class="baru film1" href="${tonton(panjang[0])}" ${luar}>${layar(panjang[0])}<span><small>Video panjang</small><b class="i">${e(panjang[0].judul)}</b></span></a>\n` : '';
const bioskop = !panjang[0] ? '' : `<section class="band film${panjang[1] ? ' ada' : ''}" id="video-panjang" style="--g:url(${sampul(panjang[0])})">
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

// "1,3 juta" atau "93 ribu" jadi angka, buat menjumlahkan penonton
const angka = t => { const m = /([\d,]+) (juta|ribu)/.exec(t ?? ''); return m ? parseFloat(m[1].replace(',', '.')) * (m[2] === 'juta' ? 1e6 : 1e3) : 0; };
const jumlah = d => d.reduce((n, v) => n + angka(v.tonton), 0);
const tulis = n => (n >= 1e6 ? `${String(Math.floor(n / 1e5) / 10).replace('.', ',')} juta` : `${Math.floor(n / 1e3)} ribu`);
const total = jumlah([...data.seri.flatMap(s => s.part), ...data.lepas]);
const rame = data.seri.length > 1 ? data.seri.reduce((a, s) => (jumlah(s.part) > jumlah(a.part) ? s : a)) : null;

// Vote yang lagi jalan, latarnya sampul part terakhir yang diburamkan. Kalau nggak ada, jadi pilihan mau mulai nonton dari seri mana.
const jalan = data.seri.find(s => !s.tamat && s.vote && s.part.length), akhirnya = jalan?.part.at(-1);
const sendiri = jalan?.part.length === 1; // baru Part 1: ceritanya masuk ke bagian vote, nggak perlu bagian sendiri
const vote = jalan ? `<section class="band vote" id="vote" style="--g:url(${sampul(akhirnya)})">
  <a class="foto" href="${tonton(akhirnya)}" ${luar} tabindex="-1" aria-hidden="true">${gambar(akhirnya)}</a>
  <div>
    <h2>${e(jalan.nama)} Part&nbsp;${akhirnya.no + 1} mau dibawa ke mana?</h2>
    <p>${sendiri ? `${e(jalan.teks)} ` : ''}<a href="${tonton(akhirnya)}" ${luar}>Tonton Part ${akhirnya.no}</a> dulu, terus ketuk pilihan kalian. Hurufnya langsung kesalin, tinggal tempel di komentar.</p>
    <nav class="abc" aria-label="Pilihan vote">
${Object.entries(jalan.vote).map(([h, t]) => `      <a href="${tonton(akhirnya)}" ${luar} data-vote="${h}">${bulatan(h)}<b class="i">${e(t)}</b></a>`).join('\n')}
    </nav>
    <p id="salin" role="status"></p>
  </div>
</section>` : `<section class="band vote" id="vote"${baru ? ` style="--g:url(${sampul(baru)})"` : ''}>
  ${baru ? `<a class="foto" href="${tonton(baru)}" ${luar} tabindex="-1" aria-hidden="true">${gambar(baru)}</a>` : ''}
  <div>
    <h2>Mau mulai dari mana?</h2>
    <p>Tiap part berhenti di beberapa pilihan. Yang paling banyak ditulis di komentar jadi lanjutan ceritanya.</p>
    <nav class="abc" aria-label="Pilih seri">
${data.seri.slice(0, 3).map(s => `      <a href="#${slug(s.nama)}">${s.part[0] ? `<img src="${sampul(s.part[0])}" alt="">` : ''}<span><b class="i">${e(s.nama)}</b><small>${s.tamat ? `Tamat, ${s.part.length} part` : 'Belum tamat'}</small></span></a>`).join('\n')}
    </nav>
  </div>
</section>`;

// Maksimal lima seri tampil lengkap: yang terbaru, plus yang paling rame. Sisanya jadi kartu di "Cerita lainnya", biar halamannya nggak kepanjangan.
const semuaSeri = data.seri.filter(s => s.part.length && !(sendiri && s === jalan));
const lengkap = semuaSeri.length > 5 ? semuaSeri.filter((s, i) => i < (semuaSeri.indexOf(rame) < 5 ? 5 : 4) || s === rame) : semuaSeri, arsip = semuaSeri.filter(s => !lengkap.includes(s));
const seri = lengkap.map(s => {
  const akhir = s.part.at(-1)?.no ?? 0;
  // Hasil vote baru ditampilkan setelah part lanjutannya tayang, biar nggak bocor duluan.
  const part = s.part.map(p => `    <a class="ep" href="${tonton(p)}" ${luar}>${gambar(p, true)}<span>Part ${p.no}${s.tamat && p.no === akhir ? ', tamat' : ''}</span>${views(p)}${p.pilih && p.no < akhir ? `<span class="pilih">${bulatan(p.pilih.huruf)}<span><small>Pilihan kalian</small>${e(p.pilih.teks)}</span></span>` : ''}</a>`);
  if (!s.tamat) part.push(s === jalan ? `    <a class="ep" href="#vote"><span class="soon">${mata}<b class="i">Part ${akhir + 1} nyusul</b><u>Ikut vote</u></span></a>` : `    <div class="ep"><span class="soon">${mata}<b class="i">Part ${akhir + 1} nyusul</b></span></div>`);
  return `<section class="band seri${part.length > 3 ? ' banyak' : part.length < 3 ? ' dua' : ''}" id="${slug(s.nama)}" style="--w:${e(s.warna)}">
  <div class="txt">
    <h2>${e(s.nama)}</h2>
    <p>${e(s.teks)}</p>${s === rame ? `\n    <b class="cap i">Paling rame, ${tulis(jumlah(s.part))} views</b>` : ''}${s.playlist ? `\n    <a class="pill i" href="${daftar(s)}" ${luar}>${main(16, 18)}Putar semua part</a>` : `\n    <a class="pill i" href="${tonton(s.part[0])}" ${luar}>${main(16, 18)}Mulai dari Part ${s.part[0].no}</a>`}
  </div>
  <div class="eps" style="--n:${Math.min(Math.max(part.length, 2), 6)}">
${part.join('\n')}
  </div>
</section>`;
}).join('\n\n');

let lepas = '';
if (pendek.length === 1 && !arsip.length) {
  const v = pendek[0];
  lepas = `<section class="band koper">
  <a href="${tonton(v)}" ${luar}>${gambar(v, true)}</a>
  <div class="txt">
    <h2>${e(v.judul)}</h2>${v.teks ? `\n    <p>${e(v.teks)}</p>` : ''}
    <a class="pill i" href="${tonton(v)}" ${luar}>${main(16, 18)}Tonton</a>
  </div>
</section>`;
} else if (pendek.length || arsip.length) {
  const kartu = [...arsip.map(s => ({ url: s.playlist ? daftar(s) : tonton(s.part[0]), sampul: s.part[0], nama: s.nama, ket: `${s.part.length} part${jumlah(s.part) ? `, ${tulis(jumlah(s.part))} views` : ''}` })), ...pendek.map(v => ({ url: tonton(v), sampul: v, nama: v.judul, ket: v.tonton ? `${v.tonton} views` : '' }))];
  lepas = `<section class="band seri${kartu.length > 3 ? ' banyak' : kartu.length < 3 ? ' dua' : ''}" id="cerita-lainnya" style="--w:#b3202a">
  <div class="txt"><h2>Cerita lainnya</h2><p>Yang lama, tapi masih serem buat ditonton sekarang.</p></div>
  <div class="eps" style="--n:${Math.min(Math.max(kartu.length, 2), 6)}">
${kartu.map(k => `    <a class="ep" href="${k.url}" ${luar}>${gambar(k.sampul, true)}<span>${e(k.nama)}</span>${k.ket ? `<small>${e(k.ket)}</small>` : ''}</a>`).join('\n')}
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
for (const [tanda, isi] of Object.entries({ OG: og, TERBARU: terbaru, FILM: bioskop, VOTE: vote, SERI: seri, LEPAS: lepas, TOTAL: total >= 1e6 ? ` Video Nol Meter udah ditonton lebih dari ${tulis(total)} kali di YouTube.` : '' })) html = html.replace(`<!--${tanda}-->`, () => isi);
await rm('_site', { recursive: true, force: true });
await mkdir('_site');
await cp('favicon.svg', '_site/favicon.svg');
if (adaOg) await cp('og.png', '_site/og.png');
await writeFile('_site/index.html', html);
await writeFile('_og.html', html.replace('</head>', '<style>body{overflow:hidden}.say,#ikut,.ping,body>:not(header){display:none!important}.hero{display:grid!important;grid-template-columns:1fr!important;height:630px;padding:0!important;place-items:center}.mark{width:820px!important}*{animation:none!important}</style></head>'));
console.log(`Jadi: ${data.seri.length} seri, ${data.seri.reduce((n, s) => n + s.part.length, 0)} part, ${panjang.length} video panjang, ${pendek.length} video lain.`);
