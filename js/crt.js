// CRT & VHS Yayın Motoru: tam ekran analog tarama, kaset kafa bozulması, renk sapması ve canlı varlık izleri.
// prefers-reduced-motion açıkken parıltı, titreşim ve ani kareler tamamen devre dışı kalır.
window.CRT = (function () {
  'use strict';
  const O = window.Ortak;
  const azalt = O && O.azalt;

  let tuval = null, c = null, osd = null, uyariEl = null, acilisEl = null;
  let W = 320, H = 180;
  let gerilim = 0, bozulmaBit = 0, bozulmaGuc = 0, anlikBit = 0, anlikTip = '';
  let mod = 'BEKLEME ■', kanal = 'CH-03', sayacBas = performance.now();
  let calisiyor = false, sonKare = 0, uyariZaman = 0;

  function kur() {
    if (tuval) return;
    tuval = document.getElementById('crt-katman');
    osd = document.getElementById('crt-osd');
    uyariEl = document.getElementById('crt-uyari');
    acilisEl = document.getElementById('crt-beam');
    if (tuval) {
      tuval.width = W;
      tuval.height = H;
      c = tuval.getContext('2d');
      calisiyor = true;
      requestAnimationFrame(dongu);
    }
    if (osd) {
      osdGuncelle();
      setInterval(osdGuncelle, 500);
    }
    olaylariBagla();
  }

  function zamanKodu() {
    const g = Math.floor((performance.now() - sayacBas) / 1000);
    const dk = String(Math.floor(g / 60) % 60).padStart(2, '0');
    const sn = String(g % 60).padStart(2, '0');
    const fr = String(Math.floor((performance.now() / 33) % 30)).padStart(2, '0');
    return `${String(Math.floor(g / 3600)).padStart(2, '0')}:${dk}:${sn}:${fr}`;
  }

  function osdGuncelle() {
    if (!osd || osd.hidden) return;
    const sahne = document.documentElement.dataset.sahne || 'magaza';
    if (sahne === 'arkanda' || sahne === 'final' || sahne === 'koridor') {
      osd.classList.add('gizle');
      return;
    }
    osd.classList.remove('gizle');
    const sol = osd.querySelector('.crt-osd-sol');
    const sag = osd.querySelector('.crt-osd-sag');
    if (sol) sol.textContent = `${mod}  //  ${kanal}`;
    if (sag) sag.textContent = `SP  ${zamanKodu()}`;
  }

  function durum(yeniMod, yeniKanal) {
    if (yeniMod) mod = yeniMod;
    if (yeniKanal) kanal = yeniKanal;
    osdGuncelle();
  }

  function uyari(metin, ms) {
    if (!uyariEl || !metin) return;
    uyariEl.textContent = metin;
    uyariEl.hidden = false;
    uyariEl.classList.add('acik');
    clearTimeout(uyariZaman);
    uyariZaman = setTimeout(() => {
      uyariEl.classList.remove('acik');
      setTimeout(() => { if (!uyariEl.classList.contains('acik')) uyariEl.hidden = true; }, 350);
    }, ms || 3800);
  }

  function bozulma(ms, guc) {
    if (azalt) return;
    const n = performance.now();
    bozulmaBit = Math.max(bozulmaBit, n + (ms || 320));
    bozulmaGuc = Math.max(bozulmaGuc, guc || 1);
    document.documentElement.classList.add('crt-sars');
    setTimeout(() => {
      if (performance.now() >= bozulmaBit - 20) document.documentElement.classList.remove('crt-sars');
    }, (ms || 320) + 30);
  }

  function anlik(tip, ms) {
    if (azalt) return;
    anlikTip = tip || 'goz';
    anlikBit = performance.now() + (ms || 95);
  }

  function acilis() {
    if (azalt || !acilisEl) return;
    acilisEl.hidden = false;
    acilisEl.classList.remove('kapan', 'ac');
    void acilisEl.offsetWidth;
    acilisEl.classList.add('ac');
    setTimeout(() => {
      acilisEl.classList.remove('ac');
      acilisEl.hidden = true;
    }, 620);
  }

  function kapanis() {
    if (azalt || !acilisEl) return;
    acilisEl.hidden = false;
    acilisEl.classList.remove('ac', 'kapan');
    void acilisEl.offsetWidth;
    acilisEl.classList.add('kapan');
    setTimeout(() => {
      acilisEl.classList.remove('kapan');
      acilisEl.hidden = true;
    }, 520);
  }

  function seviye(g) {
    gerilim = Math.max(0, Math.min(1, g || 0));
  }

  function dongu(z) {
    if (!calisiyor) return;
    requestAnimationFrame(dongu);
    if (document.hidden || azalt) {
      if (c) c.clearRect(0, 0, W, H);
      return;
    }
    const fpsMs = gerilim > 0.5 || performance.now() < bozulmaBit ? 55 : 110;
    if (z - sonKare < fpsMs) return;
    sonKare = z;

    const n = performance.now();
    const aktifBoz = n < bozulmaBit;
    const g = aktifBoz ? Math.max(gerilim, bozulmaGuc) : gerilim;

    c.clearRect(0, 0, W, H);

    // 1. Alt kenar VHS kafa geçiş şeridi (her zaman hafif, gerilimde sert)
    const kafaY = H - 5 + Math.floor(Math.sin(z / 180) * 2);
    c.fillStyle = `rgba(210, 218, 212, ${(0.04 + g * 0.08).toFixed(3)})`;
    c.fillRect(0, kafaY, W, 2);
    if (Math.random() < 0.35 + g * 0.4) {
      const bx = Math.floor(Math.random() * W * 0.45);
      const bw = Math.floor(W * (0.25 + Math.random() * 0.55));
      c.fillStyle = `rgba(240, 32, 26, ${(0.08 + g * 0.14).toFixed(3)})`;
      c.fillRect(bx, kafaY + 1, bw, 1);
    }

    // 2. Yavaşça aşağı kayan manyetik iz çizgisi (tracking bar)
    const izY = ((z * (0.018 + g * 0.045)) % (H + 24)) - 12;
    const izAlpha = (0.018 + g * 0.042).toFixed(3);
    c.fillStyle = `rgba(200, 215, 205, ${izAlpha})`;
    c.fillRect(0, izY, W, 6);

    // 3. Rastgele film/kaset kumlanması ve beyaz çizikler
    const noktaSayi = Math.floor(14 + g * 58 + (aktifBoz ? 90 : 0));
    for (let i = 0; i < noktaSayi; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const a = 0.04 + Math.random() * (0.08 + g * 0.12);
      c.fillStyle = Math.random() < 0.12 ? `rgba(224,36,26,${a.toFixed(2)})` : `rgba(225,230,224,${a.toFixed(2)})`;
      c.fillRect(x, y, Math.random() < 0.2 ? 6 + Math.random() * 18 : 1, 1);
    }

    // 4. Aktif sinyal kırılması (RGB ayrışma şeritleri)
    if (aktifBoz) {
      const serit = 3 + Math.floor(bozulmaGuc * 5);
      for (let i = 0; i < serit; i++) {
        const y = Math.floor(Math.random() * H);
        const h = 1 + Math.floor(Math.random() * 6);
        c.fillStyle = 'rgba(224, 36, 26, 0.22)';
        c.fillRect(0, y, W, h);
        c.fillStyle = 'rgba(86, 198, 224, 0.16)';
        c.fillRect(0, Math.min(H - 1, y + 1), W, Math.max(1, h - 1));
      }
      if (n >= bozulmaBit) bozulmaGuc = 0;
    }

    // 5. Subliminal 90-220ms fosfor hayalet / suret yüz karesi
    if (n < anlikBit) {
      c.fillStyle = anlikTip === 'yuz' ? 'rgba(18, 0, 0, 0.92)' : 'rgba(0, 0, 0, 0.78)';
      c.fillRect(0, 0, W, H);
      if (anlikTip === 'yuz') {
        // Sündürülmüş çeneli, oyuk gözlü, kanlı CRT suret karesi
        const cx = W * 0.5 + (Math.random() - 0.5) * 6;
        const cy = H * 0.45 + (Math.random() - 0.5) * 4;
        c.fillStyle = '#c8c4b8';
        c.beginPath();
        c.ellipse(cx, cy, 46, 68, 0, 0, Math.PI * 2);
        c.fill();
        // Oyuk göz çukurları
        c.fillStyle = '#000';
        c.beginPath();
        c.ellipse(cx - 17, cy - 12, 11, 14, -0.1, 0, Math.PI * 2);
        c.ellipse(cx + 17, cy - 12, 11, 14, 0.1, 0, Math.PI * 2);
        c.fill();
        // Çökük açık ağız
        c.beginPath();
        c.ellipse(cx, cy + 32, 15, 24, 0, 0, Math.PI * 2);
        c.fill();
        // İğne ucu beyaz-kızıl göz bebekleri
        c.fillStyle = '#f0201a';
        c.fillRect(Math.round(cx - 18), Math.round(cy - 13), 3, 3);
        c.fillRect(Math.round(cx + 16), Math.round(cy - 13), 3, 3);
        // Yatay kanlı tarama çizgileri
        for (let i = 0; i < 12; i++) {
          c.fillStyle = i % 2 ? 'rgba(240,32,26,.38)' : 'rgba(0,0,0,.55)';
          c.fillRect(0, Math.floor(Math.random() * H), W, 2 + Math.floor(Math.random() * 4));
        }
      } else if (anlikTip === 'goz') {
        c.fillStyle = '#040404';
        c.beginPath();
        c.ellipse(W * 0.5, H * 0.44, 24, 34, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#e8ecea';
        c.fillRect(Math.round(W * 0.5 - 9), Math.round(H * 0.41), 3, 2);
        c.fillRect(Math.round(W * 0.5 + 6), Math.round(H * 0.41), 3, 2);
      } else {
        c.font = '20px VT323, monospace';
        c.fillStyle = '#e0241a';
        c.textAlign = 'center';
        c.fillText(anlikTip === 'yazi' ? 'ARKANA BAKMA' : 'SENİ GÖRÜYOR', W * 0.5, H * 0.52);
        c.textAlign = 'left';
      }
    }
  }

  function olaylariBagla() {
    if (!O) return;
    O.dinle('ikinci-sekme', () => {
      bozulma(420, 1.1);
      uyari('UYARI // İKİNCİ SEKME ALGILANDI — KAPAT');
    });
    O.dinle('sarj', (s) => {
      bozulma(260, 0.7);
      uyari(s.takili ? 'GÜÇ KAYNAĞI DEĞİŞTİ // FİŞ TAKILDI — KAYIT KESİLMEZ' : `GÜÇ KESİLDİ // PİL %${s.yuzde} — BANT DEVAM EDİYOR`);
    });
    O.dinle('sildi', () => {
      const sahne = document.documentElement.dataset.sahne;
      if (sahne && sahne !== 'final') {
        uyari('SİLDİĞİN SATIR ÖNBELLEĞE ALINDI', 2800);
      }
    });
    addEventListener('keyup', (e) => {
      if (e.key !== 'PrintScreen') return;
      bozulma(480, 1.2);
      anlik('yazi', 120);
      uyari('EKRAN GÖRÜNTÜSÜ ALGILANDI // KARE İŞARETLENDİ', 4200);
    });
    if (O.saatHilesiMi && O.saatHilesiMi()) {
      setTimeout(() => uyari('SİSTEM SAATİ DEĞİŞTİRİLDİ // KAYIT GERÇEK SAATİ BİLİR', 5200), 3200);
    }
    let tamEkranOldu = false;
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement) {
        tamEkranOldu = true;
      } else if (tamEkranOldu) {
        tamEkranOldu = false;
        const sahne = document.documentElement.dataset.sahne;
        if (sahne && sahne !== 'magaza' && sahne !== 'final') {
          bozulma(360, 1.1);
          anlik('yuz', 130);
          uyari('TAM EKRANDAN ÇIKTIN // KAÇAMAZSIN', 3800);
          if (window.Ses && window.Ses.kayit) window.Ses.kayit('vur', { x: 0.25, z: 0.25, ses: 0.55 });
        }
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur);
  else kur();

  return { kur, durum, seviye, bozulma, anlik, acilis, kapanis, uyari };
})();
