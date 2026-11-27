// Çevre ve donanım istihbaratı: GPS veya özel izin istemez, yalnızca salt-okunur yerel ve ağ bilgisini toplar.
// Toplanan hiçbir bilgi kendi sunucumuza gönderilmez; yalnızca ekrandaki metinlere yedirilir.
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
    kod: null,
    ruzgar: null,
    gece: null,
    gpu: gpuOku(),
    cekirdek: navigator.hardwareConcurrency || null,
    bellek: navigator.deviceMemory || null,
    hz: null,
    pil: null,
    sarj: null,
  };

  // İlk 30 kare üzerinden ekran yenileme hızını tahmin et.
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
          `https://api.open-meteo.com/v1/forecast?latitude=${d.lat}&longitude=${d.lon}&current=temperature_2m,weather_code,wind_speed_10m,is_day`,
          2600
        );
        if (hava && hava.current) {
          d.sicaklik = Math.round(hava.current.temperature_2m);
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
        lat: d.lat, lon: d.lon, sicaklik: d.sicaklik, kod: d.kod, ruzgar: d.ruzgar, gece: d.gece,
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

  function disarisiSoz() {
    const sehir = d.sehir || 'Bölgen';
    if (d.sicaklik === null) {
      return `Yerel düğüm: ${konumKisa()}. Hat açık, gecikme düşük.`;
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
    return `${sehir} şu an ${d.sicaklik}°C. Sokak sessiz. İçerinin ışığı dışarıdan seçiliyor.`;
  }

  baslat();

  return { d, baslat, konumKisa, disarisiSoz };
})();
