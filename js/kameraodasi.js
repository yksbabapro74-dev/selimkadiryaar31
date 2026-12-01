// Perde 3 — Gözetleme İstasyonu (Hayatta Kalma Oyunu: 03:41–04:12).
// Baktığın kamerada durur; bakmadığında veya göz kırptığında yürür.
// Taktik araçlar: [PARAZİT TEMİZLE], [AKUSTİK SONAR (Q)], [KAPI ŞALTERİ (F)] + Yedek Güç Yönetimi.
(function () {
  'use strict';
  const O = window.Ortak, Ses = window.Ses, B = window.Bakis, D = window.Davet, Y = window.Yonetmen, Sn = window.Sensor;
  const { depo, azalt } = O;
  const $ = (s) => document.querySelector(s);
  const kok = $('#oda'), izgara = $('#o-izgara'), buyuk = $('#o-b'), bc = buyuk.getContext('2d');
  const BW = buyuk.width, BH = buyuk.height;
  const etiket = $('#o-etiket'), notEl = $('#o-not'), barEl = $('#o-bar'), saatEl = $('#o-saat');
  const butunlukEl = $('#o-butunluk'), gucEl = $('#o-guc');
  const temizleBtn = $('#o-temizle'), sonarBtn = $('#o-sonar'), sonarYazi = $('#o-sonar-yazi');
  const salterBtn = $('#o-salter'), haritaIz = $('#oh-iz');
  const giris = $('#o-giris'), girisYazi = $('#o-giris-yazi'), girisIs = $('#o-giris-is');
  const iki = (n) => String(n).padStart(2, '0');

  const KAMERA = [
    { ad: 'OTOPARK' }, { ad: 'BAKKAL', x: true }, { ad: 'YURT' }, { ad: 'SOKAK' },
    { ad: 'BİNA GİRİŞİ' }, { ad: 'LABORATUVAR', x: true }, { ad: 'DÜRBÜN' }, { ad: 'MİNİBÜS', x: true },
    { ad: 'ASANSÖR' }, { ad: 'KAT' }, { ad: 'SINIF' }, { ad: 'HOL' },
    { ad: 'MUTFAK' }, { ad: 'BANYO' }, { ad: 'YATAĞIN ALTI' }, { ad: 'MASANIN ARKASI' },
  ];
  const YOL = [0, 3, 4, 6, 8, 9, 11, 12, 14];
  const CAM16 = 15;
  const yolda = new Set(YOL);
  const ISIM = (i) => `CAM ${iki(i + 1)}`;
  const dosya = (i, tur) => `kamera/c${iki(i + 1)}_${tur}.jpg`;

  const resim = {};
  function yukle(onGuncel) {
    const liste = [];
    KAMERA.forEach((k, i) => {
      if (i === CAM16) return;
      liste.push([i, 'bos']);
      if (yolda.has(i)) {
        liste.push([i, 'uzak']);
        liste.push([i, 'yakin']);
      }
      if (k.x) liste.push([i, 'x']);
    });
    let bitti = 0;
    return Promise.all(liste.map(([i, t]) => new Promise((c) => {
      const r = new Image();
      r.onload = r.onerror = () => {
        bitti += 1;
        onGuncel(bitti / liste.length);
        c();
      };
      window.Sifre.resim(dosya(i, t)).then((u) => { r.src = u; }).catch(() => r.onerror());
      resim[`${i}_${t}`] = r;
    })));
  }

  const kum = document.createElement('canvas');
  kum.width = 256;
  kum.height = 256;
  (function () {
    const c = kum.getContext('2d');
    const v = c.createImageData(256, 256), p = new Uint32Array(v.data.buffer);
    for (let i = 0; i < p.length; i++) {
      const a = Math.floor(Math.random() * 46);
      const g = Math.random() < 0.5 ? 0 : 255;
      p[i] = (a << 24) | (g << 16) | (g << 8) | g;
    }
    c.putImageData(v, 0, 0);
  })();
  const kenar = document.createElement('canvas');
  kenar.width = 240;
  kenar.height = 180;
  (function () {
    const c = kenar.getContext('2d');
    const g = c.createRadialGradient(120, 90, 50, 120, 90, 150);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.74)');
    c.fillStyle = g;
    c.fillRect(0, 0, 240, 180);
  })();

  // ---------- oyun durumu ----------
  const SAAT_BAS = 3 * 60 + 41;
  const SN_DK = 3.1;
  const SONUNA = 31 * SN_DK;
  const ASAMA_SN = 4;
  const BAKIS_SN = 5;
  const ANOMALI_ADAY = [1, 2, 5, 7, 10, 13];
  const hucre = [];
  let secili = 0, adim = 0, birikim = 0, bakisGuc = 1, dinleniyor = 0, oyunda = false, baslangic = 0;
  let parazit = new Map(), durumHarita = new Map(), kapali = new Set(), tamBakis = 0, hareketHucre = -1, hareketBitis = 0;
  let kirpmaSayi = 0, gosterilenDk = -1, butunluk = 100, guc = 100, anomali = null, sonrakiAnomali = 0, ilkAnomali = true;
  let temizlenenAnomali = 0, sonarBekleme = 0, sonarYaziZ = 0;
  let dinlemeBitis = 0, dinlemeBas = 0, dinlenenAdim = new Set(), sonFare = null;
  let haritaBogum = [], haritaBitis = 0, salterKullanim = 0, salterTutuluyor = false, salterTutZ = 0, salterTamamZ = 0;
  const izin = { hareketIlk: 2 };

  const konum = () => {
    const n = Math.floor(adim / 2);
    return n < YOL.length ? YOL[n] : CAM16;
  };
  const asama = () => (adim % 2 === 0 ? 'uzak' : 'yakin');
  function hucreTur(i) {
    if (kapali.has(i)) return null;
    if (oyunda && i === konum() && adim < YOL.length * 2) return asama();
    if (durumHarita.get(i)) return durumHarita.get(i);
    return 'bos';
  }
  function kaynakYaz() {
    if (butunlukEl) {
      butunlukEl.textContent = `BANT: %${Math.max(0, Math.round(butunluk))}`;
      butunlukEl.classList.toggle('kritik', butunluk < 40);
    }
    if (gucEl) {
      gucEl.textContent = `GÜÇ: %${Math.max(0, Math.round(guc))}`;
      gucEl.classList.toggle('kritik', guc < 25);
    }
    if (sonarBtn) {
      const hazir = oyunda && performance.now() >= sonarBekleme && guc >= 14;
      sonarBtn.disabled = !hazir;
    }
  }
  function temizleDugmeGuncelle() {
    if (!temizleBtn) return;
    temizleBtn.disabled = !(oyunda && anomali && secili === anomali.kameraIdx);
  }
  function haritaKur() {
    if (!haritaIz || haritaBogum.length) return;
    YOL.forEach((camIdx) => {
      const b = document.createElement('span');
      b.className = 'oh-bogum';
      b.title = `${ISIM(camIdx)} · ${KAMERA[camIdx].ad}`;
      haritaIz.appendChild(b);
      haritaBogum.push(b);
    });
  }
  function haritaGuncelle(parlat) {
    if (!haritaBogum.length) return;
    if (parlat) haritaBitis = performance.now() + 2000;
    const yol = Math.min(YOL.length - 1, Math.floor(adim / 2));
    const goster = yol >= 6 || performance.now() < haritaBitis;
    haritaBogum.forEach((b, i) => {
      b.classList.toggle('iz', goster && i === yol && yol < 6);
      b.classList.toggle('tehlike', goster && i === yol && yol >= 6);
    });
    if (salterBtn) {
      const acik = oyunda && salterKullanim < 2 && adim >= 12;
      salterBtn.hidden = !acik && salterKullanim === 0;
      if (salterKullanim >= 2) {
        salterBtn.disabled = true;
        salterBtn.textContent = '[ŞALTER YANDI]';
      } else {
        salterBtn.disabled = !acik || guc < 30;
      }
    }
  }

  // ---------- kapı şalteri (basılı tut / F tuşu, en fazla 2 kez, güç harcar) ----------
  function salterBirak() {
    salterTutuluyor = false;
    clearInterval(salterTutZ);
    clearTimeout(salterTamamZ);
    if (salterBtn) {
      salterBtn.classList.remove('tutuluyor');
      if (salterKullanim < 2) salterBtn.textContent = `[KAPI ŞALTERİNİ BASILI TUT · F (${2 - salterKullanim}/2)]`;
    }
  }
  function salterBasla() {
    if (!oyunda || salterTutuluyor || salterKullanim >= 2 || adim < 12 || guc < 30) return;
    salterTutuluyor = true;
    if (salterBtn) {
      salterBtn.classList.add('tutuluyor');
      salterBtn.textContent = '[KİLİTLENİYOR — BIRAKMA]';
    }
    salterTutZ = setInterval(() => {
      if (!oyunda) { salterBirak(); return; }
      Ses.vurus(0.85);
      Sn.titret(50);
    }, 420);
    salterTamamZ = setTimeout(() => {
      salterBirak();
      if (!oyunda || salterKullanim >= 2) return;
      salterKullanim += 1;
      guc = Math.max(0, guc - 34);
      kaynakYaz();
      Ses.degauss(0.65);
      if (window.CRT) window.CRT.bozulma(320, 1.0);
      const onceki = konum();
      adim = Math.max(0, adim - 4);
      birikim = 0;
      const sonraki = konum();
      yanyana(onceki, sonraki);
      haritaGuncelle(true);
      notYaz(salterKullanim >= 2 ? 'Şalter attı ve yandı. Son savunma bitti.' : 'Kapı şalteri indi. Geri çekildi.');
      setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 2800);
    }, azalt ? 450 : 2100);
  }
  if (salterBtn) {
    salterBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); salterBasla(); });
    salterBtn.addEventListener('pointerup', salterBirak);
    salterBtn.addEventListener('pointercancel', salterBirak);
    salterBtn.addEventListener('pointerleave', salterBirak);
  }

  // ---------- akustik sonar (Q) ----------
  function sonarCalistir() {
    if (!oyunda || performance.now() < sonarBekleme || guc < 14) return;
    if (performance.now() < dinlemeBitis && performance.now() - dinlemeBas > 600) {
      dinlemeBoz('Sonar sesini duydu.');
      return;
    }
    guc = Math.max(0, guc - 14);
    sonarBekleme = performance.now() + 5000;
    kaynakYaz();

    const hedefCam = konum();
    const yolIdx = Math.floor(adim / 2);
    const seciliYolIdx = YOL.indexOf(secili);
    const tamBurada = secili === hedefCam;
    const yakininda = !tamBurada && seciliYolIdx >= 0 && Math.abs(seciliYolIdx - yolIdx) <= 1;

    Ses.sonar(tamBurada || yakininda);
    haritaGuncelle(true);
    if (tamBurada) {
      Ses.kayit('kazima2', { x: 0.24, z: 0.22, ses: 0.68 });
      if (window.CRT) window.CRT.bozulma(260, 0.95);
    }

    if (sonarYazi) {
      sonarYazi.hidden = false;
      sonarYazi.classList.toggle('tehlike', tamBurada || yakininda);
      sonarYazi.textContent = tamBurada
        ? `SONAR // HEMEN BURADA (${ISIM(secili)}) — GÖZÜNÜ AYIRMA!`
        : yakininda
          ? 'SONAR // KOMŞU SEKTÖRDE YAKIN YANKI'
          : `SONAR // ${ISIM(secili)} TEMİZ`;
      clearTimeout(sonarYaziZ);
      sonarYaziZ = setTimeout(() => { sonarYazi.hidden = true; }, 2200);
    }
  }
  if (sonarBtn) sonarBtn.addEventListener('click', sonarCalistir);

  // ---------- çizim ----------
  function anomaliCiz(c, W, H, a, n) {
    if (W >= 200) O.vhsCiz(c, W, H, 1.3);
    if (a.tip === 'yazi') {
      c.fillStyle = 'rgba(0,0,0,.7)';
      c.fillRect(0, Math.round(H * 0.36), W, Math.round(H * 0.28));
      if (W >= 200) {
        const ad = (D.ad() || 'DÜĞÜM_31').toUpperCase();
        const yer = (window.Veri && window.Veri.d.sehir) ? window.Veri.d.sehir.toUpperCase() : 'YEREL';
        c.font = `${Math.round(H * 0.08)}px VT323, monospace`;
        c.fillStyle = Math.sin(n / 90) > 0 ? '#f0201a' : '#e8e8e8';
        c.textAlign = 'center';
        c.fillText(`İYİ Kİ DOĞDUN // ${ad} // ${yer}`, W / 2, H * 0.48);
        c.fillStyle = '#e8e8e8';
        c.fillText('BEŞİNCİ MUM SÖNMEDİ', W / 2, H * 0.58);
        c.textAlign = 'left';
      }
    } else if (a.tip === 'suret') {
      const sx = W * 0.78, sy = H * 0.14;
      c.save();
      c.translate(sx, sy);
      c.rotate(-0.16);
      c.fillStyle = '#040404';
      c.fillRect(-W * 0.05, 0, W * 0.1, H * 0.78);
      c.beginPath();
      c.ellipse(0, -H * 0.03, W * 0.04, H * 0.09, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#efefef';
      c.fillRect(-Math.round(W * 0.015), -Math.round(H * 0.04), 2, 2);
      c.fillRect(Math.round(W * 0.008), -Math.round(H * 0.04), 2, 2);
      c.restore();
    } else {
      c.globalCompositeOperation = 'difference';
      c.fillStyle = '#cfcfcf';
      c.fillRect(0, Math.round(H * 0.3), W, Math.round(H * 0.4));
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.beginPath();
      c.ellipse(W / 2, H / 2, W * 0.16, H * 0.11, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f0201a';
      c.beginPath();
      c.arc(W / 2, H / 2, Math.max(2, W * 0.035), 0, Math.PI * 2);
      c.fill();
    }
  }
  function feedCiz(c, W, H, i, sec) {
    const s = sec || {};
    const n = performance.now();
    if (kapali.has(i) || (parazit.get(i) || 0) > n) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
      if (!azalt) {
        for (let k = 0; k < 3; k++) c.drawImage(kum, Math.random() * 180, Math.random() * 180, 76, 76, 0, (k * H) / 3, W, H / 3 + 1);
        c.globalAlpha = 0.65;
        c.drawImage(kum, Math.random() * 100, Math.random() * 100, 156, 156, 0, 0, W, H);
        c.globalAlpha = 1;
      }
      return;
    }
    if (i === CAM16) {
      bizimOda(c, W, H);
      return;
    }
    const r = resim[`${i}_${hucreTur(i)}`];
    if (r && r.complete && r.naturalWidth) c.drawImage(r, 0, 0, W, H);
    else {
      c.fillStyle = '#0a0a0a';
      c.fillRect(0, 0, W, H);
    }
    if (anomali && anomali.kameraIdx === i) anomaliCiz(c, W, H, anomali, n);
    if (!azalt) {
      c.globalAlpha = s.kumGuc || 0.6;
      c.drawImage(kum, Math.random() * 128, Math.random() * 128, 128, 128, 0, 0, W, H);
      c.globalAlpha = 1;
      c.fillStyle = `rgba(255,255,255,${(Math.random() * 0.018).toFixed(3)})`;
      c.fillRect(0, 0, W, H);
    }
    c.drawImage(kenar, 0, 0, W, H);
  }

  const cizimT = document.createElement('canvas');
  cizimT.width = 88;
  cizimT.height = 66;
  const cizimC = cizimT.getContext('2d');
  const cizimV = cizimC.createImageData(88, 66), cizimP = new Uint32Array(cizimV.data.buffer);
  const cizimH = O.kameraHarita('sandalye', 88, 66);
  let cam16Hayalet = false, cam16FlasBit = 0;
  function bizimOda(c, W, H) {
    if (B.acikMi() && B.ciz(c, W, H)) {
      if (W <= BW) B.griIsle(c, W, H, { gurultu: azalt ? 3 : 12 });
    } else {
      O.kameraCiz(cizimP, 88, 66, cizimH, { gurultu: azalt ? 0.012 : 0.1, gri: true });
      cizimC.putImageData(cizimV, 0, 0);
      c.imageSmoothingEnabled = false;
      c.drawImage(cizimT, 0, 0, W, H);
      c.imageSmoothingEnabled = true;
    }
    // Eve girdiğinde CAM 16'ya geçince arkada 280 ms iki beyaz göz belirir.
    if (!azalt && W >= 200 && performance.now() < cam16FlasBit) {
      c.fillStyle = 'rgba(0,0,0,0.72)';
      c.beginPath();
      c.ellipse(W * 0.72, H * 0.34, W * 0.07, H * 0.15, 0.12, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.fillRect(Math.round(W * 0.695), Math.round(H * 0.31), 3, 2);
      c.fillRect(Math.round(W * 0.74), Math.round(H * 0.31), 3, 2);
      O.vhsCiz(c, W, H, 1.5);
    }
  }

  function hucreKur() {
    if (hucre.length) return;
    KAMERA.forEach((k, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'o-hucre';
      b.setAttribute('aria-label', `${ISIM(i)}, ${k.ad}`);
      const t = document.createElement('canvas');
      t.width = 120;
      t.height = 90;
      const e = document.createElement('span');
      e.textContent = String(i + 1).padStart(2, '0');
      b.append(t, e);
      b.addEventListener('click', () => sec(i));
      izgara.appendChild(b);
      hucre.push({ b, c: t.getContext('2d', { willReadFrequently: i === CAM16 }) });
    });
  }
  function etiketYaz() {
    const k = KAMERA[secili];
    etiket.textContent = `${ISIM(secili)} · ${k.ad}`;
    hucre.forEach((h, i) => {
      h.b.classList.toggle('secili', i === secili);
      h.b.classList.toggle('anomali', !!(anomali && anomali.kameraIdx === i));
    });
    temizleDugmeGuncelle();
  }
  function temizle() {
    if (!oyunda || !anomali || secili !== anomali.kameraIdx) return;
    const i = anomali.kameraIdx;
    anomali = null;
    temizlenenAnomali += 1;
    depo.yaz('oda-anomali', String(temizlenenAnomali));
    sonrakiAnomali = performance.now() + 13000 + Math.random() * 4000;
    butunluk = Math.min(100, butunluk + 7);
    kaynakYaz();
    parazit.set(i, performance.now() + (azalt ? 100 : 350));
    Ses.degauss(0.4);
    if (window.CRT) window.CRT.bozulma(180, 0.5);
    notYaz('Frekans temizlendi. Bant bütünlüğü sabitlendi.');
    setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 2200);
    etiketYaz();
  }
  if (temizleBtn) temizleBtn.addEventListener('click', temizle);

  addEventListener('keydown', (e) => {
    if (!oyunda || kok.hidden) return;
    if (e.code === 'Space' || e.code === 'KeyE') {
      if (anomali && secili === anomali.kameraIdx) {
        e.preventDefault();
        temizle();
      }
      return;
    }
    if (e.code === 'KeyQ' && !e.repeat) {
      e.preventDefault();
      sonarCalistir();
      return;
    }
    if (e.code === 'KeyF' && !e.repeat) {
      e.preventDefault();
      salterBasla();
      return;
    }
    if (e.key >= '1' && e.key <= '9') {
      sec(Number(e.key) - 1);
      return;
    }
    if (e.key === '0') {
      sec(CAM16);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      sec((secili + 1) % KAMERA.length);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      sec((secili + KAMERA.length - 1) % KAMERA.length);
    }
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'KeyF') salterBirak();
  });

  function dinlemeBoz(sebep) {
    if (!oyunda || performance.now() >= dinlemeBitis) return;
    dinlemeBitis = 0;
    kok.classList.remove('dinleme');
    Ses.cinlama(0);
    Ses.kayit('vur', { x: -0.2, z: 0.16, ses: 0.92 });
    Ses.kayit('panik', { x: 0.18, z: 0.18, ses: 0.62 });
    Sn.titret([180, 35, 160]);
    if (window.CRT) {
      window.CRT.bozulma(520, 1.35);
      window.CRT.anlik('yuz', 210);
    }
    notYaz(sebep || 'SENİ DUYDU.');
    setTimeout(() => { if (oyunda) notYaz(''); }, 2400);
    yuru();
  }
  function sec(i) {
    if (!oyunda || kapali.has(i) || i === secili) return;
    secili = i;
    etiketYaz();
    Ses.tik(0.3);
    parazit.set(i, performance.now() + (azalt ? 0 : 140));
    if (i === CAM16 && adim >= 10 && !cam16Hayalet && !azalt) {
      cam16Hayalet = true;
      cam16FlasBit = performance.now() + 340;
      Ses.kayit('kokla', { x: 0.16, z: 0.16, ses: 0.78 });
    }
    if (performance.now() < dinlemeBitis && performance.now() - dinlemeBas > 700) {
      dinlemeBoz('Kamera anahtarı sesini duydu.');
    }
  }

  let sonBuyuk = 0, sonKucuk = 0, kucukSira = 0;
  function dongu(z) {
    if (kok.hidden) return;
    requestAnimationFrame(dongu);
    if (document.hidden) return;
    if (z - sonBuyuk >= (azalt ? 400 : 90)) {
      sonBuyuk = z;
      feedCiz(bc, BW, BH, secili, { kumGuc: 0.75 });
    }
    if (z - sonKucuk >= (azalt ? 500 : 80)) {
      sonKucuk = z;
      for (let k = 0; k < 4; k++) {
        const i = (kucukSira + k) % hucre.length;
        feedCiz(hucre[i].c, 120, 90, i, { kumGuc: 0.45 });
      }
      kucukSira = (kucukSira + 4) % hucre.length;
      hucre.forEach((h, i) => h.b.classList.toggle('hareket', i === hareketHucre && performance.now() < hareketBitis));
    }
  }

  // ---------- oyun ----------
  function saatYaz(t) {
    const dk = SAAT_BAS + Math.floor(t / SN_DK);
    if (dk === gosterilenDk) return;
    gosterilenDk = dk;
    saatEl.textContent = `${iki(Math.floor(dk / 60))}:${iki(dk % 60)}`;
    depo.yaz('odasaat', saatEl.textContent);
  }
  function notYaz(m) {
    notEl.textContent = m;
  }
  function yanyana(i, j) {
    const n = performance.now() + (azalt ? 120 : 420);
    parazit.set(i, n);
    if (j !== undefined) parazit.set(j, n);
  }
  function yuru() {
    const onceki = konum();
    adim += 1;
    birikim = 0;
    const sonraki = konum();
    if (onceki !== sonraki) {
      yanyana(onceki, sonraki);
      hareketHucre = sonraki;
      hareketBitis = performance.now() + (izin.hareketIlk > 0 ? 3600 : 1400);
      haritaGuncelle(true);
      if (izin.hareketIlk > 0) {
        izin.hareketIlk -= 1;
        notYaz(`Hareket: ${ISIM(sonraki)} (${KAMERA[sonraki].ad}).`);
        setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 2600);
      }
      const uzak = (YOL.length - Math.floor(adim / 2)) / YOL.length;
      const m = 0.8 + uzak * 6.5;
      const a = (sonraki * 37) % 120 - 60;
      const x = Math.sin(a) * m, zz = Math.abs(Math.cos(a)) * m;
      Ses.adimlar(x, zz, 0.42 - (1 - uzak) * 0.14, 3);
      Sn.titret(uzak < 0.3 ? [40, 60, 40] : 30);
      Y.gerilim(0.68 + (1 - uzak) * 0.24);
      Ses.ortamKis(Math.max(0.3, uzak + 0.15));
      Ses.kume(0.06 + (1 - uzak) * 0.74);
      const yol = Math.floor(adim / 2);
      if (yol === 5) Ses.kayit('titresim', { x: 0.5, z: -0.4, ses: 0.11, sure: 3.1 });
      if (yol === 6) {
        Ses.kayit('kumas2', { x: -1.2, z: 0.9, ses: 0.5, yanki: 0.3 });
        const kapi = depo.al('kapi_durum');
        if (depo.al('kutladi') === '1') notYaz('Doğuş gününü kutlamıştın. Kapına kadar geldi (HOL).');
        else if (kapi === 'kapali') notYaz('Kapıyı kapalı sanıyordun. HOL kamerasına bak.');
        else if (kapi === 'acik') notYaz('Kapıyı açık bırakmıştın. HOL\'e girdi.');
      }
      if (yol === 7) Ses.kayit('kazima', { x: 0.9, z: 1.3, ses: 0.5, yanki: 0.4 });
      if (yol >= 7) Ses.purus(4.2, 0.05 + (yol - 7) * 0.02, -0.4);
    } else {
      yanyana(sonraki);
      Ses.parazit(0.12, 0.04);
    }
    if (adim >= YOL.length * 2) {
      bitis('geldi');
      return;
    }
    if ((adim === 6 || adim === 12) && !dinlenenAdim.has(adim)) {
      dinlenenAdim.add(adim);
      dinlemeBas = performance.now();
      dinlemeBitis = dinlemeBas + 3100;
      sonFare = null;
      kok.classList.add('dinleme');
      notYaz('UYARI: DİNLEME YAPIYOR — 3 SANİYE DOKUNMA VE KONUŞMA');
      Ses.cinlama(0.65);
    }
  }
  function geri() {
    if (adim <= 0) return;
    const onceki = konum();
    adim -= 1;
    birikim = 0;
    const sonraki = konum();
    yanyana(onceki, sonraki);
    notYaz('Odak tuttu. Bir oda geri çekildi.');
    setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 2200);
    Ses.parazit(0.2, 0.05);
    Ses.kume(0.06 + (Math.floor(adim / 2) / YOL.length) * 0.74);
  }
  let sonTik = 0;
  function tik() {
    if (!oyunda) return;
    const n = performance.now();
    const dt = Math.min(0.5, (n - sonTik) / 1000);
    sonTik = n;
    if (document.hidden) return;

    guc = Math.min(100, guc + dt * 2.8);
    kaynakYaz();

    const t = (n - baslangic) / 1000;
    saatYaz(t);
    if (t >= SONUNA) {
      bitis('saat');
      return;
    }
    const bakiyor = secili === konum() && adim < YOL.length * 2 && n > dinleniyor;
    if (n <= dinleniyor) {
      birikim += dt;
    } else if (bakiyor) {
      tamBakis += dt;
      bakisGuc = Math.max(0, bakisGuc - dt / BAKIS_SN);
      if (bakisGuc <= 0) {
        tamBakis = 0;
        geri();
        dinleniyor = n + 1800;
        parazit.set(secili, dinleniyor);
        Ses.parazit(0.5, 0.06);
      }
    } else {
      bakisGuc = Math.min(1, bakisGuc + dt / 7);
      birikim += dt;
    }
    barEl.style.width = `${(bakisGuc * 100).toFixed(1)}%`;

    if (dinlemeBitis) {
      if (n >= dinlemeBitis) {
        dinlemeBitis = 0;
        kok.classList.remove('dinleme');
        Ses.cinlama(0);
        notYaz('');
      } else if (n - dinlemeBas > 700 && window.Arkanda && window.Arkanda.Mik && window.Arkanda.Mik.seviye() > 0.18) {
        dinlemeBoz('Nefesini duydu.');
        return;
      }
    }

    if (!anomali && n >= sonrakiAnomali) {
      const aday = ANOMALI_ADAY.filter((i) => !kapali.has(i) && i !== konum());
      if (aday.length) {
        const kameraIdx = aday[Math.floor(Math.random() * aday.length)];
        const TIP = ['yazi', 'suret', 'goz'];
        anomali = { kameraIdx, tip: TIP[Math.floor(Math.random() * TIP.length)], baslangic: n };
        Ses.parazit(0.12, 0.05);
        etiketYaz();
        if (ilkAnomali && n > dinlemeBitis) {
          ilkAnomali = false;
          notYaz('Bant sızıntısı: turuncu yanan kameraya geçip temizle (Boşluk).');
          setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 3200);
        }
      }
    } else if (anomali && n - anomali.baslangic >= 14000) {
      anomali = null;
      sonrakiAnomali = n + 13000 + Math.random() * 4000;
      butunluk = Math.max(0, butunluk - 25);
      kaynakYaz();
      KAMERA.forEach((_, i) => { if (i !== CAM16) parazit.set(i, n + (azalt ? 100 : 400)); });
      Ses.parazit(0.45, 0.14);
      if (window.CRT) window.CRT.bozulma(320, 0.9);
      Sn.titret(70);
      etiketYaz();
      notYaz('Bant sızıntısı büyüdü. Yaklaşıyor.');
      setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 2600);
      yuru();
      if (butunluk <= 0) {
        bitis('coktu');
        return;
      }
    }

    if (birikim >= ASAMA_SN) yuru();
  }

  let bitti = false, saatSes = null;
  async function bitis(neden) {
    if (bitti) return;
    bitti = true;
    oyunda = false;
    salterBirak();
    dinlemeBitis = 0;
    anomali = null;
    kok.classList.remove('dinleme');
    temizleDugmeGuncelle();
    Ses.cinlama(0);
    clearInterval(tikZ);
    Y.gerilim(0.92);
    const uzaklik = Math.max(0, Math.min(1, (YOL.length * 2 - adim) / (YOL.length * 2)));
    depo.yaz('oda-uzak', uzaklik.toFixed(2));
    depo.yaz('oda-anomali', String(temizlenenAnomali));
    notYaz(neden === 'saat' ? '04:12. Bütün kameralar kesiliyor. Koridor sigortası attı.' : neden === 'coktu' ? 'Bant çöktü. Sigorta attı.' : 'Kapı önünde. Elektrik kesildi.');
    Ses.ortamKis(0.25);
    if (saatSes) saatSes();
    saatSes = null;
    Ses.ters(1.4, 0.25);
    if (window.CRT) window.CRT.bozulma(500, 1.1);
    setTimeout(() => Ses.kume(0), azalt ? 0 : 1450);
    const sira = KAMERA.map((_, i) => i).filter((i) => i !== CAM16);
    for (const i of sira) {
      kapali.add(i);
      if (secili === i) {
        secili = CAM16;
        etiketYaz();
      }
      Ses.parazit(0.07, 0.04);
      await Y.bekle(85);
    }
    secili = CAM16;
    etiketYaz();
    await Y.bekle(550);
    // Perde 3.5: 3B birinci şahıs koridor sekansına geç (oradan CAM 16'ya bağlanır)
    await Y.gec('koridor', 750, 450, { uzaklik, kirpma: kirpmaSayi, neden });
  }

  let tikZ = 0;
  function kurallar() {
    return new Promise((coz) => {
      giris.hidden = false;
      girisIs.textContent = '';
      const kamera = B.hazirMi();
      const satirlar = [
        'DOĞUŞ GECESİ NÖBETİ // VARDİYA 03:41 – 04:12',
        'Bugün doğuş günü. Normalden daha yakın; yalnızca izlediğin kamerada durur.',
        kamera ? 'Gözünü kırptığında veya yüzünü çevirdiğinde ilerler.' : 'Odak gücü dolduğunda bir oda geri çekilir.',
        'Yan kameralarda parazit başlarsa seçip temizle (Boşluk). Konum için Akustik Sonar (Q), son anda Kapı Şalteri (F) kullan.',
        '16. kamera bu oda.',
      ];
      girisYazi.textContent = '';
      satirlar.forEach((s) => Y.satir(girisYazi, s));
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'k-dugme';
      b.textContent = '[VARDİYAYI BAŞLAT]';
      b.addEventListener('click', () => {
        window.Sensor.izinIste();
        depo.yaz('gecebas', depo.al('gecebas') || String(Date.now()));
        giris.hidden = true;
        coz();
      });
      girisIs.appendChild(b);
      if (depo.al('kulaklik') === '1' && Ses.acikMi() && navigator.mediaDevices && !window.Arkanda.Mik.akim) {
        const m = document.createElement('button');
        m.type = 'button';
        m.className = 'k-dugme ikincil';
        m.textContent = '[MİKROFONU DA AÇ]';
        const not = document.createElement('p');
        not.className = 'k-acik-not';
        not.textContent = 'Mikrofon zorunlu değil. Ses kaydedilmez; yalnızca yerel bellekte dinleme uyarısı ve birkaç saniye gecikmeli kulaklık yankısı için kullanılır.';
        girisYazi.appendChild(not);
        m.addEventListener('click', async () => {
          const ok = await window.Arkanda.Mik.ac();
          m.remove();
          if (ok) window.Arkanda.Mik.rozet();
          not.textContent = ok ? 'Duydum.' : 'Peki. Duymam.';
        });
        girisIs.appendChild(m);
      }
      b.focus({ preventScroll: true });
    });
  }

  let sarjDinle = false;
  Y.kaydet('oda', async () => {
    bitti = false;
    cam16Hayalet = false;
    cam16FlasBit = 0;
    hucreKur();
    adim = 0;
    birikim = 0;
    bakisGuc = 1;
    dinleniyor = 0;
    secili = 0;
    butunluk = 100;
    guc = 100;
    anomali = null;
    ilkAnomali = true;
    temizlenenAnomali = 0;
    sonarBekleme = 0;
    if (sonarYazi) sonarYazi.hidden = true;
    dinlemeBitis = 0;
    dinlenenAdim = new Set();
    kok.classList.remove('dinleme');
    kapali = new Set();
    durumHarita = new Map();
    parazit = new Map();
    izin.hareketIlk = 2;
    gosterilenDk = -1;
    kaynakYaz();
    haritaKur();
    salterKullanim = 0;
    if (salterBtn) {
      salterBtn.disabled = false;
      salterBtn.hidden = true;
      salterBtn.textContent = '[KAPI ŞALTERİNİ BASILI TUT · F (2/2)]';
    }
    haritaGuncelle(false);
    etiketYaz();
    saatYaz(0);
    notYaz('');
    $('#o-sag').textContent = D.ad() || '';
    Y.gerilim(0.6);
    giris.hidden = false;
    girisYazi.textContent = 'Kameralar bağlanıyor…';
    girisIs.textContent = '';
    requestAnimationFrame(dongu);
    await yukle((p) => { girisYazi.textContent = `Kameralar bağlanıyor… ${Math.round(p * 16)}/16`; });
    await kurallar();
    oyunda = true;
    baslangic = performance.now();
    sonTik = baslangic;
    sonrakiAnomali = baslangic + 13000;
    tikZ = setInterval(tik, 200);
    Ses.adimlar(-3.5, 5, 0.34, 3);
    Ses.separd(0);
    Ses.kume(0.06);
    saatSes = Ses.kayit('saat', { x: -1.5, z: -0.5, ses: 0.16, dongu: true, yanki: 0.12 });
    const fareDinle = (e) => {
      if (!oyunda || performance.now() >= dinlemeBitis || performance.now() - dinlemeBas <= 700) return;
      if (sonFare && Math.hypot(e.clientX - sonFare[0], e.clientY - sonFare[1]) > 90) dinlemeBoz('Seni duydu.');
      sonFare = [e.clientX, e.clientY];
    };
    addEventListener('pointermove', fareDinle, { passive: true });
    const k1 = B.dinle('kirpti', () => {
      if (!oyunda) return;
      kirpmaSayi += 1;
      birikim += 1.1;
    });
    const k2 = B.dinle('ikinci-yuz', () => {
      if (!oyunda) return;
      notYaz('Yanındaki kim?');
      setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 3100);
    });
    const k3 = B.dinle('isik-acildi', () => {
      if (!oyunda) return;
      notYaz('Işığı açman bir şey değiştirmez.');
      setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 3100);
    });
    const k4 = B.dinle('gulumsedi', () => {
      if (!oyunda) return;
      notYaz('Kameraya gülme.');
      setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 2600);
    });
    if (!sarjDinle) {
      sarjDinle = true;
      O.dinle('sarj', (s) => {
        if (!oyunda) return;
        notYaz(s.takili ? 'Fişi taktın. Sabah olmayacak.' : 'Fişi çektin.');
        setTimeout(() => { if (oyunda && performance.now() > dinlemeBitis) notYaz(''); }, 2600);
      });
    }
    const yuzKontrol = setInterval(() => {
      if (!oyunda) {
        clearInterval(yuzKontrol);
        removeEventListener('pointermove', fareDinle);
        k1();
        k2();
        k3();
        k4();
        return;
      }
      if (B.hazirMi() && !B.d.yuzVar) birikim += 0.3;
      haritaGuncelle(false);
    }, 1000);
    (function aldat() {
      setTimeout(() => {
        if (!oyunda) return;
        const adaylar = KAMERA.map((k, i) => (k.x && !kapali.has(i) ? i : -1)).filter((i) => i >= 0);
        if (adaylar.length) {
          const i = adaylar[Math.floor(Math.random() * adaylar.length)];
          durumHarita.set(i, durumHarita.get(i) === 'x' ? 'bos' : 'x');
          parazit.set(i, performance.now() + 260);
          if (Math.random() < 0.5) Ses.kayit('sayfa', { x: 1.4, z: 1.1, ses: 0.34, yanki: 0.3 });
        }
        aldat();
      }, 7000 + Math.random() * 7000);
    })();
  });
})();
