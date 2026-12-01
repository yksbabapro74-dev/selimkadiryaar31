// Düğüm 31 Giriş Terminali: analog kaset deck, manuel frekans hizalama, canlı osiloskop ve hedef telemetrisi.
(function () {
  'use strict';
  const O = window.Ortak, Ses = window.Ses, S = window.Sifre, D = window.Davet, Y = window.Yonetmen, V = window.Veri;
  const { depo, kayit, azalt } = O;
  const $ = (s) => document.querySelector(s);

  function raporOku() {
    try { return JSON.parse(depo.al('rapor') || 'null'); } catch (e) { return null; }
  }
  function sureYaz(ms) {
    const dk = Math.round(ms / 60000);
    if (dk < 1) return 'az önce';
    if (dk < 60) return `${dk} dakika önce`;
    const sa = Math.round(dk / 60);
    if (sa < 24) return `${sa} saat önce`;
    return `${Math.round(sa / 24)} gün önce`;
  }

  // Canlı yerel düğüm günlüğü (en fazla 6 satır)
  const logSatirlar = [];
  function logEkle(metin, uyari) {
    const ol = $('#m-canli-log');
    if (!ol) return;
    const d = new Date(), iki = (n) => String(n).padStart(2, '0');
    const damga = `[${iki(d.getHours())}:${iki(d.getMinutes())}:${iki(d.getSeconds())}]`;
    logSatirlar.push({ damga, metin, uyari: !!uyari });
    while (logSatirlar.length > 6) logSatirlar.shift();
    ol.textContent = '';
    logSatirlar.forEach((x) => {
      const li = document.createElement('li');
      if (x.uyari) li.className = 'uyari';
      li.textContent = `${x.damga} ${x.metin}`;
      ol.appendChild(li);
    });
  }

  function saatGuncelle() {
    const el = $('#m-saat-ust'), kalan = $('#m-0412');
    if ($('#magaza').hidden) return;
    const d = new Date(), iki = (n) => String(n).padStart(2, '0');
    if (el) el.textContent = `${iki(d.getHours())}:${iki(d.getMinutes())}:${iki(d.getSeconds())}`;
    if (kalan && V && V.kalan0412) kalan.textContent = V.kalan0412();
  }

  function gecmisiYaz() {
    const r = raporOku();
    const ad = D.ad();
    const adim = depo.al('perde');
    if (r) {
      const eskiKapsam = $('#m-eski-kapsam');
      if (eskiKapsam) eskiKapsam.hidden = false;
    }
    if (!r && (!adim || adim === 'magaza')) return;
    if (r) {
      $('#m-indirme').textContent = '1';
      $('#m-guncel').textContent = sureYaz(Date.now() - r.bitti);
      $('#m-surum-no').textContent = 'derleme #32';
      $('#m-surum-yazi').textContent = `${ad || 'yerel_oturum'} eklendi.`;
      $('#m-takipci').textContent = '1 bağlı';
      const liste = $('#m-yorum-liste');
      liste.textContent = '';
      const li = document.createElement('li');
      const ust = document.createElement('p');
      ust.className = 'm-yorum-ust';
      ust.textContent = `${ad || 'yerel_oturum'} · oturum süresi: ${Math.max(1, Math.round(r.sure / 60000))} dk`;
      const yaz = document.createElement('p');
      yaz.textContent = r.kipirdadi ? 'çıkış menüsü yok.' : 'çıkış menüsü yok. kıpırdamadım. yine de yok.';
      li.append(ust, yaz);
      liste.appendChild(li);
      $('#m-yorum-sayi').textContent = '(1)';
      $('#m-yorum-bos').hidden = true;
      $('#m-aciklama').textContent = 'kayıt tamamlandı. yeni bant izleri işlendi.';
    } else {
      $('#m-guncel').textContent = 'az önce';
      $('#m-surum-yazi').textContent = `${ad || 'yerel_oturum'} ekleniyor.`;
    }
  }

  function sistemYaz() {
    const k = O.kimlik();
    if ($('#m-os')) $('#m-os').textContent = `${k.os} · ${k.tarayici}`;
    if (V && V.d) {
      if ($('#m-konum')) $('#m-konum').textContent = V.konumKisa();
      if ($('#m-hava')) $('#m-hava').textContent = V.havaOzet();
      if ($('#m-ay')) $('#m-ay').textContent = `${V.d.ayAd} (%${V.d.ayYuzde})`;
      if ($('#m-gpu') && V.d.gpu) $('#m-gpu').textContent = V.d.gpu;
      if ($('#m-hz')) {
        const parca = [];
        if (V.d.hz) parca.push(`${V.d.hz} Hz`);
        if (V.d.pil !== null) parca.push(`pil %${V.d.pil}${V.d.sarj ? ' AC' : ''}`);
        $('#m-hz').textContent = parca.join(' · ') || '60 Hz';
      }
    }
  }

  // ---------- analog frekans hizalama (88.0 - 108.0 MHz, ana taşıyıcı 93.1 MHz) ----------
  let frekans = 89.6;
  let sinyalKilit = false;
  let gizli884 = false, gizli1041 = false, sonFrekSes = 0;
  let dogusMuzik = null;

  function dogusMuzikKes() {
    if (dogusMuzik && dogusMuzik.dur) dogusMuzik.dur();
    dogusMuzik = null;
  }

  function sinyalYakinlik(f) {
    return Math.max(0, 1 - Math.abs(f - 93.1) / 3.8);
  }

  function frekansGuncelle(yeniVal, sessiz) {
    frekans = Math.round(yeniVal * 10) / 10;
    const metin = `${frekans.toFixed(1)} MHz`;
    if ($('#m-frek-deger')) $('#m-frek-deger').textContent = metin;
    if ($('#m-frek-osd')) $('#m-frek-osd').textContent = metin;

    const yakin = sinyalYakinlik(frekans);
    const kilit = Math.abs(frekans - 93.1) <= 0.25;
    const ledler = document.querySelectorAll('#m-led i');
    const aktifSayi = Math.max(1, Math.round(yakin * ledler.length));
    ledler.forEach((l, i) => {
      l.className = '';
      if (i < aktifSayi) l.className = kilit ? 'kilit' : (i >= 6 ? 'orta' : 'acik');
    });

    const mon = $('#m-monitor'), not = $('#m-tuner-not'), oyna = $('#m-oyna'), yazi = $('#m-kapak-yazi');
    if (mon) mon.classList.toggle('kilitli', kilit);
    if (oyna) oyna.classList.toggle('hazir', kilit);

    if (!sessiz && performance.now() - sonFrekSes > 80) {
      sonFrekSes = performance.now();
      Ses.frekansSes(yakin);
    }

    if (kilit) {
      if (!sinyalKilit) {
        sinyalKilit = true;
        if (window.CRT) window.CRT.bozulma(220, 0.7);
        Ses.degauss(0.28);
        if (!sessiz) {
          dogusMuzikKes();
          dogusMuzik = Ses.dogumGunu(0.11, 1);
        }
        logEkle('93.1 MHz DOĞUŞ TAŞIYICISI kilitlendi. Kaset oynatmaya hazır.', true);
      }
      if (not) {
        not.textContent = 'DOĞUŞ TAŞIYICISI KİLİTLENDİ (93.1 MHz) // BANT OKUMAYA HAZIR — KASETİ SÜR VE OYNAT';
        not.className = 't-tuner-not kilit';
      }
      if (yazi && !$('#m-kapak-resim').dataset.degisti) {
        yazi.textContent = '93.1 MHz DOĞUŞ TAŞIYICISI KİLİTLİ — ERİŞİM ANAHTARI BEKLENİYOR';
      }
    } else if (Math.abs(frekans - 88.4) <= 0.2) {
      sinyalKilit = false;
      if (not) {
        not.textContent = '88.4 MHz [SIZINTI] // "...1921 doğuş günü fotoğrafı... arka sırada biri var... bakma..."';
        not.className = 't-tuner-not';
      }
      if (!gizli884) {
        gizli884 = true;
        logEkle('88.4 MHz: 1921 okul arşivi doğuş günü sızıntısı yakalandı.');
        Ses.fisilti(1.4);
      }
    } else if (Math.abs(frekans - 104.1) <= 0.2) {
      sinyalKilit = false;
      if (not) {
        not.textContent = '104.1 MHz [HAYALET KANAL] // "iyi ki doğdum... kapı değil, ekranın arkası... /dogus · /duydun"';
        not.className = 't-tuner-not kilit';
      }
      if (!gizli1041) {
        gizli1041 = true;
        logEkle('104.1 MHz: doğuş fısıltısı tespit edildi (/dogus · /duydun).', true);
        if (window.CRT) window.CRT.anlik('goz', 110);
        Ses.vurus(0.5);
      }
    } else {
      sinyalKilit = false;
      if (not) {
        not.textContent = yakin > 0.65
          ? 'Doğuş taşıyıcısı yakında... İnce ayar yap (93.1 MHz).'
          : 'Bant gürültüsü yüksek. Gizli taşıyıcı sinyaller 88.4 · 93.1 · 104.1 MHz aralığında sızıyor.';
        not.className = 't-tuner-not';
      }
    }
  }

  const slider = $('#m-frekans');
  if (slider) {
    slider.addEventListener('input', () => {
      if (!Ses.acikMi() && depo.al('ses') !== '0') Ses.uyan();
      frekansGuncelle(Number(slider.value) / 10, false);
    });
  }
  const otokilit = $('#m-otokilit');
  if (otokilit && slider) {
    otokilit.addEventListener('click', () => {
      Ses.uyan();
      slider.value = '931';
      frekansGuncelle(93.1, false);
    });
  }

  // ---------- canlı CRT osiloskop ve kilitli siluet monitörü ----------
  function sinyalBaslat() {
    const t = $('#m-sinyal');
    if (!t) return;
    const c = t.getContext('2d');
    const W = t.width, H = t.height;
    let fareHiz = 0, sonFare = null, subliminal = 0, sonrakiSub = performance.now() + 8500 + Math.random() * 5000, son = 0;

    addEventListener('pointermove', (e) => {
      if ($('#magaza').hidden) return;
      if (sonFare) fareHiz = Math.min(2.0, fareHiz + Math.hypot(e.clientX - sonFare[0], e.clientY - sonFare[1]) * 0.014);
      sonFare = [e.clientX, e.clientY];
    }, { passive: true });

    (function kare(z) {
      if ($('#magaza').hidden) return;
      requestAnimationFrame(kare);
      const n = performance.now();
      if (z - son < (azalt ? 420 : 62)) return;
      son = z;
      fareHiz *= 0.86;
      const yakin = sinyalYakinlik(frekans);

      c.fillStyle = '#020403';
      c.fillRect(0, 0, W, H);

      // Hafif CRT ızgara çizgileri
      c.strokeStyle = 'rgba(72, 108, 84, 0.14)';
      c.lineWidth = 1;
      for (let gx = 42; gx < W; gx += 42) {
        c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke();
      }
      for (let gy = 39; gy < H; gy += 39) {
        c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      }

      // 93.1 MHz yaklaştıkça parazit içinden beliren uzun figür silueti
      if (yakin > 0.35) {
        const alfa = Math.min(0.88, (yakin - 0.35) * 1.25);
        c.save();
        c.globalAlpha = alfa;
        const sallan = azalt ? 0 : Math.sin(z / 700) * 3;
        c.fillStyle = '#070a08';
        c.beginPath();
        c.ellipse(W * 0.5 + sallan, H * 0.36, 22, 31, 0, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(W * 0.5 - 48 + sallan, H);
        c.quadraticCurveTo(W * 0.5 - 42 + sallan, H * 0.52, W * 0.5 + sallan, H * 0.5);
        c.quadraticCurveTo(W * 0.5 + 42 + sallan, H * 0.52, W * 0.5 + 48 + sallan, H);
        c.closePath();
        c.fill();
        if (yakin > 0.72) {
          c.fillStyle = sinyalKilit ? '#e0241a' : '#d8e4dc';
          c.fillRect(Math.round(W * 0.5 - 8 + sallan), Math.round(H * 0.34), 3, 2);
          c.fillRect(Math.round(W * 0.5 + 5 + sallan), Math.round(H * 0.34), 3, 2);
        }
        c.restore();
      }

      // Manyetik bant kumlanması (kilitlendikçe azalır)
      if (!azalt) {
        const kumAdet = Math.round(320 - yakin * 180);
        for (let i = 0; i < kumAdet; i++) {
          const g = 18 + Math.floor(Math.random() * 58);
          c.fillStyle = `rgb(${g},${g + 5},${g})`;
          c.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2.5, 1);
        }
      }

      // Çift izli osiloskop: ana taşıyıcı + ikincil faz bozulması
      const genlik = 7 + (1 - yakin) * 26 + fareHiz * 20;
      c.strokeStyle = sinyalKilit || fareHiz > 0.55 ? '#e0241a' : '#83a88d';
      c.lineWidth = 1.4;
      c.beginPath();
      for (let x = 0; x < W; x += 3) {
        const nabiz = sinyalKilit ? Math.exp(-Math.pow(((x + z * 0.14) % 140) - 70, 2) / 90) * 26 : 0;
        const y = H * 0.54 - nabiz + Math.sin(x * 0.045 + z * 0.009) * (genlik * 0.42) + (Math.random() - 0.5) * (genlik * 0.55);
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // İkincil kehribar faz izi
      c.strokeStyle = 'rgba(212, 136, 23, 0.35)';
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 0; x < W; x += 5) {
        const y = H * 0.54 + Math.cos(x * 0.03 - z * 0.006) * (6 + (1 - yakin) * 14);
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Subliminal 95ms figür parlaması
      if (!azalt && n >= sonrakiSub) {
        subliminal = n + 95;
        sonrakiSub = n + 8500 + Math.random() * 5500;
      }
      if (!azalt && n < subliminal) {
        c.fillStyle = 'rgba(0,0,0,0.88)';
        c.beginPath();
        c.ellipse(W * 0.5, H * 0.4, 28, 40, 0, 0, Math.PI * 2);
        c.fill();
        c.fillRect(W * 0.5 - 46, H * 0.55, 92, H * 0.45);
        c.fillStyle = '#e0241a';
        c.fillRect(Math.round(W * 0.5 - 10), Math.round(H * 0.37), 3, 2);
        c.fillRect(Math.round(W * 0.5 + 7), Math.round(H * 0.37), 3, 2);
        O.vhsCiz(c, W, H, 1.5);
      }
    })(0);
  }

  function yaziyorGoster() {
    const el = $('#m-yaziyor');
    const ad = D.ad() || O.misafir();
    setTimeout(() => {
      if (!document.querySelector('#magaza') || $('#magaza').hidden) return;
      el.textContent = `${ad} düğümden yazıyor…`;
      el.hidden = false;
      setTimeout(() => { el.hidden = true; }, azalt ? 6000 : 4800);
    }, 14000);
  }

  function cikisYaz() {
    const c = window.AYAR && window.AYAR.cikis;
    if (!c) return;
    const hedef = new Date(`${c}T00:00:00`);
    if (Number.isNaN(hedef.getTime())) return;
    const g = Math.ceil((hedef - Date.now()) / 864e5);
    $('#m-cikis-satir').hidden = false;
    $('#m-cikis').textContent = g > 0 ? `${g} gün` : 'açık';
  }

  function devamYaz() {
    const adim = depo.al('perde');
    const r = raporOku();
    const kutu = $('#m-devam');
    kutu.textContent = '';
    if (!r && (!adim || adim === 'magaza')) return;
    const kapiDugme = (yazi, f) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'm-oyna m-ikincil';
      b.textContent = yazi;
      b.addEventListener('click', f);
      kutu.appendChild(b);
    };
    $('#m-oyna').textContent = r ? '[KASETİ BAŞTAN OYNAT]' : '[KALDIĞIN YERDEN DEVAM ET]';
    if (r) kapiDugme('[KANIT DOSYASINA DÖN]', () => anahtarla(() => gecis('final')));
    kutu.hidden = !r;
    if (r) {
      const a = document.createElement('a');
      a.className = 'm-oyna m-ikincil';
      a.href = 'kat31.html';
      a.textContent = '[HAM ARŞİV: KAT -31]';
      kutu.appendChild(a);
    }
  }
  function hedef() {
    const adim = depo.al('perde');
    if (raporOku() || !adim || adim === 'magaza' || adim === 'final') return 'karakter';
    return adim;
  }

  // ---------- 5-bit doğuş mumu tuzağı (11111₂ = 31) ----------
  let mumCalisiyor = false;
  function mumDurumYukle() {
    if (depo.al('dilek_tuttu') !== '1') return;
    const kutu = $('#m-mum-kutu'), mumlar = document.querySelectorAll('#m-mumlar .t-mum');
    const sayac = $('#m-mum-sayac'), durum = $('#m-mum-durum'), dugme = $('#m-ufle'), bag = $('#m-sunak-bag');
    if (!kutu || mumlar.length < 5) return;
    for (let i = 0; i < 4; i++) mumlar[i].classList.add('sondu');
    mumlar[4].classList.add('yanik-kor');
    kutu.classList.add('kor-alarm');
    if (sayac) sayac.textContent = '1 / 5 SÖNMÜYOR';
    if (durum) {
      durum.textContent = 'BEŞİNCİ MUM SÖNMEDİ. DİLEĞİN DUYULDU. BUGÜN ONUN GÜNÜ.';
      durum.classList.add('kor');
    }
    if (dugme) {
      dugme.textContent = '[BEŞİNCİ MUM SÖNMÜYOR]';
      dugme.disabled = true;
    }
    if (bag) bag.hidden = false;
  }

  const ufleBtn = $('#m-ufle');
  if (ufleBtn) {
    ufleBtn.addEventListener('click', async () => {
      if (mumCalisiyor || depo.al('dilek_tuttu') === '1') return;
      mumCalisiyor = true;
      Ses.uyan();
      const kutu = $('#m-mum-kutu'), mumlar = document.querySelectorAll('#m-mumlar .t-mum');
      const sayac = $('#m-mum-sayac'), durum = $('#m-mum-durum'), bag = $('#m-sunak-bag');
      ufleBtn.disabled = true;
      ufleBtn.textContent = '[ÜFLENİYOR…]';
      if (durum) durum.textContent = 'Dilek tutma. Sadece söndür…';

      const adimMs = azalt ? 140 : 460;
      for (let i = 0; i < 4; i++) {
        await new Promise((r) => setTimeout(r, adimMs));
        if ($('#magaza').hidden) return;
        mumlar[i].classList.add('sondu');
        if (sayac) sayac.textContent = `${4 - i} / 5 YANIYOR`;
        if (!Ses.kayit('soluk', { ses: 0.45, sure: 0.55 })) Ses.tik(0.4);
      }

      await new Promise((r) => setTimeout(r, azalt ? 220 : 620));
      if ($('#magaza').hidden) return;

      // Beşinci mum (1) sönmez — kan kırmızısı parlar ve tuzak patlar.
      mumlar[4].classList.add('yanik-kor');
      if (kutu) kutu.classList.add('kor-alarm');
      if (sayac) sayac.textContent = '1 / 5 SÖNMÜYOR';
      if (durum) {
        durum.textContent = 'BEŞİNCİ MUM SÖNMEDİ. DİLEĞİN DUYULDU. BUGÜN ONUN GÜNÜ.';
        durum.classList.add('kor');
      }
      ufleBtn.textContent = '[BEŞİNCİ MUM SÖNMÜYOR]';
      if (bag) bag.hidden = false;
      depo.yaz('dilek_tuttu', '1');
      logEkle('Doğuş nöbeti: ilk 4 mum söndü; 5. bit (1) sönmeyi reddetti.', true);
      logEkle('SUNAK KATI AÇILDI → /dogus', true);

      if (!azalt && window.CRT) {
        window.CRT.bozulma(480, 1.3);
        window.CRT.anlik('yuz', 170);
      }
      if (!Ses.kayit('vur', { ses: 0.85, x: 0, z: 0.35 })) Ses.vurus(0.85);
      Ses.kapiVur(0.15, 0.5);
      dogusMuzikKes();
      dogusMuzik = Ses.dogumGunu(0.14, 2);
      mumCalisiyor = false;
    });
  }

  async function gecis(ad) {
    dogusMuzikKes();
    Ses.uyan();
    Ses.kasetTak();
    Ses.can(87.31, 12, 0.45);
    Ses.derinlik(0.06);
    if (!azalt && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    if (window.CRT) window.CRT.bozulma(420, 1.0);
    const m = $('#magaza');
    m.classList.add('sonuyor');
    O.depo.yaz('gelis', String((kayit.gelis = kayit.gelis + 1)));
    await Y.gec(ad, 2600, 800);
    m.classList.remove('sonuyor');
  }

  let bekleyen = null;
  function anahtarla(f) {
    if (S.gecti()) {
      f();
      return;
    }
    bekleyen = f;
    const form = $('#m-anahtar');
    form.hidden = false;
    $('#m-anahtar-girdi').focus();
  }
  $('#m-anahtar').addEventListener('submit', (e) => {
    e.preventDefault();
    const g = $('#m-anahtar-girdi'), m = g.value;
    if (!m.trim()) return;
    if (S.dene(m)) {
      g.value = '';
      $('#m-anahtar-cevap').textContent = 'Anahtar doğrulandı. Bunu sana kim verdi?';
      logEkle('Erişim anahtarı kabul edildi. Sektörler çözülüyor…', true);
      Ses.kasetTak();
      g.blur();
      // Şifreli sektör önizlemelerini hemen çöz
      S.resimleriKur($('#magaza'));
      setTimeout(() => { if (bekleyen) bekleyen(); }, azalt ? 200 : 1400);
    } else {
      $('#m-anahtar-cevap').textContent = S.yanlisSoz(m);
      logEkle('Geçersiz erişim anahtarı denemesi kaydedildi.', true);
      Ses.parazit(0.16, 0.08);
      if (window.CRT) window.CRT.bozulma(180, 0.7);
      g.value = '';
      g.focus();
    }
  });

  function kameraSor() {
    const B = window.Bakis;
    return new Promise((coz) => {
      if (B.izin.al() !== 'evet' || B.acikMi() || hedef() === 'karakter') {
        coz();
        return;
      }
      const kutu = $('#m-devam');
      kutu.textContent = '';
      kutu.hidden = false;
      const not = document.createElement('p');
      not.className = 'm-uyari';
      not.textContent = 'Kalınan yerde kamera açıktı. Yine açılsın mı? Görüntü yalnızca bu sekmede işlenir; kaydedilmez, gönderilmez.';
      const ac = document.createElement('button');
      ac.type = 'button';
      ac.className = 'm-oyna m-ikincil';
      ac.textContent = '[kamerayı aç]';
      const yok = document.createElement('button');
      yok.type = 'button';
      yok.className = 'm-oyna m-ikincil';
      yok.textContent = '[kamerasız devam et]';
      ac.addEventListener('click', async () => {
        kutu.hidden = true;
        const a = await B.ac();
        B.izin.yaz(a ? 'evet' : 'red');
        coz();
      });
      yok.addEventListener('click', () => {
        kutu.hidden = true;
        B.izin.yaz('red');
        coz();
      });
      kutu.append(not, ac, yok);
    });
  }
  $('#m-oyna').addEventListener('click', () => {
    Ses.uyan();
    anahtarla(async () => {
      await kameraSor();
      gecis(hedef());
    });
  });

  $('#kaydi-sil').addEventListener('click', () => {
    O.unut();
    try { sessionStorage.clear(); } catch (e) { /* gizli sekme */ }
    window.Davet.unut();
    location.href = './';
  });

  document.querySelectorAll('#magaza img[data-resim]').forEach((im) => {
    im.addEventListener('load', () => {
      im.hidden = false;
      const li = im.closest('li.m-kirik');
      if (!li) return;
      li.classList.remove('m-kirik');
      li.querySelector('span').textContent = li.dataset.yazi;
    }, { once: true });
  });

  let sizintiKuruldu = false;
  function sizinti() {
    if (sizintiKuruldu) return;
    sizintiKuruldu = true;
    const kapak = $('#m-kapak-resim'), yazi = $('#m-kapak-yazi');
    const kapakDegis = () => {
      if ($('#magaza').hidden || kapak.dataset.degisti) return;
      kapak.dataset.degisti = '1';
      if (!S.anahtar()) {
        if (yazi) yazi.textContent = 'SİNYAL ALGILANDI — 93.1 MHz ÜZERİNDEN ANAHTAR BEKLENİYOR';
        logEkle('Sekme odağı döndü. Taşıyıcı hareketlendi.');
        return;
      }
      const yol = 'kamera/c10_uzak.jpg';
      kapak.dataset.resim = yol;
      S.resim(yol).then((u) => {
        kapak.src = u;
        kapak.hidden = false;
        kapak.alt = 'Gece, gözetleme kamerası görüntüsü. Apartman koridorunun dibinde biri duruyor.';
        if (yazi) yazi.textContent = 'KASET #031 // SEKTÖR 10 GÖRÜNTÜSÜ ÇÖZÜLDÜ';
      }).catch(() => {});
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) kapakDegis();
    });
    setTimeout(kapakDegis, 55000);
    setTimeout(() => {
      if (!$('#magaza').hidden) {
        $('#m-oynayan').textContent = 'DURUM: UYANIK · İZLEYİCİ: 2';
        logEkle('Aynı düğümde ikinci izleyici bağlantısı saptandı.', true);
        logEkle('DOĞUŞ GECESİ — EKRAN IŞIĞI CAMDAN SEÇİLİYOR. PERDEYİ KONTROL ET.', true);
        if (!azalt && window.CRT) {
          window.CRT.anlik('yuz', 130);
          window.CRT.bozulma(220, 0.85);
        }
        Ses.kapiVur(0.65, 0.9);
      }
    }, 18000);
    setTimeout(() => {
      if (!$('#magaza').hidden) sistemYaz();
    }, 2200);

    let indi = false, aciklamaDegisti = false;
    addEventListener('scroll', () => {
      if ($('#magaza').hidden || aciklamaDegisti) return;
      if (scrollY > 260) indi = true;
      if (indi && scrollY < 80) {
        aciklamaDegisti = true;
        $('#m-aciklama').textContent = 'Bu kayıt şu an bu sekmeyi ve donanım kimliğini okuyor.';
        logEkle('Okuma yönü tersine döndü. Dosya başlığı güncellendi.');
      }
    }, { passive: true });
  }

  O.dinle('donanim', () => { if (!$('#magaza').hidden) sistemYaz(); });
  O.dinle('cevre', () => {
    if (!$('#magaza').hidden) {
      sistemYaz();
      if (V && V.d.sehir) logEkle(`Çevre sensörü eşleşti: ${V.konumKisa()} (${V.havaOzet()}).`);
    }
  });
  O.dinle('ikinci-sekme', () => {
    if ($('#magaza').hidden) return;
    const el = $('#m-yaziyor');
    el.textContent = 'İkinci sekmeyi kapat.';
    el.hidden = false;
    logEkle('Aynı tarayıcıda ikinci sekme açıldı.', true);
  });
  O.dinle('sarj', (s) => {
    if ($('#magaza').hidden) return;
    const el = $('#m-yaziyor');
    el.textContent = 'Güç kaynağı değişti. Kayıt kesilmez.';
    el.hidden = false;
    logEkle(s.takili ? 'Cihaz şarja takıldı.' : `Güç kesildi (pil %${s.yuzde}).`, true);
    setTimeout(() => { el.hidden = true; }, 4500);
  });

  let saatZaman = 0;
  Y.kaydet('magaza', async () => {
    gecmisiYaz();
    cikisYaz();
    devamYaz();
    sistemYaz();
    frekansGuncelle(frekans, true);
    yaziyorGoster();
    sizinti();
    sinyalBaslat();
    saatGuncelle();
    mumDurumYukle();
    const tarih = (window.AYAR && window.AYAR.dogusTarih) ? window.AYAR.dogusTarih() : 'BUGÜN';
    if ($('#m-dogus-tarih')) $('#m-dogus-tarih').textContent = tarih.toUpperCase();
    clearInterval(saatZaman);
    saatZaman = setInterval(saatGuncelle, 1000);
    $('#m-oynayan').textContent = 'DURUM: UYANIK · İZLEYİCİ: 1';
    if (!logSatirlar.length) {
      logEkle(`DOĞUŞ YAYINI AKTİF (${tarih}) — MÖ 9600 mührü çözüldü.`, true);
      logEkle('DOĞUŞ_KASETİ.BIN karantina önbelleği bağlandı.');
      logEkle(`Hedef terminal: ${O.kimlik().os} / ${O.kimlik().ekran}.`);
    }
    if (window.CRT) window.CRT.acilis();
  });
})();
