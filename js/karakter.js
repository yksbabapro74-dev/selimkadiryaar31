// Perde 1 — Klinik Biyometrik Tanımlama Kaseti (Rahatsız Edici / Mandela Catalogue tonu).
// 5 slayt: kimlik, 3B akustik testi, anatomik sapma + kapı sorgusu, canlı yüz taraması, suret eşleşmesi.
(function () {
  'use strict';
  const O = window.Ortak, Ses = window.Ses, B = window.Bakis, D = window.Davet, Y = window.Yonetmen, Sn = window.Sensor, V = window.Veri;
  const { depo, kayit, azalt } = O;
  const $ = (s) => document.querySelector(s);
  const tuval = $('#k-tuval'), c = tuval.getContext('2d', { willReadFrequently: true });
  const W = tuval.width, H = tuval.height;
  const yaziEl = $('#k-yazi'), isEl = $('#k-is'), osdEl = $('#k-osd'), adimEl = $('#k-adim');
  const slaytKod = $('#k-slayt-kod'), oranKutu = $('#k-oran-kutu'), oranNot = $('#k-oran-not');
  const vuKutu = $('#k-vu'), vuEtiket = $('#k-vu-etiket'), vuSol = $('#k-vu-sol'), vuSag = $('#k-vu-sag');

  const ORAN_SOZ = {
    1: 'oran: taranıyor',
    2: 'kırpma aralığı: 0 sn',
    3: 'gülümseme: SAHTE',
    4: 'boyun açısı: +18°',
    5: 'EŞLEŞME: %98,4',
  };
  const SLAYT_AD = {
    1: 'SLAYT 01 // KİMLİK KAYDI',
    2: 'SLAYT 02 // ÇİFT KANALLI AKUSTİK TESTİ',
    3: 'SLAYT 03 // ANATOMİK SAPMA VE ODA BEYANI',
    4: 'SLAYT 04 // CANLI BİYOMETRİK TARAMA',
    5: 'SLAYT 05 // SURET DOĞRULAMASI',
  };
  const adimYaz = (n) => {
    if (adimEl) adimEl.textContent = `${n}/5`;
    if (slaytKod) slaytKod.textContent = SLAYT_AD[n] || '';
    if (oranKutu) oranKutu.dataset.asama = String(n);
    if (oranNot) oranNot.textContent = ORAN_SOZ[n] || '';
  };

  let gorunum = 'cizim', dongude = false, noktalar = false, donuk = null, parazit = 0, suretGoster = false;
  let fareN = { x: 0.5, y: 0.5 };
  addEventListener('pointermove', (e) => {
    if ($('#karakter').hidden) return;
    fareN.x = e.clientX / Math.max(1, innerWidth);
    fareN.y = e.clientY / Math.max(1, innerHeight);
  }, { passive: true });

  const yaz = (m, s) => Y.daktilo(yaziEl, m, s);
  const uyu = Y.uyu, bekle = Y.bekle;

  function dugmeler(l) {
    isEl.textContent = '';
    return new Promise((coz) => {
      l.forEach((d, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = d.ikincil ? 'k-dugme ikincil' : 'k-dugme';
        b.textContent = d.yazi;
        b.addEventListener('click', () => {
          isEl.textContent = '';
          coz(d.deger);
        });
        isEl.appendChild(b);
        if (i === 0) b.focus({ preventScroll: true });
      });
    });
  }
  async function kosul(f, ms) {
    const bas = performance.now();
    while (performance.now() - bas < ms) {
      if (!B.acikMi()) return false;
      if (f()) return true;
      await uyu(70);
    }
    return false;
  }

  // ---------- önizleme ----------
  function cizimYuz(z) {
    const g = c.createImageData(W, H), px = new Uint32Array(g.data.buffer);
    const gri = new Float32Array(W * H);
    const cx = W / 2 + (azalt ? 0 : Math.sin(z / 2600) * 1.4), cy = H * 0.48;
    for (let y = 0, i = 0; y < H; y++) {
      for (let x = 0; x < W; x++, i++) {
        const dx = (x - cx) / 46, dy = (y - cy) / 62, q = dx * dx + dy * dy;
        let v = 14 + Math.random() * 8;
        if (q < 1) v = 152 - q * 112 + Math.random() * 8;
        const om = Math.abs(x - cx) < 46 + (y - 162) * 2.5 && y > 162;
        if (om) v = 42 - (y - 162) * 0.6;
        gri[i] = v;
      }
    }
    O.atkinson(gri, W, H, null, px, 0xffbac8cc, 0xff05090b);
    c.putImageData(g, 0, 0);
    // Gözler imleci sessizce izler; hiç kırpmaz.
    const gx = Math.round((fareN.x - 0.5) * 6);
    const gy = Math.round((fareN.y - 0.5) * 4);
    c.fillStyle = '#000';
    c.fillRect(Math.round(cx - 17), Math.round(cy - 7), 8, 4);
    c.fillRect(Math.round(cx + 9), Math.round(cy - 7), 8, 4);
    c.fillStyle = '#e8f4f6';
    c.fillRect(Math.round(cx - 14 + gx * 0.4), Math.round(cy - 6 + gy * 0.4), 2, 2);
    c.fillRect(Math.round(cx + 12 + gx * 0.4), Math.round(cy - 6 + gy * 0.4), 2, 2);
  }
  function kareCiz(z) {
    if (suretGoster) return;
    if (parazit > performance.now()) {
      const g = c.createImageData(W, H), px = new Uint32Array(g.data.buffer);
      for (let i = 0; i < px.length; i++) px[i] = Math.random() < 0.5 ? 0xff000000 : 0xff5a6a6e;
      c.putImageData(g, 0, 0);
      return;
    }
    if (gorunum === 'dondur' && donuk) {
      c.drawImage(donuk, 0, 0, W, H);
      B.griIsle(c, W, H, { gurultu: 3 });
      return;
    }
    if (gorunum === 'canli' && B.acikMi()) {
      if (!B.ciz(c, W, H)) return;
      B.griIsle(c, W, H);
      if (noktalar && B.d.yuz) {
        c.fillStyle = '#f0201a';
        const f = B.d.yuz.nokta;
        for (let i = 0; i < f.length; i += 4) {
          const [x, y] = B.yer(1 - f[i].x, f[i].y, W, H);
          c.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
      }
      return;
    }
    cizimYuz(z);
  }
  function dongu() {
    if (dongude) return;
    dongude = true;
    let son = 0;
    (function k(z) {
      if ($('#karakter').hidden) {
        dongude = false;
        return;
      }
      requestAnimationFrame(k);
      if (z - son < 80) return;
      son = z;
      kareCiz(z);
    })(0);
    (function osd() {
      if ($('#karakter').hidden) return;
      const d = B.d;
      const konum = V ? V.konumKisa() : '';
      const satirlar = !B.acikMi() ? ['KAMERA: KAPALI', 'MODEL: SENTETİK SURET']
        : d.model !== 'hazir' ? ['KAMERA: AÇIK', d.model === 'hata' ? 'YÜZ: OKUNAMIYOR' : 'BİYOMETRİ YÜKLENİYOR…']
          : [
            `KİŞİ: ${d.yuzSayi}`,
            `YÜZ: ${d.yuzVar ? 'KİLİTLİ' : 'ARANIYOR'}`,
            `GÖZ: ${d.yuzVar ? (d.gozKapali ? 'KAPALI' : 'AÇIK') : '-'}`,
            `KIRPMA: ${d.kirpma}`,
            `İFADE: ${d.gulumseme > 0.35 ? 'SAPMA (GÜLÜYOR)' : 'SABİT'}`,
            `ODA IŞIĞI: %${Math.round(d.isik * 100)}`,
          ];
      if (konum) satirlar.push(konum.toUpperCase());
      osdEl.textContent = '';
      satirlar.forEach((s) => {
        const li = document.createElement('li');
        li.textContent = s;
        osdEl.appendChild(li);
      });
      setTimeout(osd, 220);
    })();
  }

  // ---------- slayt 1: kimlik ----------
  async function adAdimi() {
    adimYaz(1);
    const tarih = (window.AYAR && window.AYAR.dogusTarih) ? window.AYAR.dogusTarih() : 'bugün';
    const davetli = D.ad();
    if (davetli && D.var()) {
      $('#k-ad').textContent = davetli;
      await yaz(`Bugün doğuş günü (${tarih}). Kayıttaki adın ${davetli}.`);
      await bekle(900);
      await yaz(`Bugün doğuş günü (${tarih}). Kayıttaki adın ${davetli}. Değiştirilemez.`, { hiz: 0 });
      await dugmeler([{ yazi: '[DEVAM ET]', deger: 1 }]);
      return;
    }
    await yaz(`Bugün doğuş günü (${tarih}). Davetsiz geldin. Adını gir.`);
    const f = document.createElement('form');
    f.className = 'k-form';
    f.autocomplete = 'off';
    const g = document.createElement('input');
    g.type = 'text';
    g.maxLength = 24;
    g.placeholder = 'adını yaz';
    g.spellcheck = false;
    g.autocomplete = 'off';
    g.value = kayit.ad || '';
    g.setAttribute('aria-label', 'Adın');
    const b = document.createElement('button');
    b.type = 'submit';
    b.className = 'k-dugme';
    b.textContent = 'KAYDET';
    f.append(g, b);
    isEl.textContent = '';
    isEl.appendChild(f);
    g.focus({ preventScroll: true });
    await new Promise((coz) => {
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const ad = g.value.trim().slice(0, 24);
        if (ad) {
          kayit.ad = ad;
          depo.yaz('ad', ad);
        }
        coz();
      });
    });
    isEl.textContent = '';
    $('#k-ad').textContent = kayit.ad || O.misafir();
  }

  // ---------- slayt 2: çift kanallı akustik testi ----------
  function vuYak(sol, sag, etiket) {
    if (!vuKutu) return;
    vuKutu.hidden = false;
    if (vuEtiket) vuEtiket.textContent = etiket || '';
    if (vuSol) vuSol.classList.toggle('aktif', !!sol);
    if (vuSag) vuSag.classList.toggle('aktif', !!sag);
  }
  async function sesAdimi() {
    adimYaz(2);
    await yaz('Bu kaset çift kanallı (3B) sesle çalışır. Kulaklığın takılı mı?');
    const s = await dugmeler([
      { yazi: '[KULAKLIK TAKILI]', deger: 'kulaklik' },
      { yazi: '[HOPARLÖR]', deger: 'hoparlor', ikincil: true },
      { yazi: '[SESSİZ DEVAM ET]', deger: 'sessiz', ikincil: true },
    ]);
    depo.yaz('kulaklik', s === 'kulaklik' ? '1' : '0');
    if (s === 'sessiz') {
      Ses.uyu();
      return;
    }
    Ses.uyan();
    if (s !== 'kulaklik') return;
    await yaz('Sol kanal.', { hiz: 0 });
    vuYak(true, false, 'SOL KANAL // -1.5m');
    Ses.adimlar(-1.5, 0.05, 0.42, 1);
    await bekle(1400);
    await yaz('Sağ kanal.', { hiz: 0 });
    vuYak(false, true, 'SAĞ KANAL // +1.5m');
    Ses.adimlar(1.5, 0.05, 0.42, 1);
    await bekle(1400);
    await yaz('Arkan.', { hiz: 0 });
    vuYak(true, true, 'ARKA ALAN // +1.6m');
    Ses.adimlar(0.1, 1.6, 0.44, 2);
    await bekle(2100);
    vuYak(false, false, 'TEST TAMAMLANDI');
    await yaz('Duydun. Kulaklığı çıkarma.', { hiz: 0 });
    await bekle(1400);
    // Test bitti. Bu ses testte yoktu.
    vuYak(false, true, 'TANIMSIZ SES // +0.2m');
    Ses.kayit('yutkun', { x: 0.16, z: 0.2, ses: 0.36 });
    if (window.CRT) window.CRT.bozulma(160, 0.5);
    await bekle(1400);
    if (vuKutu) vuKutu.hidden = true;
  }

  // ---------- slayt 3: anatomik sapma ve psikolojik oda beyanı ----------
  async function sorguAdimi() {
    adimYaz(3);
    if (V) {
      await yaz(V.disarisiSoz());
      await bekle(1800);
    }
    if (depo.al('dilek_tuttu') === '1') {
      await yaz('Girişte mumları söndürmeye çalıştın. Beşinci mum sönmedi.');
      await bekle(1700);
    }
    await yaz('Bulunduğun odanın kapısı şu an kapalı mı?');
    const kapi = await dugmeler([
      { yazi: '[KAPALI]', deger: 'kapali' },
      { yazi: '[AÇIK]', deger: 'acik', ikincil: true },
      { yazi: '[ARKAMDA KAPI YOK]', deger: 'yok', ikincil: true },
    ]);
    depo.yaz('kapi_durum', kapi);
    const kapiEtiket = { kapali: 'kapalı (beyan)', acik: 'açık (beyan)', yok: 'kapı yok (beyan)' }[kapi] || 'belirsiz';
    if ($('#k-kapi-bilgi')) $('#k-kapi-bilgi').textContent = kapiEtiket;
    const cevap1 = kapi === 'kapali'
      ? 'Kilitli olduğundan emin misin? Not edildi.'
      : kapi === 'acik'
        ? 'Kapatmak için arkana dönme. Not edildi.'
        : 'Duvarların arkası her zaman boş değildir. Not edildi.';
    await yaz(cevap1);
    await bekle(1500);

    await yaz('Bugün onun doğuş günü. İyi ki doğdun diyecek misin?');
    const kutla = await dugmeler([
      { yazi: '[HAYIR — SUS]', deger: '0' },
      { yazi: '[EVET — KUTLA]', deger: '1', ikincil: true },
    ]);
    depo.yaz('kutladi', kutla);
    depo.yaz('ses_beyan', kutla === '1' ? 'evet' : 'hayir');
    if (kutla === '1') {
      Ses.kayit('sus', { x: 0.14, z: 0.14, ses: 0.9 });
      Ses.kayit('vur', { x: -0.2, z: 0.18, ses: 0.85 });
      Ses.parazit(0.28, 0.14);
      if (!azalt && window.CRT) {
        window.CRT.bozulma(320, 1.0);
        window.CRT.anlik('yuz', 140);
      }
      await yaz('YANLIŞ. DOĞUŞ GÜNÜNDE KONUŞANA BİZZAT YANIT VERİR. PROTOKOL II İHLALİ.');
    } else {
      await yaz('Doğru karar. Nefesini de tut.');
    }
    await bekle(1500);
  }

  // ---------- slayt 4: canlı biyometrik kamera taraması ----------
  async function kameraAdimi() {
    adimYaz(4);
    await yaz('Biyometrik yüz taraması.');
    const not = document.createElement('p');
    isEl.textContent = '';
    not.className = 'k-acik-not';
    const izin = (async () => dugmeler([
      { yazi: '[KAMERAYI AÇ]', deger: 'evet' },
      { yazi: '[KAMERASIZ DEVAM ET]', deger: 'hayir', ikincil: true },
    ]))();
    not.textContent = 'Bu adım kameranı kullanır. Görüntü yalnızca bu sekmenin belleğinde işlenir; kaydedilmez ve hiçbir sunucuya gönderilmez. Reddedersen oyun aynen sürer; açtıysan sol alttan tek dokunuşla kapatabilirsin.';
    isEl.prepend(not);
    const k = await izin;
    if (k !== 'evet') {
      B.izin.yaz('red');
      return false;
    }
    await yaz('Tarayıcın soruyor. Karar senin.', { hiz: 0 });
    const a = await B.ac();
    B.izin.yaz(a ? 'evet' : 'red');
    return a;
  }

  async function yuzBekle() {
    gorunum = 'canli';
    if (!(await kosul(() => B.d.model !== 'yukleniyor' && B.d.model !== 'yok', 45000))) return false;
    if (B.d.model !== 'hazir') return false;
    await yaz('Yüzünü bulmaya çalışıyorum.', { hiz: 0 });
    if (await kosul(() => B.d.yuzVar, 7000)) return true;
    await yaz('Göremiyorum. Ekrana yaklaş, yüzün aydınlansın.', { hiz: 0 });
    return kosul(() => B.d.yuzVar, 9000);
  }
  async function komut(m, f, ms) {
    await yaz(m, { hiz: 0 });
    const ok = await kosul(f, ms || 7000);
    Ses.tik(0.3);
    await bekle(ok ? 450 : 200);
    return ok;
  }
  async function gozKapat() {
    await yaz('Gözlerini kapat.', { hiz: 0 });
    await bekle(1300);
    await yaz('Üç saniye. Açma. Sesle sayacağım.', { hiz: 0 });
    const kapandi = await kosul(() => B.d.gozKapali, 9000);
    if (!kapandi) return false;
    Ses.cinlama(0.7);
    for (let dene = 0; dene < 3; dene++) {
      const bas = performance.now();
      let sayi = 0, tamam = true;
      while (performance.now() - bas < 3100) {
        if (!B.acikMi()) {
          Ses.cinlama(0);
          return false;
        }
        if (!B.d.gozKapali) {
          tamam = false;
          break;
        }
        const s = Math.floor((performance.now() - bas) / 1000);
        if (s > sayi) {
          sayi = s;
          Ses.tik(0.6);
          Sn.titret(40);
          if (sayi === 1) Ses.kayit('kumas1', { x: 0.7, z: 0.6, ses: 0.48 });
          if (sayi === 2) {
            Ses.kayit('kokla', { x: -0.2, z: 0.16, ses: 0.72 });
            setTimeout(() => Ses.kayit('sus', { x: 0.14, z: 0.14, ses: 0.82 }), 480);
          }
        }
        await uyu(60);
      }
      if (tamam) break;
      await yaz('Açtın. Yine.', { hiz: 0 });
      if (!(await kosul(() => B.d.gozKapali, 5000))) {
        Ses.cinlama(0);
        return !!B.ozel.kapaliGoz;
      }
    }
    Ses.cinlama(0);
    donuk = B.ozel.kapaliGoz ? B.ozel.kapaliGoz.tuval : null;
    if (donuk) gorunum = 'dondur';
    yaziEl.textContent = '';
    noktalar = false;
    Ses.can(116.54, 7, 0.55);
    Sn.titret([60, 80, 60]);
    await kosul(() => !B.d.gozKapali, 6000);
    return true;
  }
  async function tarama() {
    const bulundu = await yuzBekle();
    if (!B.acikMi()) return cizim();
    if (!bulundu) {
      await yaz('Yüzünü okuyamadım. Olsun. Görüntü yeter.', { hiz: 0 });
      await bekle(1700);
      return;
    }
    noktalar = true;
    await yaz('Buldum.', { hiz: 0 });
    await bekle(1000);
    await komut('Başını sağa çevir.', () => B.d.yaw > 0.3);
    await komut('Sola.', () => B.d.yaw < -0.3);
    await komut('Doğrudan lense bak.', () => B.d.bakiyor && Math.abs(B.d.yaw) < 0.25);
    if (B.d.yuzSayi >= 2) {
      await yaz('Yanındaki kim? Neyse. Biriniz yeter.', { hiz: 0 });
      await bekle(1800);
    }
    const kapatti = await gozKapat();
    if (!B.acikMi()) return cizim();
    if (!kapatti && B.ozel.kapaliGoz) {
      donuk = B.ozel.kapaliGoz.tuval;
      gorunum = 'dondur';
      noktalar = false;
      await yaz('Kapatmadın. Ama kırptın.', { hiz: 0 });
      await bekle(2300);
    }
    if (gorunum === 'dondur') {
      await bekle(850);
      await yaz('Gözlerin kapalıyken böyle görünüyorsun.');
      await bekle(2100);
      await yaz('Bunu ilk kez görüyorsun.');
      await bekle(1200);
      if (!azalt) {
        // Donmuş kendi yüzün bakarken gözleri oyulup çenesi uzar!
        suretGoster = true;
        B.suretCiz(tuval);
        Ses.kayit('omuz', { x: 0.18, z: 0.16, ses: 0.82 });
        Ses.ters(0.45, 0.28);
        if (window.CRT) window.CRT.bozulma(360, 1.15);
        await uyu(460);
        suretGoster = false;
      }
      await bekle(900);
      Y.dinlen(0);
    }
    gorunum = 'canli';
    noktalar = false;
    parazit = performance.now() + 480;
    Ses.parazit(0.42, 0.1);
    await yaz('Son bir şey. Odanın ışığını kapat.', { hiz: 0 });
    const once = B.d.isik;
    const karardi = await kosul(() => B.d.isik < 0.12 || once - B.d.isik > 0.12, 8500);
    await yaz(karardi ? 'Teşekkürler.' : 'Kapatmadın. Sorun değil. Burası zaten aydınlanmıyor.', { hiz: 0 });
    await bekle(1700);
  }
  async function cizim() {
    gorunum = 'cizim';
    parazit = performance.now() + 300;
    await yaz('Yüz vermedin. Öyleyse seni biz çizeriz.');
    await bekle(2400);
    await yaz('Benzedi mi? Fark etmez. Gözler zaten seni izliyor.');
    await bekle(1900);
  }

  // Sinyal eşiği kaydırıcısı: yukarı çekilir, kendi aşağı düşer.
  (function () {
    const g = $('#k-cesaret');
    if (!g) return;
    let z = 0, taban = 3;
    const in_ = () => {
      clearInterval(z);
      z = setInterval(() => {
        if (+g.value > taban) g.value = +g.value - 1;
        else {
          clearInterval(z);
          taban = Math.max(0, taban - 1);
          g.value = taban;
        }
      }, 90);
    };
    g.addEventListener('change', in_);
    g.addEventListener('pointerup', in_);
  })();

  Y.kaydet('karakter', async () => {
    gorunum = 'cizim';
    suretGoster = false;
    if (vuKutu) vuKutu.hidden = true;
    $('#k-ad').textContent = D.ad() || '—';
    const yerYaz = () => { if ($('#k-yer')) $('#k-yer').textContent = (V && V.konumKisa()) || 'yerel'; };
    yerYaz();
    O.dinle('cevre', yerYaz);
    if ($('#k-kapi-bilgi')) $('#k-kapi-bilgi').textContent = 'belirsiz';
    isEl.textContent = '';
    yaziEl.textContent = '';
    dongu();

    const gulumsemeKes = B.dinle('gulumsedi', () => {
      if ($('#karakter').hidden || suretGoster) return;
      parazit = performance.now() + 340;
      Ses.parazit(0.32, 0.15);
      if (window.CRT) window.CRT.bozulma(260, 0.8);
      yaziEl.textContent = 'Gülüyorsun. Kayıtta komik bir şey yok.';
    });

    Y.gerilim(0.08);
    await adAdimi();
    await sesAdimi();
    Y.gerilim(0.14);
    await sorguAdimi();
    Y.gerilim(0.2);
    const acildi = await kameraAdimi();
    if (acildi) {
      gorunum = 'canli';
      await tarama();
    } else {
      await cizim();
    }
    gulumsemeKes();

    // Slayt 5: Suret / Alternate fotokopi bozulması + kısık fısıltı
    adimYaz(5);
    if (!azalt) {
      suretGoster = true;
      B.suretCiz(tuval);
      Ses.ters(0.45, 0.28);
      Ses.kayit('vur', { x: -0.2, z: 0.2, ses: 0.72 });
      if (window.CRT) {
        window.CRT.bozulma(380, 1.2);
        window.CRT.anlik('yuz', 160);
      }
      await uyu(340);
      suretGoster = false;
      parazit = performance.now() + 280;
    }
    const hedefAd = D.ad();
    Ses.soyle(hedefAd ? `${hedefAd}. bugün doğuş günüm. arkana bakma.` : 'bugün doğuş günüm. arkana bakma.', 0.5);
    await yaz('Biyometrik iz eşleşti (%98,4). Doğuş kaseti geri sarılıyor.', { hiz: 0 });
    await bekle(1500);
    await Y.gec('inis', 1200, 700);
  });
})();
