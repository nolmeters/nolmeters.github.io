// Ambil daftar video terbaru dari YouTube, lalu masukkan part baru ke data.json.
// Butuh YT_API_KEY (YouTube Data API v3), disimpan di Settings > Secrets repo ini.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const WARNA = ['#4a1030', '#0f3a34', '#3b2608', '#241d4a', '#16307a', '#0d2530'];
const norm = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const rapi = t => (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase()) : t).trim();
// Emoji huruf seperti 🅰 🅱 🅲 atau Ⓐ dibaca sebagai "A. "
const huruf = t => t.replace(/([\u{1F170}-\u{1F173}]|[\u{1F150}-\u{1F153}]|[\u{1F130}-\u{1F133}]|[\u{24B6}-\u{24B9}])\u{FE0F}?[.):]?[ \t]*/gu, (_, c) => { const n = c.codePointAt(0); return 'ABCD'[n < 0x3000 ? n - 0x24b6 : (n - 0x1f130) % 32] + '. '; });
const bersih = t => t.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

// "Judul umpan | Nama Seri Part 3 TAMAT" -> { seri, no, tamat, umpan }
export function baca(judulAsli, seriAda) {
  const judul = bersih(judulAsli), bagian = judul.split('|').map(s => s.trim()).filter(Boolean);
  const no = Number(judul.match(/\bpart\s*(\d+)/i)?.[1]) || null, tamat = /\btamat\b/i.test(judul);
  const kenal = seriAda.find(s => ` ${norm(judul)} `.includes(` ${norm(s.nama)} `));
  let seri = kenal?.nama;
  if (!seri && bagian.length > 1) seri = bagian.at(-1).match(/^(.+?)[\s:,-]*\b(?:part\s*\d+|tamat)\b/i)?.[1];
  const umpan = bagian.find(b => !seri || !norm(b).includes(norm(seri)) || !/\b(?:part\s*\d+|tamat)\b/i.test(b)) ?? judul;
  return { seri: seri && (kenal ? seri : rapi(seri)), no, tamat, umpan };
}

// Kalimat pembuka dari deskripsi, tanpa tagar, link, pilihan A/B/C, dan daftar bab.
// Seri baru: dua kalimat dari paragraf terpanjang. Video panjang: tiga kalimat dari paragraf pertama.
export const ringkas = (ket, panjang) => {
  const p = ket.split(/\n\s*\n/).filter(t => !/[#@]|https?:|^\s*\d+:\d\d|^[^\p{L}\p{N}\n]*[A-D][.):]/mu.test(huruf(t))).map(bersih).filter(t => t.length >= 40);
  const isi = (panjang ? p : p.sort((a, b) => b.length - a.length))[0] ?? '';
  return (isi.match(/[^.!?]+[.!?]+/g) ?? [isi]).slice(0, panjang ? 3 : 2).join('').trim();
};

// video: [{ id, judul, tayang, detik, ket }]. Mengembalikan daftar perubahan; data diubah langsung.
export function gabung(data, video) {
  const punya = new Set([...data.seri.flatMap(s => s.part), ...data.lepas].map(v => v.id));
  const ubah = [];
  for (const v of [...video].sort((a, b) => a.tayang.localeCompare(b.tayang))) {
    if (punya.has(v.id)) continue;
    const { seri: nama, no, tamat, umpan } = baca(v.judul, data.seri), panjang = v.detik > 180;
    if (!nama || panjang) {
      data.lepas.unshift({ id: v.id, judul: umpan, ...(panjang && { panjang }) });
      ubah.push(`Video lain: ${umpan}`);
      continue;
    }
    let s = data.seri.find(x => x.nama === nama);
    if (!s) {
      const dipakai = data.seri.slice(0, 3).map(x => x.warna);
      s = { nama, warna: WARNA.find(w => !dipakai.includes(w)), teks: ringkas(v.ket ?? '') || umpan, tamat: false, part: [] };
      data.seri.unshift(s);
    }
    const nomor = no ?? Math.max(0, ...s.part.map(p => p.no)) + 1;
    s.part = s.part.filter(p => p.no !== nomor); // upload ulang menggantikan yang lama
    s.part.push({ no: nomor, id: v.id, judul: umpan });
    s.part.sort((a, b) => a.no - b.no);
    if (tamat) s.tamat = true;
    ubah.push(`${nama} Part ${nomor}${tamat ? ' (tamat)' : ''}`);
  }
  return ubah;
}

// Deskripsi part berisi "A. ... B. ... C. ..." (boleh pakai emoji huruf), dan deskripsi part berikutnya menyebut "Kalian milih A".
export const opsi = ket => {
  const o = Object.fromEntries([...huruf(ket).matchAll(/^[^\p{L}\p{N}\n]*([A-D])[.):]\s*(.+)$/gmu)].map(m => [m[1], bersih(m[2])]));
  return o.A && o.B && o.C ? { A: o.A, B: o.B, C: o.C, ...(o.D && { D: o.D }) } : null;
};
export const menang = teks => huruf(teks).match(/\b(?:kalian\s+(?:yang\s+|paling banyak\s+)?(?:milih|pilih|memilih)|menang(?:nya)?|hasil vote(?:\s+part\s*\d+)?)\s*:?\s+([A-D])\b(?!\s*(?:,|\/|atau)[\s,]*(?:atau\s+)?[A-D]\b)/i)?.[1].toUpperCase();
// Kalau hurufnya nggak disebut ("Kalian milih jujur"), cocokkan katanya dengan pilihan part sebelumnya. Kalimat tanya dan yang meragukan dilewati.
const kata = t => t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.map(k => k.replace(/(?<=...)nya$/, '')) ?? [];
export const menangKata = (teks, o) => {
  const m = o && teks.match(/\bkalian\s+(?:yang\s+|paling banyak\s+)?(?:milih|pilih|memilih)\b([^.!?\n]*)([.!?\n]|$)/i);
  if (!m || m[2] === '?' || /\batau\b/i.test(m[1])) return;
  const isi = Object.entries(o).map(([h, t]) => [h, kata(t)]), ucap = new Set(kata(m[1]));
  const kena = isi.filter(([h, k]) => k.some(x => ucap.has(x) && !isi.some(([g, l]) => g !== h && l.includes(x))));
  return kena.length === 1 ? kena[0][0] : undefined;
};
const kecil = t => t[0].toLowerCase() + t.slice(1);
const jam = d => [Math.floor(d / 3600), Math.floor(d / 60) % 60, d % 60].filter((n, i) => i || n).map((n, i) => (i ? String(n).padStart(2, '0') : n)).join(':');
export const bulat = n => (n >= 1e6 ? `${String(Math.floor(n / 1e5) / 10).replace('.', ',')} juta` : n >= 1e4 ? `${Math.floor(n / 1e3)} ribu` : '');

// Segarkan jumlah penonton, hasil vote, pilihan yang sedang divote, dan video terbaru.
export function segarkan(data, video) {
  const cari = new Map(video.map(v => [v.id, v]));
  for (const s of data.seri) {
    s.part.forEach((p, i) => {
      const v = cari.get(p.id), lalu = s.part[i - 1];
      if (!v) return;
      if (bulat(v.tonton)) p.tonton = bulat(v.tonton);
      const o = lalu && opsi(cari.get(lalu.id)?.ket ?? ''), kabar = `${v.judul}\n${v.ket}`, huruf = menang(kabar) ?? menangKata(kabar, o);
      if (lalu && !lalu.pilih && o?.[huruf]) lalu.pilih = { huruf, teks: kecil(o[huruf]) };
    });
    const vote = s.tamat ? null : opsi(cari.get(s.part.at(-1)?.id)?.ket ?? '');
    if (vote) s.vote = vote; else delete s.vote;
  }
  for (const l of data.lepas) if (cari.has(l.id) && bulat(cari.get(l.id).tonton)) l.tonton = bulat(cari.get(l.id).tonton);
  // Video panjang ikut judul dan deskripsi di YouTube, dan hilang dari website kalau dihapus atau diprivat.
  data.lepas = data.lepas.filter(l => !l.panjang || cari.has(l.id) || video.length >= 50);
  for (const l of data.lepas.filter(l => l.panjang && cari.has(l.id))) {
    const v = cari.get(l.id), { umpan, no } = baca(v.judul, data.seri);
    Object.assign(l, { judul: umpan, no: no ?? undefined, durasi: jam(v.detik), teks: ringkas(v.ket, true) });
  }
  const film = new Set(data.lepas.filter(l => l.panjang).map(l => l.id));
  const baru = video.filter(v => !film.has(v.id)).sort((a, b) => b.tayang.localeCompare(a.tayang))[0];
  if (baru) data.terbaru = baru.id;
}

const detik = d => { const m = d.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };

export async function ambil(channel, kunci, minta = fetch) {
  const api = async (jalur, q) => {
    const r = await minta(`https://www.googleapis.com/youtube/v3/${jalur}?${new URLSearchParams(q)}`, { headers: { 'X-goog-api-key': kunci } });
    if (!r.ok) throw new Error(`YouTube menjawab ${r.status} untuk ${jalur}`);
    return r.json();
  };
  const ch = await api('channels', { part: 'contentDetails', forHandle: channel });
  const uploads = ch.items?.[0]?.contentDetails.relatedPlaylists.uploads;
  if (!uploads) throw new Error(`Channel ${channel} tidak ketemu`);
  const isi = (await api('playlistItems', { part: 'snippet,status,contentDetails', playlistId: uploads, maxResults: 50 })).items
    .filter(i => i.status.privacyStatus === 'public');
  if (!isi.length) return [];
  const info = await api('videos', { part: 'contentDetails,statistics', id: isi.map(i => i.contentDetails.videoId).join(','), maxResults: 50 });
  const rinci = new Map(info.items.map(i => [i.id, i]));
  return isi.filter(i => rinci.has(i.contentDetails.videoId)).map(i => ({
    id: i.contentDetails.videoId, judul: i.snippet.title, ket: i.snippet.description ?? '',
    tayang: i.contentDetails.videoPublishedAt ?? i.snippet.publishedAt,
    detik: detik(rinci.get(i.contentDetails.videoId).contentDetails.duration),
    tonton: Number(rinci.get(i.contentDetails.videoId).statistics?.viewCount ?? 0),
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const kunci = process.env.YT_API_KEY;
  if (!kunci) { console.log('::warning::YT_API_KEY belum dipasang, jadi update otomatis dilewati.'); process.exit(0); }
  const awal = await readFile('data.json', 'utf8'), data = JSON.parse(awal);
  const video = await ambil(data.channel, kunci), ubah = gabung(data, video);
  segarkan(data, video);
  const akhir = JSON.stringify(data, null, 2) + '\n';
  if (akhir !== awal) await writeFile('data.json', akhir);
  console.log(`${video.length} video terbaca.`, ubah.length ? 'Ditambahkan:\n- ' + ubah.join('\n- ') : 'Nggak ada video baru.');
}
