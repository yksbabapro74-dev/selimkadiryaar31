// Perde 3.5 — 3B Birinci Şahıs El Kamerası Koridoru (Kat -31 Sigorta Kutusu).
// Gerçek zamanlı Wolf3D düzlemli DDA raycaster + dinamik el feneri konisi + derinlik tamponlu 3B varlık.
(function () {
  'use strict';
  const O = window.Ortak, Ses = window.Ses, Y = window.Yonetmen, Sn = window.Sensor;
  const { depo, azalt } = O;
  const $ = (s) => document.querySelector(s);

  const kok = $('#koridor');
  const tuval = $('#kor-t');
  if (!kok || !tuval) return;
  const W = tuval.width, H = tuval.height;
  const ctx = tuval.getContext('2d');
  const img = ctx.createImageData(W, H);
  const pix = new Uint32Array(img.data.buffer);
  const zBuf = new Float32Array(W);

  const mesafeEl = $('#kor-mesafe'), pilEl = $('#kor-pil'), yaziEl = $('#kor-yazi');
  const fenerBtn = $('#kor-fener'), arkaBtn = $('#kor-arka'), gecBtn = $('#kor-gec');

  // ---------- 4x24 apartman koridoru haritası ----------
  // 0: boş koridor, 1: beton duvar, 2: daire kapısı, 3: sigorta kutusu (kızıl ışık)
  const MAP_W = 4, MAP_H = 24;
  const MAP = new Uint8Array(MAP_W * MAP_H);
  (function haritaKur() {
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        let v = 0;
        if (x === 0 || x === MAP_W - 1 || y === 0) v = 1;
        if (y === MAP_H - 1) v = (x === 1 || x === 2) ? 3 : 1;
        if ((y === 5 || y === 12 || y === 18) && x === 0) v = 2;
        if ((y === 8 || y === 15) && x === MAP_W - 1) v = 2;
        MAP[y * MAP_W + x] = v;
      }
    }
  })();

  // ---------- 3B varlık sprite tamponu (64x128 RGBA) ----------
  const SW = 64, SH = 128;
  const spriteData = new Uint8ClampedArray(SW * SH * 4);
  function varsayilanFigur() {
    const t = document.createElement('canvas');
    t.width = SW;
    t.height = SH;
    const c = t.getContext('2d');
    c.fillStyle = '#080808';
    c.beginPath();
    c.ellipse(SW / 2, 22, 11, 15, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(SW / 2 - 20, SH);
    c.quadraticCurveTo(SW / 2 - 19, 44, SW / 2, 36);
    c.quadraticCurveTo(SW / 2 + 19, 44, SW / 2 + 20, SH);
    c.closePath();
    c.fill();
    spriteData.set(c.getImageData(0, 0, SW, SH).data);
  }
  varsayilanFigur();
  // Parola açıldıysa gerçek şifreli figürü yükle
  if (window.Sifre) {
    window.Sifre.anahtarBekle().then(() => window.Sifre.resim('kamera/figur.png')).then((u) => {
      const r = new Image();
      r.onload = () => {
        const t = document.createElement('canvas');
        t.width = SW;
        t.height = SH;
        const c = t.getContext('2d');
        const k = Math.min(SW / r.naturalWidth, SH / r.naturalHeight);
        const g = r.naturalWidth * k, h = r.naturalHeight * k;
        c.drawImage(r, (SW - g) / 2, SH - h, g, h);
        spriteData.set(c.getImageData(0, 0, SW, SH).data);
      };
      r.src = u;
    }).catch(() => {});
  }

  // ---------- girdi durumu ----------
  const tus = { ileri: false, geri: false, sol: false, sag: false };
  let aktif = false, bitti = false, fenerAcik = true, pil = 100;
  let px = 2.0, py = 2.2, aci = Math.PI / 2, hedefAci = null;
  let bob = 0, sars = 0, flasBit = 0, adimSayac = 0, kapiVurdu = false, saldiri = false;
  let fig = { x: 2.0, y: 17.5, mod: 'on', gorunur: true };
  let basZ = 0, sonZ = 0, sonTitreme = 0, uyariGosterildi = false, sonAdimSes = 0, sonuc = 'sure';
  let gecisAyar = { uzaklik: 0.2, kirpma: 0 };
  let dogusSes = null;
  function dogusSesKes() {
    if (dogusSes && dogusSes.dur) dogusSes.dur();
    dogusSes = null;
  }

  function fenerDegistir() {
    if (!aktif || pil <= 0) return;
    fenerAcik = !fenerAcik;
    Ses.fenerTik();
    if (fenerBtn) fenerBtn.classList.toggle('aktif', !fenerAcik);
    if (!fenerAcik) {
      yaziEl.textContent = 'Fener kapalı. Sessiz ol.';
    } else {
      yaziEl.textContent = '';
    }
  }
  function arkanaBak() {
    if (!aktif) return;
    hedefAci = aci + Math.PI;
    Ses.kayit('kumas1', { x: 0.1, z: 0.2, ses: 0.35 });
    // Arkanda takip ederken dönüp bakarsan üstüne koşar!
    if (fig.mod === 'arka' && Math.hypot(px - fig.x, py - fig.y) < 6.8) {
      saldiri = true;
      yaziEl.textContent = 'ARKANA BAKTIN.';
      Ses.kayit('kokla', { x: 0, z: 0.18, ses: 0.85 });
    }
  }

  // Klavye ve dokunmatik kontroller
  addEventListener('keydown', (e) => {
    if (!aktif || kok.hidden) return;
    if (e.code === 'KeyW' || e.code === 'ArrowUp') { e.preventDefault(); tus.ileri = true; }
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') { e.preventDefault(); tus.geri = true; }
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') { e.preventDefault(); tus.sol = true; }
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') { e.preventDefault(); tus.sag = true; }
    else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') && !e.repeat) {
      e.preventDefault();
      fenerDegistir();
    } else if (e.code === 'KeyQ' && !e.repeat) {
      e.preventDefault();
      arkanaBak();
    }
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') tus.ileri = false;
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') tus.geri = false;
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') tus.sol = false;
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') tus.sag = false;
  });

  kok.querySelectorAll('[data-komut]').forEach((btn) => {
    const k = btn.dataset.komut;
    const ac = (e) => {
      if (!aktif) return;
      e.preventDefault();
      tus[k] = true;
      btn.classList.add('aktif');
    };
    const kapat = () => {
      tus[k] = false;
      btn.classList.remove('aktif');
    };
    btn.addEventListener('pointerdown', ac);
    btn.addEventListener('pointerup', kapat);
    btn.addEventListener('pointercancel', kapat);
    btn.addEventListener('pointerleave', kapat);
  });
  if (fenerBtn) fenerBtn.addEventListener('click', fenerDegistir);
  if (arkaBtn) arkaBtn.addEventListener('click', arkanaBak);
  if (gecBtn) gecBtn.addEventListener('click', () => { if (aktif) bitir('gecti'); });

  // ---------- 3B render ----------
  function ciz(n) {
    const dirX = Math.cos(aci), dirY = Math.sin(aci);
    const planeX = -dirY * 0.66, planeY = dirX * 0.66;
    const titreme = !azalt && n < flasBit ? 0.14 : 1;
    const fenerGuc = fenerAcik && pil > 0 ? (0.85 + Math.min(0.15, pil / 600)) * titreme : 0.08;
    const kafa = azalt ? 0 : Math.sin(bob) * 4.5;
    const yarimH = (H / 2) + kafa;

    // 1. Tavan ve zemin gradyanı + fener konisi
    for (let y = 0; y < H; y++) {
      const dy = Math.abs(y - yarimH);
      const distZemin = dy > 1 ? (H * 0.5) / dy : 40;
      const karanlik = Math.max(0.03, Math.min(1, (2.6 / (distZemin + 0.55)) * fenerGuc));
      const tavan = y < yarimH;
      const baz = tavan ? 18 : 26;
      const row = y * W;
      for (let x = 0; x < W; x++) {
        const rx = (x - W * 0.5) / (W * 0.5);
        const koni = Math.max(0.12, 1 - rx * rx * 1.15);
        const kum = ((x * 37 + y * 17 + (n >> 4)) & 7) - 3;
        const g = Math.max(0, Math.min(255, Math.floor(baz * karanlik * koni + kum * 0.8)));
        const r = g;
        const b = Math.max(0, g - 2);
        pix[row + x] = 0xff000000 | (b << 16) | (g << 8) | r;
      }
    }

    // 2. Duvar sütunları (DDA raycast)
    for (let x = 0; x < W; x++) {
      const camX = (2 * x) / W - 1;
      const rayDirX = dirX + planeX * camX;
      const rayDirY = dirY + planeY * camX;

      let mapX = Math.floor(px), mapY = Math.floor(py);
      const deltaX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
      const deltaY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);
      let stepX, stepY, sideDistX, sideDistY;
      if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (px - mapX) * deltaX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1.0 - px) * deltaX;
      }
      if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (py - mapY) * deltaY;
      } else {
        stepY = 1;
        sideDistY = (mapY + 1.0 - py) * deltaY;
      }

      let vurdu = 0, yan = 0;
      for (let s = 0; s < 36; s++) {
        if (sideDistX < sideDistY) {
          sideDistX += deltaX;
          mapX += stepX;
          yan = 0;
        } else {
          sideDistY += deltaY;
          mapY += stepY;
          yan = 1;
        }
        if (mapX < 0 || mapX >= MAP_W || mapY < 0 || mapY >= MAP_H) {
          vurdu = 1;
          break;
        }
        const hucre = MAP[mapY * MAP_W + mapX];
        if (hucre > 0) {
          vurdu = hucre;
          break;
        }
      }

      const mesafe = Math.max(0.08, yan === 0 ? sideDistX - deltaX : sideDistY - deltaY);
      zBuf[x] = mesafe;

      const cizgiH = Math.floor(H / mesafe);
      const y0 = Math.max(0, Math.floor(yarimH - cizgiH / 2));
      const y1 = Math.min(H - 1, Math.floor(yarimH + cizgiH / 2));

      let wallX = yan === 0 ? py + mesafe * rayDirY : px + mesafe * rayDirX;
      wallX -= Math.floor(wallX);

      const koni = Math.max(0.15, 1 - camX * camX * 1.1);
      const isik = Math.max(0.04, Math.min(1, (3.6 / (mesafe + 0.6)) * fenerGuc * koni * (yan ? 0.82 : 1)));

      for (let y = y0; y <= y1; y++) {
        const ty = (y - (yarimH - cizgiH / 2)) / Math.max(1, cizgiH);
        // Prosedürel kirli beton, ahşap kapı ve kızıl sigorta kutusu
        let r = 82, g = 86, b = 82;
        if (vurdu === 2 && wallX > 0.14 && wallX < 0.86 && ty > 0.14) {
          // Apartman kapısı
          r = 68; g = 50; b = 38;
          if (Math.abs(wallX - 0.14) < 0.04 || Math.abs(wallX - 0.86) < 0.04 || Math.abs(ty - 0.14) < 0.03) {
            r = 28; g = 24; b = 20;
          }
          // Kapı kolu
          if (wallX > 0.72 && wallX < 0.8 && ty > 0.5 && ty < 0.56) {
            r = 165; g = 150; b = 110;
          }
        } else if (vurdu === 3) {
          // Koridor sonu sigorta kutusu + kızıl acil LED (fener kapalıyken de hafif seçilir)
          const kutu = wallX > 0.34 && wallX < 0.66 && ty > 0.3 && ty < 0.66;
          if (kutu) {
            const led = wallX > 0.46 && wallX < 0.54 && ty > 0.36 && ty < 0.43;
            if (led) {
              const par = Math.sin(n / 180) > -0.2 ? 235 : 70;
              pix[y * W + x] = 0xff000000 | (18 << 16) | (20 << 8) | par;
              continue;
            }
            r = 56; g = 52; b = 52;
          } else {
            const kizilYansima = Math.max(0.16, 0.35 / (mesafe * 0.22 + 0.5));
            const rr = Math.min(255, Math.floor(r * isik + 120 * kizilYansima));
            const gg = Math.min(255, Math.floor(g * isik + 14 * kizilYansima));
            const bb = Math.min(255, Math.floor(b * isik + 14 * kizilYansima));
            pix[y * W + x] = 0xff000000 | (bb << 16) | (gg << 8) | rr;
            continue;
          }
        } else {
          // Beton duvar yatay derz ve nem lekeleri
          const doku = ((Math.floor(wallX * 16) * 29 + Math.floor(ty * 24) * 13) & 15) - 7;
          const derz = ty > 0.84 ? -24 : (ty < 0.08 ? -18 : 0);
          r += doku + derz;
          g += doku + derz;
          b += doku + derz - 3;
        }
        const rr = Math.max(0, Math.min(255, Math.floor(r * isik)));
        const gg = Math.max(0, Math.min(255, Math.floor(g * isik)));
        const bb = Math.max(0, Math.min(255, Math.floor(b * isik)));
        pix[y * W + x] = 0xff000000 | (bb << 16) | (gg << 8) | rr;
      }
    }

    // 3. Derinlik tamponlu 3B varlık sprite'ı
    if (fig.gorunur) {
      const sx = fig.x - px, sy = fig.y - py;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);
      const tx = invDet * (dirY * sx - dirX * sy);
      const ty = invDet * (-planeY * sx + planeX * sy);
      if (ty > 0.25 && ty < 22) {
        const ekX = Math.floor((W / 2) * (1 + tx / ty));
        const spH = Math.abs(Math.floor((H * 1.15) / ty));
        const spW = Math.max(2, Math.floor(spH * 0.5));
        const sy0 = Math.max(0, Math.floor(yarimH - spH * 0.45));
        const sy1 = Math.min(H - 1, Math.floor(yarimH + spH * 0.55));
        const sx0 = Math.max(0, Math.floor(ekX - spW / 2));
        const sx1 = Math.min(W - 1, Math.floor(ekX + spW / 2));
        const karanlik = Math.max(0.05, Math.min(0.85, (2.4 / (ty + 0.5)) * fenerGuc));

        for (let st = sx0; st <= sx1; st++) {
          if (ty >= zBuf[st]) continue;
          const texX = Math.max(0, Math.min(SW - 1, Math.floor(((st - (ekX - spW / 2)) * SW) / spW)));
          for (let y = sy0; y <= sy1; y++) {
            const texY = Math.max(0, Math.min(SH - 1, Math.floor(((y - (yarimH - spH * 0.45)) * SH) / spH)));
            const idx = (texY * SW + texX) * 4;
            if (spriteData[idx + 3] < 40) continue;
            const l = Math.floor(((spriteData[idx] * 0.3 + spriteData[idx + 1] * 0.59 + spriteData[idx + 2] * 0.11) * 0.45) * karanlik);
            pix[y * W + st] = 0xff000000 | (l << 16) | (l << 8) | l;
          }
        }
        // İki soluk nokta göz (karanlıkta bile seçilir!)
        const gozY = Math.floor(yarimH - spH * 0.31);
        const ara = Math.max(2, Math.round(spW * 0.12));
        if (gozY > 1 && gozY < H - 2) {
          [-ara, ara].forEach((d) => {
            const gx = ekX + d;
            if (gx > 1 && gx < W - 2 && ty < zBuf[gx]) {
              const renk = ty < 3.8 ? 0xff3030f5 : 0xffe4ece8;
              pix[gozY * W + gx] = renk;
              pix[gozY * W + gx + 1] = renk;
            }
          });
        }
      }
    }

    ctx.putImageData(img, 0, 0);
    if (!azalt) O.vhsCiz(ctx, W, H, sars > 0 ? 1.4 : 0.45);
  }

  async function koridorYuz() {
    if (azalt) return;
    try {
      const r = await O.portreResmi();
      const e = document.createElement('canvas');
      e.id = 'a-yuz';
      const n = innerWidth < 700 ? 2 : 3;
      const g = Math.floor(innerWidth / n), y = Math.floor(innerHeight / n);
      e.width = g;
      e.height = y;
      const xc = e.getContext('2d');
      const v = xc.createImageData(g, y);
      O.atkinson(O.griOrnekle(r, g, y, [0, 0.26, 1, 0.68]), g, y, null, new Uint32Array(v.data.buffer), O.RENK.kor, 0xff000000);
      xc.putImageData(v, 0, 0);
      document.body.appendChild(e);
      await Y.uyu(460);
      e.remove();
    } catch (h) { /* portre yoksa CRT yüzü yeter */ }
  }

  // ---------- oyun döngüsü ----------
  let bitisCoz = null;
  async function bitir(neden) {
    if (bitti) return;
    bitti = true;
    aktif = false;
    dogusSesKes();
    tus.ileri = tus.geri = tus.sol = tus.sag = false;
    kok.querySelectorAll('[data-komut]').forEach((b) => b.classList.remove('aktif'));
    sonuc = neden;
    Sn.kalpAt(0);
    depo.yaz('koridor_sonuc', neden);

    if (neden === 'sigorta') {
      Ses.degauss(0.75);
      Ses.kayit('vur', { x: 0.3, z: 0.2, ses: 0.78 });
      yaziEl.textContent = 'SİGORTA KALKTI — AMA O ARTIK ODADA.';
      if (window.CRT) window.CRT.bozulma(380, 1.0);
    } else if (neden === 'yakalandi') {
      fenerAcik = false;
      Ses.fenerTik();
      Ses.cigilik(0.95);
      Ses.kayit('vur', { x: 0, z: 0.12, ses: 0.96 });
      Ses.kayit('omuz', { x: 0.15, z: 0.12, ses: 0.92 });
      Sn.titret([220, 35, 200, 30, 160]);
      if (window.CRT) {
        window.CRT.bozulma(620, 1.5);
        window.CRT.anlik('yuz', 280);
      }
      yaziEl.textContent = 'FENER SÖNDÜ. ARKANDA.';
      await koridorYuz();
    } else {
      yaziEl.textContent = 'CAM 16\'YA DÖNÜLÜYOR.';
    }

    await Y.bekle(azalt ? 400 : 1050);
    if (bitisCoz) bitisCoz();
  }

  function guncelle(dt, n) {
    const gecen = (n - basZ) / 1000;
    sars = Math.max(0, sars - dt);

    // Pürüzsüz 180° arkaya bakma dönüşü
    if (hedefAci !== null) {
      const fark = hedefAci - aci;
      const adim = Math.sign(fark) * Math.min(Math.abs(fark), dt * 9.5);
      aci += adim;
      if (Math.abs(hedefAci - aci) < 0.04) {
        aci = hedefAci;
        hedefAci = null;
      }
    } else {
      if (tus.sol) aci -= dt * 2.15;
      if (tus.sag) aci += dt * 2.15;
    }

    const hiz = (fenerAcik ? 3.25 : 2.15) * dt;
    let yurudu = false;
    if (tus.ileri) {
      px += Math.cos(aci) * hiz;
      py += Math.sin(aci) * hiz;
      yurudu = true;
    }
    if (tus.geri) {
      px -= Math.cos(aci) * hiz * 0.7;
      py -= Math.sin(aci) * hiz * 0.7;
      yurudu = true;
    }
    // Duvar sınırları (asla dışarı çıkamaz)
    px = Math.max(1.24, Math.min(MAP_W - 1.24, px));
    py = Math.max(1.25, Math.min(MAP_H - 1.45, py));

    if (yurudu) {
      bob += dt * 11;
      adimSayac += dt;
      if (adimSayac > 0.44) {
        adimSayac = 0;
        Ses.adimlar(0, 0.2, 0.22, 1);
      }
    }

    // Pil tüketimi ve fener titremesi
    if (fenerAcik) pil = Math.max(0, pil - dt * 3.1);
    else pil = Math.min(100, pil + dt * 2.2);
    if (pil <= 0 && fenerAcik) {
      fenerAcik = false;
      Ses.fenerTik();
    }

    // Kalan mesafe ve HUD
    const kalan = Math.max(0, Math.round((MAP_H - 1.5 - py) * 1.2));
    if (mesafeEl) mesafeEl.textContent = `SİGORTA: ${kalan} m`;
    if (pilEl) {
      pilEl.textContent = `FENER: %${Math.round(pil)}`;
      pilEl.classList.toggle('kritik', pil < 25 || !fenerAcik);
    }

    // Hedefe ulaştı!
    if (py >= MAP_H - 2.3) {
      bitir('sigorta');
      return;
    }

    // Daire 29 hizasında sol kapıya ani şiddetli vurma!
    if (!kapiVurdu && py > 5.1) {
      kapiVurdu = true;
      dogusSesKes();
      flasBit = n + 200;
      sars = 0.35;
      Ses.kayit('vur', { x: -0.95, z: 0.15, ses: 0.9 });
      Sn.titret(75);
      if (window.CRT) window.CRT.bozulma(220, 0.85);
    }

    // Varlık yapay zekası:
    // İlk yarıda koridorun ucunda bekler; 8.5m geçilince fener titrer ve ARKANA geçer!
    if (fig.mod === 'on') {
      if (py > 8.6 || gecen > 6.5) {
        fig.mod = 'arka';
        fig.y = Math.max(1.3, py - 6.8);
        fig.x = 2.0;
        flasBit = n + 340;
        sars = 0.45;
        Ses.parazit(0.28, 0.14);
        Ses.adimlar(0.25, 2.2, 0.48, 3);
        Ses.kayit('nefes2', { x: 0.1, z: 0.35, ses: 0.72 });
        Sn.kalpAt(88);
        if (window.CRT) window.CRT.bozulma(280, 0.9);
        yaziEl.textContent = 'ÖNÜNDEN KAYBOLDU. ARKANDAN ADIM SESİ GELİYOR.';
        uyariGosterildi = true;
      }
    } else {
      // Arkandan takip ediyor: arkana bakıp göz göze gelirsen üstüne koşar; fener kapalıysa çok yavaşlar!
      const takipHiz = saldiri ? 7.8 : (fenerAcik ? 2.65 : 0.6);
      fig.y += takipHiz * dt;
      fig.x += (px - fig.x) * Math.min(1, dt * 2.2);
      const mes = Math.hypot(px - fig.x, py - fig.y);

      if (n - sonAdimSes > (mes < 3.2 ? 950 : 1800)) {
        sonAdimSes = n;
        Ses.adimlar((fig.x - px) * 0.4, Math.max(0.3, mes * 0.4), fenerAcik ? 0.46 : 0.25, 2);
      }
      if (mes < 2.8 && n - sonTitreme > 1600) {
        sonTitreme = n;
        flasBit = n + 180;
        Sn.titret(50);
        if (uyariGosterildi) yaziEl.textContent = 'ÇOK YAKIN — SİGORTAYA KOŞ VEYA FENERİ KAPAT!';
      }
      // Arkana bakıp yüz yüze gelirsen veya iyice yetişirse yakalanırsın
      if (mes < 0.85) {
        bitir('yakalandi');
        return;
      }
    }

    // Sert üst süre sınırı (24 sn): tempo asla düşmez
    if (gecen >= 24) {
      bitir(py > 14 ? 'sigorta' : 'yakalandi');
    }
  }

  function dongu(n) {
    if (!aktif || bitti) return;
    requestAnimationFrame(dongu);
    if (document.hidden) return;
    const dt = Math.min(0.06, (n - sonZ) / 1000);
    sonZ = n;
    guncelle(dt, n);
    if (!bitti) ciz(n);
  }

  Y.kaydet('koridor', async (ayar) => {
    gecisAyar = ayar || { uzaklik: 0.2, kirpma: 0 };
    bitti = false;
    aktif = true;
    fenerAcik = true;
    pil = 100;
    px = 2.0;
    py = 2.2;
    aci = Math.PI / 2;
    hedefAci = null;
    bob = 0;
    sars = 0;
    flasBit = 0;
    kapiVurdu = false;
    saldiri = false;
    uyariGosterildi = false;
    fig = { x: 2.0, y: 17.5, mod: 'on', gorunur: true };
    tus.ileri = tus.geri = tus.sol = tus.sag = false;

    if (fenerBtn) fenerBtn.classList.remove('aktif');
    if (gecBtn) gecBtn.hidden = !azalt;
    yaziEl.textContent = 'DOĞUŞ GECESİ SİGORTASI ATTI. KORİDORUN SONUNDAKİ KIZIL KUTUYA ULAŞ.';
    Y.gerilim(0.86);
    Ses.fenerTik();
    Ses.adimlar(0, 4.5, 0.3, 2);
    dogusSesKes();
    dogusSes = Ses.dogumGunu(0.075, 1);

    basZ = performance.now();
    sonZ = basZ;
    sonAdimSes = basZ;
    requestAnimationFrame(dongu);

    await new Promise((coz) => { bitisCoz = coz; });

    // Sigortaya ulaştıysa CAM 16'da biraz daha uzak başlasın
    const yeniUzak = sonuc === 'sigorta'
      ? Math.min(1, (gecisAyar.uzaklik || 0.2) + 0.25)
      : Math.max(0, (gecisAyar.uzaklik || 0.2) - 0.15);
    await window.Arkanda.basla({ uzaklik: yeniUzak, kirpma: gecisAyar.kirpma || 0 });
  });
})();
