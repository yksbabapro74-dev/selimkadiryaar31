// Yönetmen: gecenin akışı. Her perde sırayla, her tepeden sonra dinlenme.
// CRT yayın motoru, ses, kamera ve sahne geçişlerini tek merkezden eşgüdümler.
window.Yonetmen = (function () {
  'use strict';
  const O = window.Ortak, Ses = window.Ses, B = window.Bakis;
  const { depo, azalt, kayit } = O;
  const $ = (s) => document.querySelector(s);
  const kok = document.documentElement;
  const crt = () => window.CRT;

  const sahneler = {};
  let aktif = null;

  // ---------- zaman ----------
  const uyu = (ms) => new Promise((c) => setTimeout(c, ms));
  const bekle = (ms) => uyu(azalt ? Math.min(ms, 500) : ms);
  async function daktilo(el, metin, sec) {
    const s = sec || {};
    const hiz = s.hiz === undefined ? 32 : s.hiz;
    if (azalt || hiz === 0) {
      el.textContent = metin;
      return;
    }
    el.textContent = '';
    for (let i = 0; i < metin.length; i++) {
      if (s.iptal && s.iptal()) {
        el.textContent = metin;
        return;
      }
      el.textContent += metin[i];
      if (s.ses !== false && metin[i] !== ' ') Ses.tik(0.09);
      await uyu(hiz + (metin[i] === '.' ? hiz * 6 : metin[i] === ',' ? hiz * 3 : 0));
    }
  }
  function satir(el, metin, sinif) {
    const p = document.createElement('p');
    if (sinif) p.className = sinif;
    p.textContent = metin;
    el.appendChild(p);
    return p;
  }

  // ---------- gerilim eğrisi ----------
  // 0: oda sakin, 1: her şey susmuş.
  let egri = 0;
  function gerilim(h) {
    egri = Math.max(0, Math.min(1, h));
    kok.style.setProperty('--gerilim', egri.toFixed(2));
    Ses.derinlik(Math.min(0.92, egri * 0.92));
    O.gerilim.seviye = Math.round(egri * 7);
    if (crt()) crt().seviye(egri);
  }
  async function dinlen(ms) {
    const once = egri;
    gerilim(Math.max(0, once - 0.25));
    await bekle(ms || 2400);
    gerilim(once);
  }

  // ---------- kamera rozeti: açıkken hep görünür, tek dokunuşla kapanır ----------
  const rozet = $('#kamera-rozet');
  B.dinle('durum', () => { rozet.hidden = !B.acikMi(); });
  rozet.addEventListener('click', () => {
    B.kapat();
    B.izin.yaz('red');
    rozet.hidden = true;
    if (crt()) crt().uyari('KAMERA KAPATILDI // YÜZ ÇİZİMİNE GEÇİLDİ', 2800);
  });

  // ---------- ses düğmesi ----------
  const sesD = $('#ses-dugme');
  O.dinle('ses', (a) => { sesD.textContent = a ? 'ses: açık' : 'ses: kapalı'; });
  sesD.addEventListener('click', () => Ses.degistir());

  // Sekmeden çıkınca başlık konuşur.
  let asilBaslik = document.title;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      asilBaslik = document.title;
      document.title = aktif && aktif !== 'magaza' ? '● BAKMIYORSUN' : '● HÂLÂ AÇIK';
    } else {
      document.title = asilBaslik;
      if (aktif && aktif !== 'magaza' && crt()) {
        crt().bozulma(260, 0.7);
        crt().uyari('SEKMEYE GERİ DÖNDÜN // KAYIT DURMADI', 2800);
      }
    }
  });

  // ---------- akış ----------
  function kaydet(ad, f) { sahneler[ad] = f; }
  const SIRA = ['magaza', 'karakter', 'inis', 'oda', 'koridor', 'final'];
  function perde() { return depo.al('perde') || 'magaza'; }
  const TEMPO = { karakter: 62, arkanda: 62, inis: 125, oda: 125, koridor: 125, final: 500, magaza: 500 };
  const OSD_MOD = {
    magaza: ['BEKLEME ■', 'CH-03'],
    karakter: ['OYNAT ▶', 'BİYOMETRİ'],
    inis: ['◀◀ GERİ SAR', 'ARŞİV'],
    oda: ['● KAYIT', '16-CAM'],
    koridor: ['● EL KAMERASI', 'KORİDOR'],
    arkanda: ['● CAM 16', 'BU ODA'],
    final: ['DURDU ■', 'DOSYA-31'],
  };
  const ZEMIN_RENK = {
    magaza: '#050806',
    karakter: '#03080d',
    inis: '#000000',
    oda: '#030303',
    koridor: '#020202',
    arkanda: '#000000',
    final: '#050605',
  };

  function goster(ad) {
    B.tempo(TEMPO[ad] || 125);
    document.querySelectorAll('.sahne').forEach((s) => { s.hidden = s.id !== ad; });
    kok.dataset.sahne = ad;
    const theme = document.querySelector('meta[name="theme-color"]');
    if (theme) theme.content = ZEMIN_RENK[ad] || '#000000';
    if (crt() && OSD_MOD[ad]) crt().durum(OSD_MOD[ad][0], OSD_MOD[ad][1]);
    scrollTo(0, 0);
  }
  async function git(ad, v) {
    aktif = ad;
    if (SIRA.includes(ad) && ad !== 'magaza') depo.yaz('perde', ad);
    sesD.hidden = false;
    goster(ad);
    if (sahneler[ad]) await sahneler[ad](v);
  }

  async function karar(ms) {
    const p = $('#perde-kara');
    p.hidden = false;
    void p.offsetWidth;
    p.style.transition = `opacity ${azalt ? 100 : ms}ms linear`;
    p.classList.add('acik');
    await uyu(azalt ? 120 : ms);
  }
  async function aydin(ms) {
    const p = $('#perde-kara');
    p.style.transition = `opacity ${azalt ? 100 : ms}ms linear`;
    p.classList.remove('acik');
    await uyu(azalt ? 100 : ms);
    if (!p.classList.contains('acik')) p.hidden = true;
  }
  async function gec(ad, kararMs, aydinMs, v) {
    if (crt()) crt().bozulma(240, 0.8);
    await karar(kararMs === undefined ? 1200 : kararMs);
    const s = git(ad, v);
    if (crt()) crt().acilis();
    aydin(aydinMs === undefined ? 750 : aydinMs);
    await s;
  }

  // Geliştirici konsolu: buraya bakan arkadaşlara.
  function konsol() {
    console.log('%c[DÜĞÜM 31 // KASET_031.BIN]', 'font:700 20px monospace;color:#e0241a;background:#000;padding:4px 8px');
    console.log('Konsolu açtın. Geliştirici de buradan bakıyor. Çıkış menüsü yok. Kamera veya mikrofon açıksa Network sekmesine bak: dışarı giden hiçbir kare/ses yok.');
    console.log('Eski ham arşiv: /kat31.html · gizli katlar: /sessizoda · /kesit · /duydun');
  }

  function basla() {
    if (kok.classList.contains('olu')) {
      document.body.appendChild(O.oluSayfa({ son: true }).e);
      document.title = 'Problem loading page';
      document.querySelectorAll('.sahne').forEach((s) => { s.hidden = true; });
      return;
    }
    if (crt()) crt().kur();
    konsol();
    const q = new URLSearchParams(location.search).get('sahne');
    if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      window.Sifre.gecir();
      git(q);
      return;
    }
    git('magaza');
  }

  return { kaydet, git, gec, basla, uyu, bekle, daktilo, satir, gerilim, dinlen, karar, aydin, perde, kayit, SIRA, goster };
})();
