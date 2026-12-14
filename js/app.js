/* app.js — titik mulai aplikasi */
(function mulai() {
  Sesi.muat();
  Shell.pasang();
  if (Sesi.ada()) {
    var b = Sesi.bootTersimpan();
    if (b) { Data.isi('auth.boot', {}, b); Data.c[Data.kunci('auth.boot', {})].basi = true; Sesi.boot = b; }   // tampil instan, segarkan di latar
    Data.pulihkanSesi();
    setTimeout(function () { Antrean.kirim(); }, 1500);
  } else API.hangatkan('masuk');
  Router.tampilkan();
  document.addEventListener('visibilitychange', function () {               // kembali ke tab setelah lama: segarkan diam-diam
    if (document.visibilityState === 'visible' && Sesi.ada() && Router.kini && Router.kini.id !== 'ujian') {
      var e = Data.c[Data.kunci('auth.boot', {})]; if (e && Date.now() - e.t > Data.SEGAR) Q('auth.boot');
    }
  });
})();
