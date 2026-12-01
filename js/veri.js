// Çevre, astronomi ve donanım istihbaratı: GPS veya özel izin istemez, yalnızca salt-okunur yerel ve ağ bilgisini toplar.
// Toplanan hiçbir bilgi kendi sunucumuza gönderilmez; yalnızca bu sekmedeki kayıt ve sahnelere yedirilir.
window.Veri = (function () {
  'use strict';
  const O = window.Ortak;
  const { yay } = O;

  const TZ_SEHIR = {
    'Europe/Istanbul': 'İstanbul',
    'Asia/Istanbul': 'İstanbul',
    'Europe/Ankara': 'Ankara',
    'Europe/Berlin': 'Berlin',
    'Europe/London': 'Londra',
    'Europe/Amsterdam': 'Amsterdam',
    'America/New_York': 'New York',
  };

  function tzTahmin() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (TZ_SEHIR[tz]) return TZ_SEHIR[tz];
      const parca = tz.split('/');
      return parca.length > 1 ? parca[parca.length - 1].replace(/_/g, ' ') : '';
    } catch (e) {
      return '';
    }
  }

  function gpuOku() {
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (!e) return '';
      return String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL))
        .replace(/^ANGLE \(([^,]+,\s*)?|\)$/g, '')
        .replace(/\s*Direct3D.*|\s*OpenGL.*|\s*\(0x[0-9a-f]+\)/gi, '')
        .trim()
        .slice(0, 48);
    } catch (e) {
      return '';
    }
  }

  // Gerçek sinodik ay döngüsünden anlık ay evresi (yerel hesap, ağ gerekmez).
  function ayEvresi() {
    const SYN = 29.53058867;
    const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
    const gun = ((Date.now() - ref) / 86400000) % SYN;
    const yas = gun < 0 ? gun + SYN : gun;
    const oran = yas / SYN;
    const aydinlik = Math.round(((1 - Math.cos(oran * Math.PI * 2)) / 2) * 100);
    const ad = oran < 0.06 || oran >= 0.94 ? 'Yeni Ay'
      : oran < 0.22 ? 'Hilal'
        : oran < 0.28 ? 'İlk Dördün'
          : oran < 0.44 ? 'Şişkin Ay'
            : oran < 0.56 ? 'Dolunay'
              : oran < 0.72 ? 'Küçülen Ay'
                : oran < 0.78 ? 'Son Dördün'
                  : 'Eski Hilal';
    return { ad, aydinlik };
  }

  // Bir sonraki 04:12'ye kalan gerçek süre.
  function kalan0412() {
    const simdi = new Date();
    const hedef = new Date(simdi);
    hedef.setHours(4, 12, 0, 0);
    if (hedef <= simdi) hedef.setDate(hedef.getDate() + 1);
    const sn = Math.max(0, Math.floor((hedef - simdi) / 1000));
    const sa = String(Math.floor(sn / 3600)).padStart(2, '0');
    const dk = String(Math.floor((sn % 3600) / 60)).padStart(2, '0');
    const s = String(sn % 60).padStart(2, '0');
    return `${sa}:${dk}:${s}`;
  }

  function havaMetni(kod) {
    if (kod === null || kod === undefined) return '';
    if (kod === 0) return 'açık';
    if (kod <= 3) return 'bulutlu';
    if (kod === 45 || kod === 48) return 'sisli';
    if ((kod >= 51 && kod <= 67) || (kod >= 80 && kod <= 82)) return 'yağışlı';
    if (kod >= 71 && kod <= 86) return 'karlı';
    if (kod >= 95) return 'fırtınalı';
    return 'kapalı';
  }

  const ay = ayEvresi();
  const bag = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;

  const d = {
    hazir: false,
    sehir: tzTahmin(),
    bolge: '',
    ulke: '',
    hat: '',
    ipMaske: '',
    lat: null,
    lon: null,
    sicaklik: null,
    hissedilen: null,
    nem: null,
    bulut: null,
    kod: null,
    ruzgar: null,
    gece: null,
    ayAd: ay.ad,
    ayYuzde: ay.aydinlik,
    gpu: gpuOku(),
    cekirdek: navigator.hardwareConcurrency || null,
    bellek: navigator.deviceMemory || null,
    baglanti: bag && bag.effectiveType ? String(bag.effectiveType).toUpperCase() : '',
    hz: null,
    pil: null,
    sarj: null,
  };

  // İlk 28 kare üzerinden ekran yenileme hızını tahmin et.
  (function hzOlc() {
    if (O.azalt || !window.requestAnimationFrame) return;
    const ornek = [];
    let son = 0;
    function adim(z) {
      if (son) {
        const dt = z - son;
        if (dt > 2 && dt < 40) ornek.push(1000 / dt);
      }
      son = z;
      if (ornek.length < 28) {
        requestAnimationFrame(adim);
        return;
      }
      ornek.sort((a, b) => a - b);
      const ort = ornek[Math.floor(ornek.length * 0.5)];
      const STANDART = [60, 75, 90, 120, 144, 165, 240];
      d.hz = STANDART.reduce((en, s) => (Math.abs(s - ort) < Math.abs(en - ort) ? s : en), 60);
      yay('donanim', d);
    }
    requestAnimationFrame(adim);
  })();

  // Pil durumu ve fiş takma/çıkarma dinleyicisi.
  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      d.pil = Math.round(b.level * 100);
      d.sarj = !!b.charging;
      yay('donanim', d);
      b.addEventListener('chargingchange', () => {
        d.pil = Math.round(b.level * 100);
        d.sarj = !!b.charging;
        yay('sarj', { takili: d.sarj, yuzde: d.pil });
      });
    }).catch(() => {});
  }

  async function jsonAl(url, ms) {
    const k = window.AbortController ? new AbortController() : null;
    const z = k ? setTimeout(() => k.abort(), ms || 2600) : 0;
    try {
      const r = await fetch(url, { signal: k ? k.signal : undefined, cache: 'no-store' });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) {
      return null;
    } finally {
      if (z) clearTimeout(z);
    }
  }

  function ipMaskele(ip) {
    if (!ip) return '';
    const p = String(ip).split('.');
    if (p.length === 4) return `${p[0]}.${p[1]}.***.***`;
    return String(ip).slice(0, 9) + '***';
  }

  let basladi = false;
  async function baslat() {
    if (basladi) return d;
    basladi = true;
    try {
      const onbel = JSON.parse(sessionStorage.getItem('kadim.cevre') || 'null');
      if (onbel && onbel.sehir) {
        Object.assign(d, onbel, { gpu: d.gpu || onbel.gpu, hz: d.hz || onbel.hz });
        d.hazir = true;
        yay('cevre', d);
        return d;
      }
    } catch (e) { /* gizli sekme */ }

    if (location.protocol !== 'file:' && navigator.onLine !== false) {
      let ag = await jsonAl('https://ipwho.is/?lang=tr', 2600);
      if (ag && ag.success !== false && ag.city) {
        d.sehir = ag.city || d.sehir;
        d.bolge = ag.region || '';
        d.ulke = ag.country || '';
        d.hat = (ag.connection && (ag.connection.isp || ag.connection.org)) || '';
        d.ipMaske = ipMaskele(ag.ip);
        d.lat = typeof ag.latitude === 'number' ? ag.latitude : null;
        d.lon = typeof ag.longitude === 'number' ? ag.longitude : null;
      } else {
        ag = await jsonAl('https://ipapi.co/json/', 2600);
        if (ag && ag.city) {
          d.sehir = ag.city || d.sehir;
          d.bolge = ag.region || '';
          d.ulke = ag.country_name || '';
          d.hat = ag.org || '';
          d.ipMaske = ipMaskele(ag.ip);
          d.lat = typeof ag.latitude === 'number' ? ag.latitude : null;
          d.lon = typeof ag.longitude === 'number' ? ag.longitude : null;
        }
      }

      if (d.lat !== null && d.lon !== null) {
        const hava = await jsonAl(
          `https://api.open-meteo.com/v1/forecast?latitude=${d.lat}&longitude=${d.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,cloud_cover,weather_code,wind_speed_10m,is_day`,
          2600
        );
        if (hava && hava.current) {
          d.sicaklik = Math.round(hava.current.temperature_2m);
          d.hissedilen = typeof hava.current.apparent_temperature === 'number' ? Math.round(hava.current.apparent_temperature) : null;
          d.nem = typeof hava.current.relative_humidity_2m === 'number' ? Math.round(hava.current.relative_humidity_2m) : null;
          d.bulut = typeof hava.current.cloud_cover === 'number' ? Math.round(hava.current.cloud_cover) : null;
          d.kod = hava.current.weather_code;
          d.ruzgar = Math.round(hava.current.wind_speed_10m);
          d.gece = hava.current.is_day === 0;
        }
      }
    }

    d.hazir = true;
    try {
      sessionStorage.setItem('kadim.cevre', JSON.stringify({
        sehir: d.sehir, bolge: d.bolge, ulke: d.ulke, hat: d.hat, ipMaske: d.ipMaske,
        lat: d.lat, lon: d.lon, sicaklik: d.sicaklik, hissedilen: d.hissedilen,
        nem: d.nem, bulut: d.bulut, kod: d.kod, ruzgar: d.ruzgar, gece: d.gece,
      }));
    } catch (e) { /* gizli sekme */ }
    yay('cevre', d);
    return d;
  }

  function konumKisa() {
    const parca = [];
    if (d.sehir) parca.push(d.sehir);
    if (d.hat) parca.push(d.hat.replace(/,?\s*(A\.?S\.?|Ltd\.?|Inc\.?|Corp\.?)/gi, '').trim().slice(0, 26));
    else if (d.ipMaske) parca.push(d.ipMaske);
    return parca.join(' · ') || 'Yerel düğüm';
  }

  function havaOzet() {
    if (d.sicaklik === null || d.sicaklik === undefined) return `${d.ayAd} (%${d.ayYuzde})`;
    const durum = havaMetni(d.kod);
    const ek = [];
    ek.push(`${d.sicaklik}°C`);
    if (durum) ek.push(durum);
    if (d.ruzgar !== null) ek.push(`${d.ruzgar} km/s`);
    if (d.nem !== null) ek.push(`nem %${d.nem}`);
    return ek.join(' · ');
  }

  function disarisiSoz() {
    const sehir = d.sehir || 'Bölgen';
    if (d.sicaklik === null) {
      return `Yerel düğüm: ${konumKisa()}. ${d.ayAd} (%${d.ayYuzde}). Hat açık, gecikme düşük.`;
    }
    const k = d.kod;
    if ((k >= 51 && k <= 82) || (k >= 61 && k <= 67)) {
      return `${sehir}'da dışarısı ${d.sicaklik}°C, yağış var. Camdaki tıkırtıyı yağmur sanıyorsun.`;
    }
    if (k >= 85 || k >= 95) {
      return `${sehir} ${d.sicaklik}°C. Dışarıdaki uğultu yüzünden içerideki sesi duymadın.`;
    }
    if (d.ruzgar !== null && d.ruzgar >= 18) {
      return `${sehir} ${d.sicaklik}°C, rüzgar ${d.ruzgar} km/s. Perde rüzgardan kıpırdamadı.`;
    }
    if (d.bulut !== null && d.bulut >= 75) {
      return `${sehir} şu an ${d.sicaklik}°C, bulut örtüsü %${d.bulut}. Sokak karanlık. Ekranın ışığı camdan seçiliyor.`;
    }
    return `${sehir} şu an ${d.sicaklik}°C (${d.ayAd}). Sokak sessiz. İçerinin ışığı dışarıdan seçiliyor.`;
  }

  function tehditSatiri() {
    const parca = [];
    if (d.sehir) parca.push(`KONUM: ${d.sehir.toUpperCase()}`);
    if (d.sicaklik !== null) parca.push(`DIŞ: ${d.sicaklik}°C`);
    if (d.hz) parca.push(`TARAMA: ${d.hz}Hz`);
    if (d.pil !== null) parca.push(`PİL: %${d.pil}${d.sarj ? ' (AC)' : ''}`);
    parca.push(`04:12'YE: ${kalan0412()}`);
    return parca.join(' // ');
  }

  baslat();

  return { d, baslat, konumKisa, havaOzet, disarisiSoz, tehditSatiri, kalan0412, ayEvresi };
})();
