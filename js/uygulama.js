/* ==========================================================
   Karadeniz Yöresel İfadeler Sözlüğü — uygulama
   Veriler: veri/ifadeler.csv ve veri/ceviriler.csv
   Sunucu, veritabanı veya yapay zekâ API'si kullanılmaz.
   ========================================================== */
'use strict';

/* ---------- Sabitler ---------- */
const MODELLER = ['ChatGPT', 'Gemini', 'Claude'];
const MODEL_RENK = { ChatGPT: 'var(--m-chatgpt)', Gemini: 'var(--m-gemini)', Claude: 'var(--m-claude)' };

const OLCUTLER = [
  { anahtar: 'anlamsal_dogruluk', ad: 'Anlamsal doğruluk',
    aciklama: 'Çevirinin kaynak ifadenin temel anlamını doğru biçimde aktarıp aktarmadığı.' },
  { anahtar: 'kulturel_anlam', ad: 'Kültürel anlamın korunması',
    aciklama: 'İfadedeki kültürel unsurların ve yöreye özgü anlamların hedef dile ne ölçüde yansıtıldığı.' },
  { anahtar: 'baglam_uygunlugu', ad: 'Bağlama uygunluk',
    aciklama: 'Çevirinin ifadenin kullanım bağlamına ve amaçlanan anlama uygun olup olmadığı.' },
  { anahtar: 'eksiksizlik', ad: 'Eksiksizlik',
    aciklama: 'Kaynak ifadedeki anlamlı unsurların korunup korunmadığı, bir unsurun atlanıp atlanmadığı.' },
  { anahtar: 'dogallik', ad: 'İngilizcede doğallık',
    aciklama: 'İngilizce çevirinin anlaşılır, akıcı ve doğal olup olmadığı.' },
];

const HATA_TURLERI = [
  { ad: 'Yanlış anlamlandırma', aciklama: 'İfadeye kaynaktakinden farklı bir anlam yüklenmesi.' },
  { ad: 'Sözcüğü sözcüğüne çeviri', aciklama: 'Bileşenlerin tek tek çevrilip ifadenin bütünsel anlamının kaçırılması.' },
  { ad: 'Kültürel anlam kaybı', aciklama: 'Temel anlam aktarılsa da yöreye özgü çağrışım ve kültürel yükün kaybolması.' },
  { ad: 'Eksiltme', aciklama: 'Kaynaktaki anlamlı bir unsurun çeviride atlanması.' },
  { ad: 'Yanıltıcı ekleme', aciklama: 'Kaynakta bulunmayan, okuru yanıltabilecek bilgi eklenmesi.' },
  { ad: 'Bağlama uygunsuzluk', aciklama: 'Çevirinin üslup veya kullanım bağlamı bakımından uymaması.' },
];

const PUAN_AD = ['Yetersiz', 'Kısmen', 'Yeterli'];
const SITE_ADI = 'Karadeniz Yöresel İfadeler Sözlüğü';

/* ---------- Veri deposu ---------- */
const veri = {
  yuklendi: false,
  ifadeler: [],
  sirali: [],
  ceviriler: [],
  ifadeyeGore: new Map(),
  modeller: [...MODELLER],
  yoreler: [],
  ornekVar: false,
};

/* ---------- Yardımcılar ---------- */
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Türkçe karakterleri sadeleştirir: "Uşağum" → "usagum". Arama ve eşleştirme için. */
function sadelestir(s) {
  return String(s ?? '')
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function anahtarYap(s) {
  return sadelestir(s).trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function sayi(x, basamak = 2) {
  if (x == null || Number.isNaN(x)) return '—';
  return x.toLocaleString('tr-TR', { minimumFractionDigits: basamak, maximumFractionDigits: basamak });
}

function ortalama(dizi) {
  const d = dizi.filter((x) => x != null);
  return d.length ? d.reduce((a, b) => a + b, 0) / d.length : null;
}

function standartSapma(dizi) {
  const d = dizi.filter((x) => x != null);
  if (d.length < 2) return null;
  const o = ortalama(d);
  return Math.sqrt(d.reduce((a, x) => a + (x - o) ** 2, 0) / (d.length - 1));
}

const renk = (m) => MODEL_RENK[m] || '#6b7b7a';

/* ---------- Simgeler ---------- */
const SIMGE = {
  uyari: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
  kitap: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14z"/><path d="M4 19.5A2.5 2.5 0 006.5 22H20v-5"/></svg>',
  grafik: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  terazi: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M5 21h14M6 7h12M6 7l-3 7a3 3 0 006 0zM18 7l-3 7a3 3 0 006 0z"/></svg>',
  kaynak: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
};

/* ==========================================================
   CSV okuma
   - Excel'in Türkçe sürümü ";" ile, diğerleri "," ile kaydeder: ikisi de desteklenir.
   - UTF-8 değilse Windows-1254 (Türkçe) kodlaması denenir.
   ========================================================== */
function metniCoz(tampon) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(tampon);
  } catch {
    return new TextDecoder('windows-1254').decode(tampon);
  }
}

function csvAyristir(metin) {
  metin = metin.replace(/^﻿/, '');
  const ilk = metin.split(/\r?\n/, 1)[0] || '';
  const say = (k) => ilk.split(k).length - 1;
  const ayrac = say('\t') > say(';') && say('\t') > say(',') ? '\t' : say(';') >= say(',') && say(';') > 0 ? ';' : ',';

  const satirlar = [];
  let satir = [], alan = '', tirnak = false;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (tirnak) {
      if (c === '"') {
        if (metin[i + 1] === '"') { alan += '"'; i++; } else tirnak = false;
      } else alan += c;
    } else if (c === '"') tirnak = true;
    else if (c === ayrac) { satir.push(alan); alan = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && metin[i + 1] === '\n') i++;
      satir.push(alan); satirlar.push(satir); satir = []; alan = '';
    } else alan += c;
  }
  if (alan !== '' || satir.length) { satir.push(alan); satirlar.push(satir); }

  const dolu = satirlar.filter((s) => s.some((x) => x.trim() !== ''));
  if (!dolu.length) return [];
  const basliklar = dolu[0].map(anahtarYap);
  return dolu.slice(1).map((s) => {
    const o = {};
    basliklar.forEach((b, i) => { if (b) o[b] = (s[i] ?? '').trim(); });
    return o;
  });
}

/* ---------- Satırları uygulama verisine çevirme ---------- */
function durumBelirle(s) {
  const d = sadelestir(s).trim();
  if (d.includes('ornek')) return 'ornek';
  if (['dogrulandi', 'dogrulanmis', 'evet', 'onaylandi'].includes(d)) return 'dogrulandi';
  return 'dogrulanmadi';
}

function modelBelirle(s) {
  const d = sadelestir(s).replace(/\s+/g, '');
  return MODELLER.find((m) => d.includes(sadelestir(m))) || String(s).trim();
}

function puanOku(s) {
  const t = String(s ?? '').trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 2 ? n : null;
}

function hatalariOku(s) {
  return String(s ?? '')
    .split(/[;,/|\n]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => HATA_TURLERI.find((t) => sadelestir(t.ad) === sadelestir(x))?.ad || x);
}

function veriyiKur(ifSatirlar, cevSatirlar) {
  veri.ifadeler = ifSatirlar
    .filter((r) => (r.ifade || '').trim())
    .map((r, i) => ({
      id: (r.id || '').trim() || String(i + 1),
      ifade: r.ifade.trim(),
      yore: r.yore || '',
      anlam: r.turkce_anlam || '',
      karsilik: r.ingilizce_karsilik || '',
      ornek: r.ornek_cumle || '',
      ornekCeviri: r.ornek_cumle_ingilizce || '',
      kaynak: r.kaynak || '',
      durum: durumBelirle(r.durum),
      not: r.not || '',
    }));
  veri.ifadeler.forEach((f) => {
    f.ara = sadelestir([f.ifade, f.anlam, f.karsilik, f.yore, f.ornek, f.ornekCeviri].join(' '));
  });
  veri.sirali = [...veri.ifadeler].sort((a, b) => a.ifade.localeCompare(b.ifade, 'tr'));

  veri.ceviriler = cevSatirlar
    .filter((r) => (r.ifade_id || '').trim() && (r.model || '').trim())
    .map((r) => {
      const puanlar = {};
      OLCUTLER.forEach((o) => { puanlar[o.anahtar] = puanOku(r[o.anahtar]); });
      const degerler = Object.values(puanlar);
      return {
        ifadeId: r.ifade_id.trim(),
        model: modelBelirle(r.model),
        surum: r.model_surumu || '',
        tarih: r.tarih || '',
        ceviri: r.ceviri || '',
        puanlar,
        toplam: degerler.every((x) => x != null) ? degerler.reduce((a, b) => a + b, 0) : null,
        hatalar: hatalariOku(r.hata_turleri),
        not: r.degerlendirici_notu || '',
      };
    });

  const ekModeller = [...new Set(veri.ceviriler.map((c) => c.model))].filter((m) => !MODELLER.includes(m));
  veri.modeller = [...MODELLER, ...ekModeller];

  veri.ifadeyeGore = new Map();
  veri.ceviriler.forEach((c) => {
    if (!veri.ifadeyeGore.has(c.ifadeId)) veri.ifadeyeGore.set(c.ifadeId, {});
    veri.ifadeyeGore.get(c.ifadeId)[c.model] = c;
  });

  veri.yoreler = [...new Set(veri.ifadeler.flatMap((f) => f.yore.split(',').map((s) => s.trim()).filter(Boolean)))]
    .sort((a, b) => a.localeCompare(b, 'tr'));
  veri.ornekVar = veri.ifadeler.some((f) => f.durum === 'ornek');
  veri.yuklendi = true;
}

function ifadeOrtalamasi(id) {
  const c = veri.ifadeyeGore.get(id) || {};
  return ortalama(Object.values(c).map((x) => x.toplam));
}

/* ==========================================================
   İstatistik: Friedman testi (ilişkili örneklemler, k sistem)
   ========================================================== */
function lnGamma(z) {
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function kikareP(x, df) {
  if (x <= 0) return 1;
  if (df === 2) return Math.exp(-x / 2);
  const a = df / 2, y = x / 2;
  let terim = 1 / a, toplam = terim;
  for (let n = 1; n < 1000; n++) {
    terim *= y / (a + n);
    toplam += terim;
    if (terim < toplam * 1e-14) break;
  }
  const P = toplam * Math.exp(-y + a * Math.log(y) - lnGamma(a));
  return Math.min(1, Math.max(0, 1 - P));
}

function friedman(bloklar) {
  const n = bloklar.length, k = bloklar[0]?.length || 0;
  if (n < 2 || k < 2) return null;
  const R = new Array(k).fill(0);
  let bag = 0;
  for (const b of bloklar) {
    const s = b.map((v, i) => ({ v, i })).sort((a, c) => a.v - c.v);
    let j = 0;
    while (j < k) {
      let t = j;
      while (t + 1 < k && s[t + 1].v === s[j].v) t++;
      const ortSira = (j + t + 2) / 2;
      for (let x = j; x <= t; x++) R[s[x].i] += ortSira;
      const adet = t - j + 1;
      bag += adet ** 3 - adet;
      j = t + 1;
    }
  }
  const Q0 = (12 / (n * k * (k + 1))) * R.reduce((a, r) => a + r * r, 0) - 3 * n * (k + 1);
  const C = 1 - bag / (n * (k ** 3 - k));
  if (C <= 1e-12) return { n, k, R, Q: null };
  const Q = Q0 / C;
  return { n, k, R, Q, df: k - 1, p: kikareP(Q, k - 1), W: Q / (n * (k - 1)) };
}

/* ==========================================================
   Ortak parçalar
   ========================================================== */
function durumRozeti(d) {
  if (d === 'ornek') return '<span class="rozet rozet-ornek">Örnek veri</span>';
  if (d === 'dogrulandi') return '<span class="rozet rozet-ok">✓ Doğrulandı</span>';
  return '<span class="rozet rozet-uyari">Doğrulanmadı</span>';
}

function puanEtiketi(p) {
  if (p == null) return '<span class="puan puan-yok">—</span>';
  const r = Math.max(0, Math.min(2, Math.round(p)));
  return `<span class="puan puan-${r}">${sayi(p, p % 1 ? 1 : 0)} · ${PUAN_AD[r]}</span>`;
}

function ornekUyarisi() {
  return `<div class="ornek-serit" role="note"><div class="kap">${SIMGE.uyari}
    <span>Bu sitede şu an <strong>örnek veriler</strong> gösterilmektedir. İfadeler, yapay zekâ çevirileri ve puanlar
    yalnızca tasarımı göstermek içindir; araştırma sonucu değildir.</span></div></div>`;
}

function cubuk(etiket, deger, enFazla, renkDeger, basamak = 2) {
  const yuzde = deger == null ? 0 : Math.max(0, Math.min(100, (deger / enFazla) * 100));
  return `<div class="cubuk-satir">
    <span class="cubuk-etiket" title="${h(etiket)}">${h(etiket)}</span>
    <span class="cubuk-iz" role="img" aria-label="${h(etiket)}: ${sayi(deger, basamak)} / ${enFazla}">
      <span class="cubuk" style="width:${yuzde}%;--renk:${renkDeger}"></span></span>
    <span class="cubuk-deger">${sayi(deger, basamak)}</span>
  </div>`;
}

function olcekSatiri(enFazla) {
  const adimlar = enFazla === 10 ? [0, 2, 4, 6, 8, 10] : [0, 0.5, 1, 1.5, 2];
  return `<div class="cubuk-olcek" aria-hidden="true"><span></span><span>${adimlar.map((a) => `<i>${sayi(a, a % 1 ? 1 : 0)}</i>`).join('')}</span><span></span></div>`;
}

function lejant(modeller) {
  return `<div class="lejant">${modeller.map((m) => `<span style="--renk:${renk(m)}"><i></i>${h(m)}</span>`).join('')}</div>`;
}

/* ==========================================================
   Sayfalar
   ========================================================== */
function manzaraSVG() {
  return `<svg class="manzara" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="sisG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#eef2ec" stop-opacity="0"/>
        <stop offset=".55" stop-color="#eef2ec" stop-opacity=".85"/>
        <stop offset="1" stop-color="#eef2ec" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path d="M0 120 L90 80 L170 105 L260 40 L340 92 L430 62 L520 100 L610 30 L700 88 L790 58 L880 96 L980 22 L1070 84 L1160 50 L1250 90 L1340 60 L1440 85 V260 H0Z" fill="#a9c2b4"/>
    <rect x="0" y="70" width="1440" height="70" fill="url(#sisG)"/>
    <path d="M0 160 C80 130 150 150 230 118 S380 140 460 112 600 146 690 120 840 150 930 118 1090 146 1180 120 1330 150 1440 128 V260 H0Z" fill="#6f9c78"/>
    <rect x="0" y="130" width="1440" height="50" fill="url(#sisG)" opacity=".6"/>
    <path d="M0 200 C160 168 300 196 450 178 S740 160 900 186 1200 170 1440 182 V260 H0Z" fill="#3f7a48"/>
    <g fill="none" stroke="#5c9a63" stroke-width="3" stroke-linecap="round" opacity=".55">
      <path d="M120 214 C220 198 320 210 420 202"/>
      <path d="M90 228 C210 212 330 224 460 214"/>
      <path d="M980 206 C1080 192 1180 204 1290 196"/>
      <path d="M940 222 C1060 206 1190 218 1330 210"/>
    </g>
    <path d="M0 236 C120 226 240 246 360 236 S600 226 720 236 960 246 1080 236 1320 226 1440 236 V260 H0Z" fill="#16566a"/>
    <path d="M0 246 C120 238 240 254 360 246 S600 238 720 246 960 254 1080 246 1320 238 1440 246 V260 H0Z" fill="#0e3a4a"/>
  </svg>`;
}

function anaSayfa() {
  const n = veri.ifadeler.length;
  const c = veri.ceviriler.filter((x) => x.ceviri).length;
  const p = veri.ceviriler.filter((x) => x.toplam != null).length;
  return `
  <section class="kahraman">
    ${manzaraSVG()}
    <div class="kap kahraman-ic">
      <p class="ust-baslik">TÜBİTAK 2209-A Araştırma Projesi</p>
      <h1>Doğu Karadeniz yöresel ifadeleri ve İngilizce karşılıkları</h1>
      <p class="giris">Belgelenmiş yöresel ifadelerin standart Türkçe açıklamaları, doğrulanmış İngilizce karşılıkları
        ve ChatGPT, Gemini, Claude çevirilerinin karşılaştırmalı değerlendirmesi.</p>
      <form class="arama buyuk" id="ana-arama" role="search">
        <label for="ana-arama-kutu" class="gizli">Sözlükte ara</label>
        <input id="ana-arama-kutu" type="search" placeholder="İfade, anlam veya İngilizce karşılık ara…" autocomplete="off">
        <button type="submit">Ara</button>
      </form>
    </div>
  </section>

  <section class="kap sayilar" aria-label="Özet sayılar">
    <div class="sayi-kart"><b>${n}</b><span>yöresel ifade</span></div>
    <div class="sayi-kart"><b>${c}</b><span>yapay zekâ çevirisi</span></div>
    <div class="sayi-kart"><b>${p}</b><span>puanlanmış çeviri</span></div>
  </section>

  <section class="kap kartlar">
    <a class="git-kart" href="#/sozluk">
      <span class="simge">${SIMGE.kitap}</span>
      <h2>Sözlük</h2>
      <p>Yöresel ifadeleri arayın; anlamlarını, İngilizce karşılıklarını ve kaynaklarını görün.</p>
      <span class="ok">Sözlüğe git →</span>
    </a>
    <a class="git-kart" href="#/bulgular">
      <span class="simge">${SIMGE.grafik}</span>
      <h2>Bulgular</h2>
      <p>Üç yapay zekâ sisteminin çeviri kalitesini ölçüt ölçüt karşılaştırın.</p>
      <span class="ok">Bulgulara git →</span>
    </a>
    <a class="git-kart" href="#/yontem">
      <span class="simge">${SIMGE.terazi}</span>
      <h2>Yöntem</h2>
      <p>İfadelerin nasıl seçildiğini ve çevirilerin nasıl puanlandığını öğrenin.</p>
      <span class="ok">Yönteme git →</span>
    </a>
  </section>`;
}

function anaSayfaBagla() {
  document.getElementById('ana-arama')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('ana-arama-kutu').value.trim();
    location.hash = '#/sozluk' + (q ? '?q=' + encodeURIComponent(q) : '');
  });
}

/* ---------- Sözlük ---------- */
function sozlukSayfasi(_, sorgu) {
  return `
  <section class="kap sayfa">
    <header class="sayfa-baslik">
      <h1>Sözlük</h1>
      <p>Yöresel ifadeyi, standart Türkçe anlamını ya da İngilizce karşılığını yazarak arayabilirsiniz.
        Türkçe karakter yazmanız gerekmez: “usak” yazınca “uşak” da bulunur.</p>
    </header>
    <div class="sozluk-arac">
      <div class="arama">
        <label class="gizli" for="sozluk-ara">Sözlükte ara</label>
        <input id="sozluk-ara" type="search" value="${h(sorgu.get('q') || '')}" placeholder="Ara…" autocomplete="off">
      </div>
      <label class="gizli" for="sozluk-yore">Yöre</label>
      <select id="sozluk-yore">
        <option value="">Tüm yöreler</option>
        ${veri.yoreler.map((y) => `<option value="${h(y)}">${h(y)}</option>`).join('')}
      </select>
      <label class="gizli" for="sozluk-sira">Sıralama</label>
      <select id="sozluk-sira">
        <option value="alfabe">Alfabetik (A–Z)</option>
        <option value="yuksek">Ortalama puan (yüksekten)</option>
        <option value="dusuk">Ortalama puan (düşükten)</option>
      </select>
    </div>
    <p id="sozluk-sonuc" class="sonuc-sayisi" aria-live="polite"></p>
    <ul id="sozluk-liste" class="madde-liste"></ul>
  </section>`;
}

function maddeKarti(f) {
  const cev = veri.ifadeyeGore.get(f.id) || {};
  const puanlar = veri.modeller
    .filter((m) => cev[m])
    .map((m) => `<span class="mini-puan" style="--renk:${renk(m)}"><b>${h(m)}</b>${cev[m].toplam == null ? '—' : sayi(cev[m].toplam, 0)}</span>`)
    .join('');
  return `<li><a class="madde-kart" href="#/ifade/${encodeURIComponent(f.id)}">
    <div class="mk-ust">
      <span class="mk-ifade">${h(f.ifade)}</span>
      ${f.yore ? `<span class="rozet rozet-yore">${h(f.yore)}</span>` : ''}
      ${durumRozeti(f.durum)}
    </div>
    <p class="mk-anlam">${h(f.anlam) || '<em>Açıklama girilmemiş</em>'}</p>
    ${f.karsilik ? `<p class="mk-en" lang="en">${h(f.karsilik)}</p>` : ''}
    ${puanlar ? `<div class="mk-puan" aria-label="Yapay zekâ toplam puanları (10 üzerinden)">${puanlar}</div>` : ''}
  </a></li>`;
}

function sozlukBagla() {
  const ara = document.getElementById('sozluk-ara');
  const yore = document.getElementById('sozluk-yore');
  const sira = document.getElementById('sozluk-sira');
  const liste = document.getElementById('sozluk-liste');
  const sonuc = document.getElementById('sozluk-sonuc');

  const ciz = () => {
    const terimler = sadelestir(ara.value).split(/\s+/).filter(Boolean);
    let sonuclar = veri.sirali.filter((f) =>
      terimler.every((t) => f.ara.includes(t)) &&
      (!yore.value || f.yore.split(',').map((s) => s.trim()).includes(yore.value)));
    if (sira.value !== 'alfabe') {
      const yon = sira.value === 'yuksek' ? -1 : 1;
      sonuclar = [...sonuclar].sort((a, b) => {
        const pa = ifadeOrtalamasi(a.id), pb = ifadeOrtalamasi(b.id);
        if (pa == null) return 1;
        if (pb == null) return -1;
        return yon * (pa - pb);
      });
    }
    sonuc.textContent = `${sonuclar.length} ifade gösteriliyor` +
      (sonuclar.length !== veri.ifadeler.length ? ` (toplam ${veri.ifadeler.length})` : '');
    liste.innerHTML = sonuclar.length
      ? sonuclar.map(maddeKarti).join('')
      : '<li class="bos-durum">Aramanıza uyan ifade bulunamadı.</li>';
  };

  ara.addEventListener('input', () => {
    ciz();
    history.replaceState(null, '', '#/sozluk' + (ara.value.trim() ? '?q=' + encodeURIComponent(ara.value.trim()) : ''));
  });
  yore.addEventListener('change', ciz);
  sira.addEventListener('change', ciz);
  ciz();
}

/* ---------- İfade (madde) sayfası ---------- */
function modelKarti(m, c) {
  if (!c) {
    return `<article class="model-kart" style="--renk:${renk(m)}">
      <header><h3>${h(m)}</h3></header>
      <p class="model-bos">Bu ifade için henüz çeviri girilmedi.</p>
    </article>`;
  }
  return `<article class="model-kart" style="--renk:${renk(m)}">
    <header>
      <h3>${h(m)}</h3>
      <span class="toplam-puan">${c.toplam == null ? '—' : sayi(c.toplam, c.toplam % 1 ? 1 : 0)}<small>/10</small></span>
    </header>
    <p class="ceviri-metin" lang="en">${c.ceviri ? '“' + h(c.ceviri) + '”' : '<em>Çeviri metni girilmemiş</em>'}</p>
    <dl class="olcut-liste">
      ${OLCUTLER.map((o) => `<div><dt>${h(o.ad)}</dt><dd>${puanEtiketi(c.puanlar[o.anahtar])}</dd></div>`).join('')}
    </dl>
    ${c.hatalar.length ? `<div class="hata-cipler" aria-label="Hata türleri">${c.hatalar.map((x) => `<span class="hata-cip">${h(x)}</span>`).join('')}</div>` : ''}
    ${c.not ? `<p class="deg-not">${h(c.not)}</p>` : ''}
    <footer>${[c.surum && 'Sürüm: ' + h(c.surum), c.tarih && 'Tarih: ' + h(c.tarih)].filter(Boolean).join(' · ') || 'Sürüm/tarih bilgisi girilmemiş'}</footer>
  </article>`;
}

function ifadeSayfasi([id]) {
  const i = veri.sirali.findIndex((f) => f.id === id);
  if (i < 0) return bulunamadi();
  const f = veri.sirali[i];
  const cev = veri.ifadeyeGore.get(f.id) || {};
  const onceki = veri.sirali[i - 1], sonraki = veri.sirali[i + 1];
  const dogru = f.durum === 'dogrulandi';
  sayfaBasligi = f.ifade;

  return `
  <article class="kap sayfa">
    <nav class="kirinti" aria-label="Konum"><a href="#/sozluk">← Sözlüğe dön</a></nav>
    <header class="madde-bas">
      ${f.yore ? `<p class="ust-baslik">${h(f.yore)}</p>` : ''}
      <h1>${h(f.ifade)}</h1>
      <span class="rozetler">${durumRozeti(f.durum)}</span>
    </header>

    <div class="madde-izgara">
      <section class="bilgi-kutu">
        <h2>Standart Türkçe açıklama</h2>
        <p>${h(f.anlam) || '<em>Açıklama girilmemiş</em>'}</p>
        ${f.ornek ? `<blockquote class="ornek-kullanim"><p>${h(f.ornek)}</p>
          ${f.ornekCeviri ? `<footer lang="en">${h(f.ornekCeviri)}</footer>` : ''}</blockquote>` : ''}
      </section>
      <section class="bilgi-kutu referans ${dogru ? '' : 'dogrulanmamis'}">
        <h2>İngilizce karşılık</h2>
        <p class="buyuk-en" lang="en">${h(f.karsilik) || '<em>Henüz girilmedi</em>'}</p>
        <p class="kucuk">${dogru
          ? 'İnsan değerlendiriciler tarafından hazırlanıp uzlaşıyla doğrulanan referans çeviri.'
          : '⚠ Bu karşılık henüz doğrulanmamıştır; kesin bilgi olarak kullanılmamalıdır.'}</p>
      </section>
    </div>

    <section class="kaynak-kutu">
      ${SIMGE.kaynak}
      <div>
        <h2>Kaynak</h2>
        <p>${h(f.kaynak) || '<em>Kaynak bilgisi girilmemiş</em>'}</p>
        ${f.not ? `<p class="kucuk">${h(f.not)}</p>` : ''}
      </div>
    </section>

    <section>
      <h2>Yapay zekâ çevirileri</h2>
      <p class="uyari-ince">${SIMGE.uyari.replace('<svg', '<svg width="18" height="18"')}
        <span>Aşağıdaki çeviriler yapay zekâ sistemlerinin çıktılarıdır; referans çeviri değildir.
        Puanlar 5 ölçüt × 0–2 puan üzerinden, toplam 10 puandır.</span></p>
      <div class="model-izgara">
        ${veri.modeller.filter((m) => cev[m] || MODELLER.includes(m)).map((m) => modelKarti(m, cev[m])).join('')}
      </div>
    </section>

    <nav class="onceki-sonraki" aria-label="Diğer ifadeler">
      ${onceki ? `<a href="#/ifade/${encodeURIComponent(onceki.id)}"><small>← Önceki</small><strong>${h(onceki.ifade)}</strong></a>` : ''}
      ${sonraki ? `<a class="sonraki" href="#/ifade/${encodeURIComponent(sonraki.id)}"><small>Sonraki →</small><strong>${h(sonraki.ifade)}</strong></a>` : ''}
    </nav>
  </article>`;
}

/* ---------- Bulgular ---------- */
function bulgularSayfasi() {
  const puanli = veri.ceviriler.filter((c) => c.toplam != null);
  const modeller = veri.modeller.filter((m) => veri.ceviriler.some((c) => c.model === m));
  const bas = `<header class="sayfa-baslik"><h1>Bulgular</h1>
    <p>Tüm grafikler veri dosyasındaki puanlardan otomatik hesaplanır. Yalnızca beş ölçütü de puanlanmış çeviriler dahil edilir.</p></header>`;

  if (!puanli.length) {
    return `<section class="kap sayfa">${bas}<div class="bos-durum">Henüz puanlanmış çeviri yok. Puanlar
      <code>veri/ceviriler.csv</code> dosyasına girildikçe bu sayfa dolacaktır.</div></section>`;
  }

  const modelVerisi = modeller.map((m) => {
    const c = puanli.filter((x) => x.model === m);
    const toplamlar = c.map((x) => x.toplam);
    const olcut = {};
    OLCUTLER.forEach((o) => { olcut[o.anahtar] = ortalama(c.map((x) => x.puanlar[o.anahtar])); });
    return {
      m, n: c.length, ort: ortalama(toplamlar), ss: standartSapma(toplamlar),
      min: toplamlar.length ? Math.min(...toplamlar) : null,
      max: toplamlar.length ? Math.max(...toplamlar) : null,
      olcut,
    };
  });

  /* Özet kartları */
  const ozet = `<div class="ozet-izgara">${modelVerisi.map((d) => `
    <div class="ozet-kart" style="--renk:${renk(d.m)}">
      <h3>${h(d.m)}</h3>
      <div class="buyuk-sayi">${sayi(d.ort)}<small> / 10</small></div>
      <p>Ortalama toplam puan${d.ss != null ? ` · SS ${sayi(d.ss)}` : ''}</p>
      <p>${d.n} çeviri · en düşük ${sayi(d.min, 0)} · en yüksek ${sayi(d.max, 0)}</p>
    </div>`).join('')}</div>`;

  /* Toplam puan grafiği */
  const toplamGrafik = `<div class="kutu">
    <h2>Ortalama toplam çeviri kalitesi</h2>
    <p class="kutu-aciklama">10 puan üzerinden, sistem başına ortalama.</p>
    ${modelVerisi.map((d) => cubuk(d.m, d.ort, 10, renk(d.m))).join('')}
    ${olcekSatiri(10)}
  </div>`;

  /* Ölçüt bazında */
  const olcutGrafik = `<div class="kutu">
    <h2>Ölçüt bazında ortalama puanlar</h2>
    <p class="kutu-aciklama">Her ölçüt 0 (yetersiz), 1 (kısmen) veya 2 (yeterli) puan alır.</p>
    ${lejant(modeller)}
    ${OLCUTLER.map((o) => `<div class="cubuk-grup"><h3>${h(o.ad)}</h3>
      ${modelVerisi.map((d) => cubuk(d.m, d.olcut[o.anahtar], 2, renk(d.m))).join('')}</div>`).join('')}
    ${olcekSatiri(2)}
  </div>`;

  /* Ek inceleme: kültürel anlam < anlamsal doğruluk? */
  const ekSatirlar = modelVerisi.map((d) => {
    const fark = d.olcut.kulturel_anlam != null && d.olcut.anlamsal_dogruluk != null
      ? d.olcut.kulturel_anlam - d.olcut.anlamsal_dogruluk : null;
    return `<tr><td><span class="rozet" style="background:color-mix(in srgb, ${renk(d.m)} 14%, white);color:${renk(d.m)}">${h(d.m)}</span></td>
      <td class="sayi">${sayi(d.olcut.anlamsal_dogruluk)}</td>
      <td class="sayi">${sayi(d.olcut.kulturel_anlam)}</td>
      <td class="sayi">${fark == null ? '—' : (fark > 0 ? '+' : '') + sayi(fark)}</td></tr>`;
  }).join('');
  const tumAnlam = ortalama(puanli.map((c) => c.puanlar.anlamsal_dogruluk));
  const tumKultur = ortalama(puanli.map((c) => c.puanlar.kulturel_anlam));
  const ekInceleme = `<div class="kutu">
    <h2>Ek inceleme: kültürel anlam ve anlamsal doğruluk</h2>
    <p class="kutu-aciklama">Kültürel anlamı koruma puanları, anlamsal doğruluk puanlarından daha düşük mü?</p>
    <div class="tablo-sar"><table>
      <thead><tr><th>Sistem</th><th class="sayi">Anlamsal</th><th class="sayi">Kültürel</th><th class="sayi">Fark</th></tr></thead>
      <tbody>${ekSatirlar}
        <tr><td><strong>Tümü</strong></td><td class="sayi"><strong>${sayi(tumAnlam)}</strong></td>
        <td class="sayi"><strong>${sayi(tumKultur)}</strong></td>
        <td class="sayi"><strong>${tumAnlam == null || tumKultur == null ? '—' : ((tumKultur - tumAnlam) > 0 ? '+' : '') + sayi(tumKultur - tumAnlam)}</strong></td></tr>
      </tbody></table></div>
    <p class="kucuk">Negatif fark, kültürel anlamın anlamsal doğruluktan daha düşük puanlandığını gösterir.
      Anlamlılık için eşleştirilmiş bir test (ör. Wilcoxon işaretli sıralar) istatistik yazılımında yapılmalıdır.</p>
  </div>`;

  /* Hata türleri */
  const tumHatalar = [...HATA_TURLERI.map((t) => t.ad),
    ...new Set(veri.ceviriler.flatMap((c) => c.hatalar).filter((x) => !HATA_TURLERI.some((t) => t.ad === x)))];
  const hataSay = (m, t) => veri.ceviriler.filter((c) => c.model === m && c.hatalar.includes(t)).length;
  const enCokHata = Math.max(1, ...tumHatalar.flatMap((t) => modeller.map((m) => hataSay(m, t))));
  const hataTablo = `<div class="kutu">
    <h2>Hata türlerinin dağılımı</h2>
    <p class="kutu-aciklama">Nitel analizde her çeviriye atanan hata türlerinin sayısı (bir çeviride birden fazla hata olabilir).</p>
    <div class="tablo-sar"><table>
      <thead><tr><th>Hata türü</th>${modeller.map((m) => `<th class="sayi" style="color:${renk(m)}">${h(m)}</th>`).join('')}<th class="sayi">Toplam</th></tr></thead>
      <tbody>${tumHatalar.map((t) => {
        const degerler = modeller.map((m) => hataSay(m, t));
        return `<tr><td>${h(t)}</td>${degerler.map((v, j) => `<td class="sayi"><span class="isi" style="display:inline-block;min-width:2.2em;padding:.1rem .4rem;background:color-mix(in srgb, ${renk(modeller[j])} ${Math.round((v / enCokHata) * 45)}%, white)">${v}</span></td>`).join('')}
          <td class="sayi"><strong>${degerler.reduce((a, b) => a + b, 0)}</strong></td></tr>`;
      }).join('')}</tbody></table></div>
  </div>`;

  /* Friedman */
  const tamBloklar = veri.ifadeler
    .map((f) => veri.ifadeyeGore.get(f.id) || {})
    .filter((c) => modeller.every((m) => c[m]?.toplam != null))
    .map((c) => modeller.map((m) => c[m].toplam));
  const fr = modeller.length >= 2 ? friedman(tamBloklar) : null;
  let friedmanHtml;
  if (!fr) {
    friedmanHtml = `<p class="kucuk">Test için en az 2 ifadenin tüm sistemlerde puanlanmış olması gerekir.</p>`;
  } else if (fr.Q == null) {
    friedmanHtml = `<p class="kucuk">Tüm puanlar eşit olduğundan test istatistiği hesaplanamadı.</p>`;
  } else {
    const anlamli = fr.p < 0.05;
    friedmanHtml = `
      <div class="istatistik">
        <div><b>χ²(${fr.df}) = ${sayi(fr.Q)}</b><span>Friedman istatistiği</span></div>
        <div><b>p ${fr.p < 0.001 ? '< 0,001' : '= ' + sayi(fr.p, 3)}</b><span>anlamlılık düzeyi</span></div>
        <div><b>${fr.n}</b><span>ifade (tüm sistemlerde puanlı)</span></div>
        <div><b>W = ${sayi(fr.W)}</b><span>Kendall uyum katsayısı (etki büyüklüğü)</span></div>
      </div>
      <p class="sonuc-cumle ${anlamli ? 'anlamli' : 'anlamsiz'}">${anlamli
        ? '<strong>H0 reddedilir (α = 0,05):</strong> sistemlerin toplam çeviri kalitesi puanları arasında istatistiksel olarak anlamlı bir farklılık vardır. Hangi sistemlerin farklılaştığını görmek için ikili karşılaştırmalar (ör. Bonferroni düzeltmeli Wilcoxon) yapılmalıdır.'
        : '<strong>H0 reddedilemez (α = 0,05):</strong> bu veriyle sistemlerin toplam puanları arasında istatistiksel olarak anlamlı bir farklılık saptanmadı.'}</p>
      <p class="kucuk">Ortalama sıralar: ${modeller.map((m, j) => `${h(m)} ${sayi(fr.R[j] / fr.n)}`).join(' · ')}</p>`;
  }
  const friedmanKutu = `<div class="kutu">
    <h2>Hipotez testi: Friedman testi</h2>
    <p class="kutu-aciklama">Aynı ifadeler her sistemde değerlendirildiği için ilişkili örneklem testi kullanılır.
      H0: Sistemlerin toplam çeviri kalitesi puanları arasında anlamlı fark yoktur.</p>
    ${friedmanHtml}
    <p class="kucuk">Bu hesap bir önizlemedir. Raporda kullanılacak değerler SPSS, R veya Jamovi gibi bir yazılımla doğrulanmalıdır.</p>
  </div>`;

  /* İfade bazında ısı tablosu */
  const isiRenk = (v) => {
    if (v == null) return 'var(--sis-2)';
    const t = v / 10;
    return `hsl(${Math.round(8 + t * 117)} ${Math.round(55 - t * 10)}% ${Math.round(86 - t * 6)}%)`;
  };
  const isiTablo = `<div class="kutu">
    <h2>İfade bazında toplam puanlar</h2>
    <p class="kutu-aciklama">Her hücre bir çevirinin 10 üzerinden toplam puanıdır. İfadeye tıklayarak ayrıntıları görebilirsiniz.</p>
    <div class="tablo-sar"><table>
      <thead><tr><th>İfade</th>${modeller.map((m) => `<th class="sayi" style="color:${renk(m)}">${h(m)}</th>`).join('')}<th class="sayi">Ortalama</th></tr></thead>
      <tbody>${veri.sirali.map((f) => {
        const c = veri.ifadeyeGore.get(f.id) || {};
        return `<tr><td class="tablo-ifade"><a href="#/ifade/${encodeURIComponent(f.id)}">${h(f.ifade)}</a></td>
          ${modeller.map((m) => {
            const v = c[m]?.toplam ?? null;
            return `<td class="sayi"><span class="isi" style="display:inline-block;min-width:2.4em;padding:.15rem .4rem;background:${isiRenk(v)}">${v == null ? '—' : sayi(v, v % 1 ? 1 : 0)}</span></td>`;
          }).join('')}
          <td class="sayi">${sayi(ifadeOrtalamasi(f.id), 1)}</td></tr>`;
      }).join('')}</tbody></table></div>
  </div>`;

  return `<section class="kap sayfa">${bas}${ozet}
    <div class="iki-sutun"><div>${toplamGrafik}${ekInceleme}</div><div>${olcutGrafik}</div></div>
    ${friedmanKutu}${hataTablo}${isiTablo}</section>`;
}

/* ---------- Yöntem ---------- */
function yontemSayfasi() {
  return `<section class="kap sayfa">
    <header class="sayfa-baslik"><h1>Yöntem</h1>
      <p>Araştırma, belge temelli, karşılaştırmalı ve karma yöntemli bir çalışmadır. Aynı kaynak ifadeler üç yapay zekâ
      sistemiyle aynı yönerge kullanılarak çevrilir; çıktılar insan değerlendiriciler tarafından puanlanır.</p></header>

    <div class="kutu"><h2>Araştırma süreci</h2>
      <ol class="adimlar">
        <li><h3>Veri setinin oluşturulması</h3><p>TDK Derleme Sözlüğü temel alınarak, gerektiğinde Doğu Karadeniz ağızları üzerine akademik yayınlarla desteklenen 50 yöresel ifade belirlenir. Kaynağı ve yöresel bağlantısı doğrulanamayan ifadeler veri setine alınmaz.</p></li>
        <li><h3>Pilot uygulama</h3><p>Sınırlı sayıda ifadeyle yönergenin ve puanlama ölçütlerinin uygulanabilirliği kontrol edilir.</p></li>
        <li><h3>Çeviri çıktılarının toplanması</h3><p>Her ifade ChatGPT, Gemini ve Claude'a aynı yönerge ve aynı bağlamsal bilgiyle, her seferinde yeni bir sohbette sunulur. Model/sürüm bilgisi, tarih ve yönerge kaydedilir. Toplam 150 çeviri çıktısı elde edilir.</p></li>
        <li><h3>Değerlendirme</h3><p>Çıktılar, insan değerlendiricilerin hazırlayıp uzlaştığı referans çevirilerle karşılaştırılarak beş ölçüt üzerinden puanlanır; hatalar nitel olarak sınıflandırılır.</p></li>
        <li><h3>Analiz ve sözlük</h3><p>Puanlar betimsel istatistiklerle özetlenir ve ilişkili örneklem testiyle (ör. Friedman) karşılaştırılır. Bulgular bu dijital sözlük prototipine dönüştürülür.</p></li>
      </ol>
    </div>

    <div class="kutu"><h2>Değerlendirme ölçütleri</h2>
      <p class="kutu-aciklama">Her çeviri beş ölçütte 0–2 puan alır; toplam puan 10 üzerindendir.</p>
      <div class="tablo-sar"><table>
        <thead><tr><th>Ölçüt</th><th>Neyi değerlendirir?</th></tr></thead>
        <tbody>${OLCUTLER.map((o) => `<tr><td><strong>${h(o.ad)}</strong></td><td>${h(o.aciklama)}</td></tr>`).join('')}</tbody>
      </table></div>
      <div class="olcek-izgara">
        <div style="background:#fbe4de;color:var(--kotu)"><b>0</b>Yetersiz veya yanlış aktarım</div>
        <div style="background:#fbefd6;color:#8c6110"><b>1</b>Kısmen doğru aktarım</div>
        <div style="background:#e0f0e1;color:var(--iyi)"><b>2</b>Yeterli ve doğru aktarım</div>
      </div>
    </div>

    <div class="iki-sutun">
      <div class="kutu"><h2>Hata türleri</h2>
        <ul class="liste-temiz">${HATA_TURLERI.map((t) => `<li><strong>${h(t.ad)}:</strong> ${h(t.aciklama)}</li>`).join('')}</ul>
      </div>
      <div class="kutu"><h2>Kontrol önlemleri</h2>
        <ul class="liste-temiz">
          <li>Üç sistemde de aynı yönerge ve aynı bağlamsal bilgi kullanılır.</li>
          <li>Çıktılar yeni sohbetlerde alınır; önceki sohbet bağlamının etkisi azaltılır.</li>
          <li>Model/sürüm bilgisi ve tarih kaydedilir; 150 çıktı kısa sürede (ör. bir hafta) toplanır.</li>
          <li>Puanlama anahtarı önceden tanımlanır; mümkünse iki değerlendirici bağımsız puanlar, görüş ayrılıkları uzlaşıyla çözülür.</li>
          <li>Çıktıların %20'si iki hafta sonra yeniden puanlanır; ağırlıklı kappa 0,60'ın altındaysa ölçütler netleştirilir.</li>
          <li>BLEU/METEOR gibi otomatik ölçütler yalnızca yardımcı analiz olarak kullanılır.</li>
        </ul>
      </div>
    </div>
  </section>`;
}

/* ---------- Hakkında ---------- */
function hakkindaSayfasi() {
  const kisi = (ad, rol) => {
    const bas = ad.split(' ').filter(Boolean);
    const harf = (bas[0][0] + (bas.length > 1 ? bas[bas.length - 1][0] : '')).toLocaleUpperCase('tr');
    return `<div class="kisi"><div class="avatar" aria-hidden="true">${h(harf)}</div><strong>${h(ad)}</strong><span>${h(rol)}</span></div>`;
  };
  // Proje önerisindeki (PDF) kaynakçanın birebir aynısı; değiştirmeyin.
  const kaynaklar = [
    'Atkins, B. T. S., & Rundell, M. (2008). The Oxford guide to practical lexicography. Oxford University Press.',
    'Baker, M. (2018). In other words: A coursebook on translation (3rd ed.). Routledge.',
    'Baniata, L. H., Ampomah, I. K. E., & Park, S. (2021). A transformer-based neural machine translation model for Arabic dialects that utilizes subword units. Sensors, 21(19), Article 6509. <a href="https://doi.org/10.3390/s21196509" rel="noopener">https://doi.org/10.3390/s21196509</a>',
    'Delihasanoğlu Çiftci, E. (2024). Akçakoca ağzındaki bazı kelimelerin derlenmesi ve semantik olarak incelenmesi. Türk Dünyası Dil ve Edebiyat Dergisi, 58, 115–134. <a href="https://doi.org/10.24155/tdk.2024.241" rel="noopener">https://doi.org/10.24155/tdk.2024.241</a>',
    'Faheem, M. A., Wassif, K. T., Bayomi, H., & Abdou, S. M. (2024). Improving neural machine translation for low resource languages through non-parallel corpora: A case study of Egyptian dialect to modern standard Arabic translation. Scientific Reports, 14, Article 2265. <a href="https://doi.org/10.1038/s41598-023-51090-4" rel="noopener">https://doi.org/10.1038/s41598-023-51090-4</a>',
    'Freitag, M., Foster, G., Grangier, D., Ratnakar, V., Tan, Q., & Macherey, W. (2021). Experts, errors, and context: A large-scale study of human evaluation for machine translation. Transactions of the Association for Computational Linguistics, 9, 1460–1474. <a href="https://doi.org/10.1162/tacl_a_00437" rel="noopener">https://doi.org/10.1162/tacl_a_00437</a>',
    'Kalaš, F., & Lipták, P. (2025). AI and the translation of idioms – Challenges, success, and a corpus perspective. Jazykovedný časopis, 76(1), 258–267. <a href="https://doi.org/10.2478/jazcas-2025-0023" rel="noopener">https://doi.org/10.2478/jazcas-2025-0023</a>',
    'Landau, S. I. (2001). Dictionaries: The art and craft of lexicography (2nd ed.). Cambridge University Press.',
    'Mirzakhalov, J., vd. (2021). A large-scale study of machine translation in Turkic languages. Proceedings of EMNLP 2021, 5876–5890.',
    'Moslehpour, R. (2025). Idiomatic expressions in English-to-Persian translation: Human vs. AI performance. International Journal of Linguistics and Translation Studies, 6(3), 26–40. <a href="https://doi.org/10.36892/ijlts.v6i3.598" rel="noopener">https://doi.org/10.36892/ijlts.v6i3.598</a>',
    'Newmark, P. (1988). A textbook of translation. Prentice Hall.',
    'Nida, E. A. (1964). Toward a science of translating. Brill.',
    'Noriega-Santiáñez, L., & Corpas Pastor, G. (2025). Measuring creative phraseology in literature: Machine translation systems versus large language models. Yearbook of Phraseology, 16(1), 125–152. <a href="https://doi.org/10.1515/phras-2025-0006" rel="noopener">https://doi.org/10.1515/phras-2025-0006</a>',
    'Orta ve Doğu Karadeniz ağızlarında görülen deyimler üzerine bir değerlendirme (2008). <a href="https://turkishstudies.net/DergiTamDetay.aspx?ID=353" rel="noopener">https://turkishstudies.net/DergiTamDetay.aspx?ID=353</a>',
    'Pramartha, C., Purnama, M. J., Sarasvananda, I. B. G., Arka, I. W., & Watiniasih, N. L. (2026). Designing and evaluating a community-based digital dictionary system for the Balinese language: An IT innovation adoption study. International Journal of Electrical and Computer Engineering, 16(3), 1369–1381. <a href="https://doi.org/10.11591/ijece.v16i3.pp1369-1381" rel="noopener">https://doi.org/10.11591/ijece.v16i3.pp1369-1381</a>',
    'Sebzecioğlu, T., & Koç, B. (2025). Büyük dil modellerinin kültür-bağımlı Türkçe kalıp sözleri İngilizceye aktarma yeterliliği üzerine bir inceleme. Nevşehir Hacı Bektaş Veli Üniversitesi SBE Dergisi, YZ (AI) ve Gelecek Perspektifler, 119–141. <a href="https://doi.org/10.30783/nevsosbilen.1753223" rel="noopener">https://doi.org/10.30783/nevsosbilen.1753223</a>',
    'Tannous, B., & Haider, A. S. (2025). Assessing the accuracy of AI tools (Google Translate and Gemini) in translating Arabic idiomatic expressions and proverbs into English. International Journal on Artificial Intelligence Tools, 34(4–5). <a href="https://doi.org/10.1142/S0218213025500162" rel="noopener">https://doi.org/10.1142/S0218213025500162</a>',
    'Türk Dil Kurumu. (t.y.). Derleme Sözlüğü. <a href="https://sozluk.gov.tr/" rel="noopener">https://sozluk.gov.tr/</a>',
    'UNESCO. (2003). Convention for the safeguarding of the intangible cultural heritage. <a href="https://ich.unesco.org/en/convention" rel="noopener">https://ich.unesco.org/en/convention</a>',
  ];
  return `<section class="kap sayfa">
    <header class="sayfa-baslik"><h1>Hakkında</h1>
      <p>Doğu Karadeniz Yöresel İfadelerinin İngilizceye Yapay Zekâ Destekli Çevirisinin Değerlendirilmesi ve Dijital Sözlük Tasarımı</p></header>

    <div class="kutu"><h2>Proje</h2>
      <p>Yöresel ifadeler sözcük anlamlarının yanı sıra kültürel bilgi, yerel kullanım ve bağlamsal anlam da taşır. Bu proje,
      Doğu Karadeniz yöresine ait belgelenmiş ifadelerin İngilizceye çevrilmesinde ChatGPT, Gemini ve Claude sistemlerinin
      performansını karşılaştırır ve bulguları bu aranabilir dijital sözlük prototipine dönüştürür. Proje, TÜBİTAK'ın
      <strong>Kültürel Miras</strong> ve <strong>Yapay Zekâ</strong> öncelikli alanlarıyla ilişkilidir.</p>
      <p class="kucuk">Dijital sözlükte her ifadenin kaynağı gösterilir; doğrulanmamış karşılıklar kesin bilgi olarak sunulmaz.</p>
      <div class="anahtar-kelimeler">
        ${['Doğu Karadeniz ağızları', 'yöresel ifadeler', 'yapay zekâ destekli çeviri', 'çeviri değerlendirmesi', 'dijital sözlük']
          .map((k) => `<span class="rozet">${k}</span>`).join('')}
      </div>
    </div>

    <div class="kutu"><h2>Ekip</h2>
      <div class="ekip-izgara">
        ${kisi('Begüm Akgün', 'Araştırmacı')}
        ${kisi('Halise Özkal', 'Araştırmacı')}
        ${kisi('Selin Merve Kocagöz', 'Araştırmacı')}
        ${kisi('Eren Doğukan Keleş', 'Danışman')}
      </div>
      <p class="kucuk" style="margin-top:1rem">İstanbul Sağlık ve Teknoloji Üniversitesi · TÜBİTAK 2209-A Üniversite Öğrencileri Araştırma Projeleri Destekleme Programı</p>
    </div>

    <div class="kutu"><h2>Kaynakça</h2><ol class="kaynakca">${kaynaklar.map((k) => `<li>${k}</li>`).join('')}</ol></div>
  </section>`;
}

function bulunamadi() {
  sayfaBasligi = 'Sayfa bulunamadı';
  return `<section class="kap sayfa"><div class="bos-durum"><h1>Sayfa bulunamadı</h1>
    <p>Aradığınız sayfa ya da ifade mevcut değil.</p><p><a href="#/sozluk">Sözlüğe dön</a></p></div></section>`;
}

/* ==========================================================
   Yönlendirme
   ========================================================== */
const SAYFALAR = {
  '': { fn: anaSayfa, baslik: null, bagla: anaSayfaBagla },
  sozluk: { fn: sozlukSayfasi, baslik: 'Sözlük', bagla: sozlukBagla },
  ifade: { fn: ifadeSayfasi, baslik: 'İfade' },
  bulgular: { fn: bulgularSayfasi, baslik: 'Bulgular' },
  yontem: { fn: yontemSayfasi, baslik: 'Yöntem' },
  hakkinda: { fn: hakkindaSayfasi, baslik: 'Hakkında' },
};
let sayfaBasligi = null;

function yonlendir() {
  if (!veri.yuklendi) return;
  const ham = location.hash.replace(/^#\/?/, '');
  const [yol, sorgu = ''] = ham.split('?');
  let parcalar;
  try { parcalar = yol.split('/').filter(Boolean).map(decodeURIComponent); } catch { parcalar = []; }
  const ad = parcalar[0] || '';
  const sayfa = SAYFALAR[ad] || { fn: bulunamadi };

  sayfaBasligi = sayfa.baslik;
  const main = document.getElementById('icerik');
  const icerik = sayfa.fn(parcalar.slice(1), new URLSearchParams(sorgu));
  main.innerHTML = (veri.ornekVar ? ornekUyarisi() : '') + icerik;
  sayfa.bagla?.();

  document.title = sayfaBasligi ? `${sayfaBasligi} · ${SITE_ADI}` : SITE_ADI;
  const aktif = ad === 'ifade' ? 'sozluk' : ad;
  document.querySelectorAll('#ana-menu a').forEach((a) => {
    const evet = a.dataset.yol === aktif;
    a.classList.toggle('aktif', evet);
    if (evet) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  menuKapat();
  window.scrollTo(0, 0);
}

/* ---------- Mobil menü ---------- */
function menuKapat() {
  document.getElementById('ana-menu').classList.remove('acik');
  document.querySelector('.menu-dugme').setAttribute('aria-expanded', 'false');
}
document.querySelector('.menu-dugme').addEventListener('click', (e) => {
  const menu = document.getElementById('ana-menu');
  const acik = menu.classList.toggle('acik');
  e.currentTarget.setAttribute('aria-expanded', String(acik));
});

/* ==========================================================
   Başlangıç: veri dosyalarını yükle
   ========================================================== */
async function dosyaGetir(yol) {
  const yanit = await fetch(yol, { cache: 'no-cache' });
  if (!yanit.ok) throw new Error(`${yol} bulunamadı (HTTP ${yanit.status}).`);
  return metniCoz(await yanit.arrayBuffer());
}

function yuklemeHatasi(hata) {
  const dosyaModu = location.protocol === 'file:';
  document.getElementById('icerik').innerHTML = `<section class="kap sayfa"><div class="hata-kutu">
    <h1>Veriler yüklenemedi</h1>
    ${dosyaModu
      ? `<p>Site, dosyaya çift tıklanarak açılmış görünüyor. Tarayıcılar güvenlik nedeniyle bu durumda veri dosyalarını okumaz.</p>
         <p>Çözüm: proje klasöründe bir terminal açıp <code>python3 -m http.server 8000</code> komutunu çalıştırın,
         ardından tarayıcıda <code>http://localhost:8000</code> adresini açın.</p>`
      : `<p>${h(hata.message)}</p><p><code>veri/ifadeler.csv</code> ve <code>veri/ceviriler.csv</code> dosyalarının yerinde olduğundan emin olun.</p>`}
    <div class="dosya-alani">
      <p>Ya da iki CSV dosyasını buradan seçerek önizleyin:</p>
      <input type="file" id="dosya-sec" accept=".csv,text/csv" multiple>
      <p id="dosya-durum" class="kucuk" aria-live="polite"></p>
    </div>
  </div></section>`;

  document.getElementById('dosya-sec').addEventListener('change', async (e) => {
    let ifSatir = null, cevSatir = null;
    for (const dosya of e.target.files) {
      const satirlar = csvAyristir(metniCoz(await dosya.arrayBuffer()));
      const anahtarlar = Object.keys(satirlar[0] || {});
      if (anahtarlar.includes('ifade_id')) cevSatir = satirlar;
      else if (anahtarlar.includes('ifade')) ifSatir = satirlar;
    }
    const durum = document.getElementById('dosya-durum');
    if (!ifSatir) { durum.textContent = 'ifadeler.csv bulunamadı. İki dosyayı birlikte seçin.'; return; }
    veriyiKur(ifSatir, cevSatir || []);
    yonlendir();
  });
}

async function basla() {
  window.addEventListener('hashchange', yonlendir);
  try {
    const [ifMetin, cevMetin] = await Promise.all([dosyaGetir('veri/ifadeler.csv'), dosyaGetir('veri/ceviriler.csv')]);
    veriyiKur(csvAyristir(ifMetin), csvAyristir(cevMetin));
  } catch (hata) {
    console.error(hata);
    yuklemeHatasi(hata);
    return;
  }
  yonlendir();
}

basla();
