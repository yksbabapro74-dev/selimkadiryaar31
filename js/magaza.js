// Düğüm 31 Giriş Terminali: karanlık CRT gözlem arayüzü, canlı osiloskop ve çevre telemetrisi.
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

  function saatGuncelle() {
    const el = $('#m-saat-ust');
    if (!el || $('#magaza').hidden) return;
    const d = new Date(), iki = (n) => String(n).padStart(2, '0');
    el.textContent = `${iki(d.getHours())}:${iki(d.getMinutes())}:${iki(d.getSeconds())}`;
  }

  // Geri gelen, kaydın güncellendiğini görür.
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
      $('#m-surum-no').textContent = 'derleme #31';
      $('#m-surum-yazi').textContent = `${ad || 'yerel_oturum'} eklendi.`;
      $('#m-takipci').textContent = '1 bağlı';
      const li = document.createElement('li');
      const ust = document.createElement('p');
      ust.className = 'm-yorum-ust';
      ust.textContent = `${ad || 'yerel_oturum'} · oturum süresi: ${Math.max(1, Math.round(r.sure / 60000))} dk`;
      const yaz = document.createElement('p');
      yaz.textContent = r.kipirdadi ? 'çıkış menüsü yok.' : 'çıkış menüsü yok. kıpırdamadım. yine de yok.';
      li.append(ust, yaz);
      $('#m-yorum-liste').appendChild(li);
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
    if ($('#m-os')) $('#m-os').textContent = k.os;
    if (V && V.d) {
      if ($('#m-konum')) $('#m-konum').textContent = V.konumKisa();
      if ($('#m-hava')) {
        $('#m-hava').textContent = V.d.sicaklik !== null && V.d.sicaklik !== undefined
          ? `${V.d.sicaklik}°C · rüzgar ${V.d.ruzgar || 0} km/s`
          : 'sensör yanıtı bekleniyor';
      }
      if ($('#m-gpu') && V.d.gpu) $('#m-gpu').textContent = V.d.gpu;
      if ($('#m-hz') && V.d.hz) $('#m-hz').textContent = `${V.d.hz} Hz`;
    }
  }

  // Canlı VHS sinyal monitörü + subliminal figür parlaması.
  function sinyalBaslat() {
    const t = $('#m-sinyal');
    if (!t) return;
    const c = t.getContext('2d');
    const W = t.width, H = t.height;
    let fareHiz = 0, sonFare = null, subliminal = 0, sonrakiSub = performance.now() + 9000 + Math.random() * 5000, son = 0;

    addEventListener('pointermove', (e) => {
      if ($('#magaza').hidden) return;
      if (sonFare) fareHiz = Math.min(1.8, fareHiz + Math.hypot(e.clientX - sonFare[0], e.clientY - sonFare[1]) * 0.015);
      sonFare = [e.clientX, e.clientY];
    }, { passive: true });

    (function kare(z) {
      if ($('#magaza').hidden) return;
      requestAnimationFrame(kare);
      const n = performance.now();
      if (z - son < (azalt ? 400 : 66)) return;
      son = z;
      fareHiz *= 0.85;
      c.fillStyle = '#030504';
      c.fillRect(0, 0, W, H);

      // Arka plan manyetik kumlanma
      if (!azalt) {
        for (let i = 0; i < 240; i++) {
          const g = 18 + Math.floor(Math.random() * 44);
          c.fillStyle = `rgb(${g},${g + 4},${g})`;
          c.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1);
        }
      }

      // Yatay iz çizgisi / osiloskop
      c.strokeStyle = fareHiz > 0.45 ? '#e0241a' : '#8da393';
      c.lineWidth = 1.2;
      c.beginPath();
      const genlik = 8 + fareHiz * 24;
      for (let x = 0; x < W; x += 3) {
        const y = H * 0.5 + Math.sin(x * 0.05 + z * 0.008) * genlik * 0.5 + (Math.random() - 0.5) * genlik;
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Subliminal figür ve iki nokta göz (90 ms)
      if (!azalt && n >= sonrakiSub) {
        subliminal = n + 95;
        sonrakiSub = n + 9000 + Math.random() * 5000;
      }
      if (!azalt && n < subliminal) {
        c.fillStyle = 'rgba(0,0,0,0.88)';
        c.beginPath();
        c.ellipse(W * 0.5, H * 0.42, 24, 34, 0, 0, Math.PI * 2);
        c.fill();
        c.fillRect(W * 0.5 - 38, H * 0.56, 76, H * 0.44);
        c.fillStyle = '#e0241a';
        c.fillRect(Math.round(W * 0.5 - 9), Math.round(H * 0.39), 3, 2);
        c.fillRect(Math.round(W * 0.5 + 6), Math.round(H * 0.39), 3, 2);
        O.vhsCiz(c, W, H, 1.4);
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

  // Devam edene doğru düğmeler.
  function devamYaz() {
    const adim = depo.al('perde');
    const r = raporOku();
    const kutu = $('#m-devam');
    if (!r && (!adim || adim === 'magaza')) return;
    const kapiDugme = (yazi, f) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'm-oyna m-ikincil';
      b.textContent = yazi;
      b.addEventListener('click', f);
      kutu.appendChild(b);
    };
    $('#m-oyna').textContent = r ? '[KAYDI BAŞTAN AL]' : '[KALDIĞIN YERDEN DEVAM ET]';
    if (r) kapiDugme('[SONUNA DÖN]', () => anahtarla(() => gecis('final')));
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

  // Sayfanın rengi gider.
  async function gecis(ad) {
    Ses.uyan();
    Ses.can(87.31, 12, 0.5);
    Ses.derinlik(0.06);
    const m = $('#magaza');
    m.classList.add('sonuyor');
    O.depo.yaz('gelis', String((kayit.gelis = kayit.gelis + 1)));
    await Y.gec(ad, 3100, 900);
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
      $('#m-anahtar-cevap').textContent = 'Bunu sana kim verdi?';
      g.blur();
      setTimeout(() => { if (bekleyen) bekleyen(); }, azalt ? 200 : 1300);
    } else {
      $('#m-anahtar-cevap').textContent = S.yanlisSoz(m);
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

  if ($('#m-ara-form')) {
    $('#m-ara-form').addEventListener('submit', (e) => {
      e.preventDefault();
    });
  }
  if ($('#m-giris')) {
    $('#m-giris').addEventListener('click', (e) => {
      e.currentTarget.textContent = 'oturum açık';
      e.currentTarget.disabled = true;
    });
  }
  $('#kaydi-sil').addEventListener('click', () => {
    O.unut();
    try { sessionStorage.clear(); } catch (e) { /* gizli sekme */ }
    window.Davet.unut();
    location.href = './';
  });

  // Parolasız gelen burada kilitli kutu görür. Görsel parolayla açılır, açılınca kutu kendini onarır.
  document.querySelectorAll('#magaza img[data-resim]').forEach((im) => {
    im.addEventListener('load', () => {
      im.hidden = false;
      const li = im.closest('li.m-kirik');
      if (!li) return;
      li.classList.remove('m-kirik');
      li.querySelector('span').textContent = li.dataset.yazi;
    }, { once: true });
  });

  // Sayfa bakmadığında değişir.
  function sizinti() {
    const kapak = $('#m-kapak-resim'), yazi = $('#m-kapak-yazi');
    const kapakDegis = () => {
      if ($('#magaza').hidden || kapak.dataset.degisti) return;
      kapak.dataset.degisti = '1';
      if (!S.anahtar()) {
        if (yazi) yazi.textContent = 'SİNYAL ALGILANDI — ANAHTAR BEKLENİYOR';
        return;
      }
      const yol = 'kamera/c10_uzak.jpg';
      kapak.dataset.resim = yol;
      S.resim(yol).then((u) => {
        kapak.src = u;
        kapak.hidden = false;
        kapak.alt = 'Gece, gözetleme kamerası görüntüsü. Apartman koridorunun dibinde biri duruyor.';
        if (yazi) yazi.textContent = 'KASET #031 // ÖNİZLEME ÇÖZÜLDÜ';
      }).catch(() => {});
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) kapakDegis();
    });
    setTimeout(kapakDegis, 62000);
    setTimeout(() => {
      if (!$('#magaza').hidden) $('#m-oynayan').textContent = 'AKTİF İZLEYİCİ: 2 (aynı düğüm)';
    }, 28000);
    setTimeout(() => {
      if (!$('#magaza').hidden) sistemYaz();
    }, 2500);

    let indi = false, aciklamaDegisti = false;
    addEventListener('scroll', () => {
      if ($('#magaza').hidden || aciklamaDegisti) return;
      if (scrollY > 300) indi = true;
      if (indi && scrollY < 80) {
        aciklamaDegisti = true;
        $('#m-aciklama').textContent = 'Bu kayıt şu an bu sekmeyi ve bağlı kamerayı okuyor.';
      }
    }, { passive: true });
  }

  O.dinle('donanim', () => { if (!$('#magaza').hidden) sistemYaz(); });
  O.dinle('cevre', () => { if (!$('#magaza').hidden) sistemYaz(); });
  O.dinle('ikinci-sekme', () => {
    if ($('#magaza').hidden) return;
    const el = $('#m-yaziyor');
    el.textContent = 'İkinci sekmeyi kapat.';
    el.hidden = false;
  });
  O.dinle('sarj', () => {
    if ($('#magaza').hidden) return;
    const el = $('#m-yaziyor');
    el.textContent = 'Güç kaynağı değişti. Kayıt kesilmez.';
    el.hidden = false;
    setTimeout(() => { el.hidden = true; }, 4500);
  });

  Y.kaydet('magaza', async () => {
    gecmisiYaz();
    cikisYaz();
    devamYaz();
    sistemYaz();
    yaziyorGoster();
    sizinti();
    sinyalBaslat();
    saatGuncelle();
    setInterval(saatGuncelle, 1000);
    $('#m-oynayan').textContent = 'AKTİF İZLEYİCİ: 1';
  });
})();
