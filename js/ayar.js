// Sitenin el ile değişen ayarları.
window.AYAR = {
  // Çıkış tarihi: 'YYYY-AA-GG'. Verilirse giriş sayacı o güne sayar.
  cikis: null,
  // Kadim varlığın doğuş günü özel yayını aktif.
  dogus: true,
  // Selim'in kendi ses kaydı. Dosya varsa son kapıda çalar, yoksa yazıyla biter.
  ses: 'assets/ses/son.mp3',
  dogusTarih() {
    try {
      return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' }).format(new Date());
    } catch (e) {
      return 'BUGÜN';
    }
  },
};
