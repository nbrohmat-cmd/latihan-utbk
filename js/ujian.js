/* ujian.js — layar ujian: timer, navigasi bebas, ragu-ragu, simpan otomatis di perangkat, kumpul + antrean offline */
var Ujian = {
  k: function () { return 'utbk_ujian_' + Sesi.uid; },
  state: function () { return Sesi.uid ? LS.get(this.k(), null) : null; },
  simpan: function (st) { LS.set(this.k(), st); },
  hapus: function () { LS.del(this.k()); },
  sisa: function (st) { return Math.max(0, Math.round((st.mulai + st.data.durasi_detik * 1000 - Date.now()) / 1000)); },

  konfirmasiMulai: function (s, lv, btn) {
    var lama = this.state();
    if (lama) { Toast.tampil('Selesaikan dulu ujian ' + lama.data.subtes + ' yang sedang berjalan.', 'warn'); location.hash = '#/ujian'; return; }
    var rem = lv.status === 'remedial';
    Modal.konfirmasi((rem ? 'Mulai remedial ' : 'Mulai latihan ') + s.kode + ' Level ' + lv.level + '?',
      '<p>' + s.jumlah_soal + ' soal · ' + menit(s.durasi_menit) + '. Timer langsung berjalan dan jawaban terkumpul otomatis saat waktu habis.</p>' +
      (lv.status === 'lulus' ? '<p style="margin-top:8px">Level ini sudah lulus. Latihan ulang tetap dicatat, tetapi tidak mengubah status lulus.</p>' : '') +
      '<p style="margin-top:8px">Jawaban tersimpan di perangkat setiap kali kamu memilih, jadi aman bila sinyal putus.</p>', 'Mulai sekarang').then(function (ya) {
      if (!ya) return;
      btn.classList.add('sibuk');
      Q('soal.ambil', { subtes: s.kode, level: lv.level }).then(function (d) {
        Ujian.mulai(d);
      }, function (er) { btn.classList.remove('sibuk'); Toast.tampil(er.message, 'bad', 5000); if (er.code === 'TERKUNCI') Router.segarkanDiam(); });
    });
  },
  mulai: function (d) {
    var st = { data: d, mulai: Date.now(), tiket: '', id_hasil: '', jawab: {}, ragu: {}, idx: 0 };
    this.simpan(st);
    location.hash = '#/ujian';
    this.ambilTiket();
  },
  ambilTiket: function (coba) {
    var st = this.state(); if (!st || st.tiket) return Promise.resolve(st && st.tiket);
    if (this._tiketJalan) return this._tiketJalan;                       // cegah permintaan tiket ganda
    var d = st.data;
    var jalan = this._tiketJalan = T('ujian.mulai', { subtes: d.subtes, level: d.level, paket: d.paket }, { diam: true, bolehUlang: true }).then(function (t) {
      var s2 = Ujian.state(); if (!s2) return;
      s2.tiket = t.tiket; s2.id_hasil = t.id_hasil; Ujian.simpan(s2); return t.tiket;
    }, function (er) {
      if (er.code === 'JARINGAN' || er.code === 'SERVER_BUSY') { if ((coba || 0) < 20) setTimeout(function () { Ujian.ambilTiket((coba || 0) + 1); }, 4000); return ''; }
      Ujian.hapus(); Modal.buka('<h3>Ujian tidak bisa dimulai</h3><p class="muted">' + esc(er.message) + '</p><div class="aksi" style="grid-template-columns:1fr"><a class="btn" href="#/beranda" data-tutup>Kembali ke beranda</a></div>', { wajib: true });
      Data.setelahTulis(); return '';
    });
    jalan.then(function () { Ujian._tiketJalan = null; }, function () { Ujian._tiketJalan = null; });
    return jalan;
  },

  kumpul: function (otomatis) {
    var st = this.state(); if (!st || this._kirim) return;
    this._kirim = true;
    clearInterval(this._t);
    var d = st.data, jawaban = {}, ragu = [];
    d.soal.forEach(function (q, i) { if (st.jawab[q.id]) jawaban[q.id] = st.jawab[q.id]; if (st.ragu[q.id]) ragu.push(i + 1); });
    var lamaKerja = Math.min(d.durasi_detik, Math.round((Date.now() - st.mulai) / 1000));
    var nama = d.subtes + ' Level ' + d.level;
    var tampilMenyimpan = function (pesan) {
      var el = $('#uj-root'); if (el) el.innerHTML = '<div class="masuk-wrap"><div class="masuk">' + Ilus('buku').replace('class="ilus"', 'width="110" height="82"') + '<h1 style="font-size:22px;margin-top:10px">' + pesan + '</h1><p class="muted" style="margin-top:6px">Mohon tunggu sebentar…</p></div></div>';
    };
    tampilMenyimpan(otomatis ? 'Waktu habis, jawaban dikumpulkan' : 'Mengumpulkan jawaban');
    var item = { kunci: st.id_hasil || ('tmp' + Date.now()), nama: nama, payload: { jawaban: jawaban, ragu: ragu, durasi_klien: lamaKerja },
      butuhTiket: st.tiket ? null : { subtes: d.subtes, level: d.level, paket: d.paket } };
    if (st.tiket) item.payload.tiket = st.tiket;
    Ujian.kirimItem(item, false).then(function (res) {
      Ujian.hapus(); Ujian._kirim = false;
      location.replace('#/hasil/' + res.hasil.id_hasil);
    }, function (er) {
      Ujian.hapus(); Ujian._kirim = false;
      if (er.code === 'JARINGAN' || er.code === 'SERVER_BUSY') {             // simpan ke antrean, kirim otomatis saat online
        Antrean.tambah(item);
        Modal.buka('<h3>Jawaban tersimpan di perangkat</h3><p class="muted">Internet sedang terputus. Jawaban ' + esc(nama) + ' akan dikirim otomatis begitu koneksi kembali. Jangan hapus data browser dulu, ya.</p><div class="aksi" style="grid-template-columns:1fr"><a class="btn" href="#/beranda" data-tutup>Ke beranda</a></div>', { wajib: true });
        return;
      }
      Modal.buka('<h3>Jawaban tidak diterima</h3><p class="muted">' + esc(er.message) + '</p><div class="aksi" style="grid-template-columns:1fr"><a class="btn" href="#/beranda" data-tutup>Kembali ke beranda</a></div>', { wajib: true });
    });
  },
  /* kirim satu paket jawaban; bila tiket belum ada (offline sejak awal), ambil tiket dulu */
  kirimItem: function (item, tertunda) {
    var siap = item.butuhTiket ? T('ujian.mulai', item.butuhTiket, { diam: true }).then(function (t) { item.payload.tiket = t.tiket; item.butuhTiket = null; }) : Promise.resolve();
    return siap.then(function () {
      return T('ujian.kumpul', Object.assign({}, item.payload, tertunda ? { tertunda: true } : {}), { sesudah: [['auth.boot', {}]], bolehUlang: true, diam: !!tertunda });
    }).then(function (res) { Data.isi('hasil.pembahasan', { id_hasil: res.hasil.id_hasil }, res); return res; });
  }
};

Router.daftar('ujian', {
  judul: 'Ujian', peran: ['siswa'], shell: false, kerangka: 'ujian',
  render: function (ctx) {
    var st = Ujian.state();
    if (!st) { location.replace('#/beranda'); return; }
    var d = st.data, el = ctx.el;
    var duaKolom = d.bacaan.length > 0;
    el.id = 'uj-root';
    el.innerHTML = '<header class="uj-top"><div class="in"><span class="chip ' + d.subtes + '">' + d.subtes + '</span><b>' + labelLevel(d.level) + (d.jenis === 'remedial' ? ' · Remedial' : '') + '</b>' +
      '<span class="timer" id="timer" role="timer" aria-live="off">' + ik('clock', 's') + '<span id="sisa">' + durasi(Ujian.sisa(st)) + '</span></span></div><div class="uj-prog"><i id="prog"></i></div></header>' +
      '<main class="uj-badan"><div class="uj-kolom ' + (duaKolom ? 'dua' : '') + '" id="uj-kolom"></div></main>' +
      '<nav class="uj-bawah"><div class="in"><button class="btn dua" id="sebelum">' + ik('kiri') + '<span>Sebelumnya</span></button>' +
      '<button class="btn dua" id="grid-btn" aria-label="Daftar nomor soal" style="padding:10px 14px">' + ik('grid') + '</button>' +
      '<button class="btn" id="berikut"><span>Berikutnya</span>' + ik('kanan') + '</button></div></nav>';
    var kolom = $('#uj-kolom', el);
    function gambar() {
      st = Ujian.state(); if (!st) return;
      var i = st.idx, q = d.soal[i], pilih = st.jawab[q.id], ragu = !!st.ragu[q.id];
      var h = '';
      if (q.b > -1) {
        var lipat = window.innerWidth < 900 && HST.lipatBacaan !== false;
        h += '<section class="bacaan ' + (lipat ? 'lipat' : '') + '">' + (q.tema ? '<div class="tema"><span class="chip ' + d.subtes + '">' + esc(q.tema) + '</span></div>' : '') +
          '<div class="isi-b">' + teksParagraf(d.bacaan[q.b]) + '</div>' + (window.innerWidth < 900 ? '<button class="lipat-btn" id="lipat">' + (lipat ? 'Baca teks lengkap' : 'Ringkas teks') + '</button>' : '') + '</section>';
      } else if (duaKolom) h += '<section></section>';
      h += '<section><div class="soal-kepala"><h2>Soal ' + (i + 1) + ' dari ' + d.soal.length + '</h2><button class="ragu-btn ' + (ragu ? 'on' : '') + '" id="ragu" aria-pressed="' + ragu + '">' + ik('flag', 's') + 'Ragu-ragu</button></div>' +
        (q.b === -1 && q.tema ? '<span class="chip" style="background:var(--lav-bg);margin-bottom:10px">' + esc(q.tema) + '</span>' : '') +
        '<div class="tanya">' + esc(q.q) + (q.img ? '<img src="' + esc(q.img) + '" alt="Gambar soal">' : '') + '</div>' +
        '<div class="opsi" role="radiogroup" aria-label="Pilihan jawaban">' + q.o.map(function (t, j) {
          var hrf = 'ABCDE'[j];
          return '<button role="radio" aria-checked="' + (pilih === hrf) + '" data-opsi="' + hrf + '" class="' + (pilih === hrf ? 'on' : '') + '"><span class="hrf">' + hrf + '</span><span>' + esc(t) + '</span></button>';
        }).join('') + '</div></section>';
      kolom.innerHTML = h;
      var terjawab = Object.keys(st.jawab).length;
      $('#prog', el).style.width = (terjawab / d.soal.length * 100) + '%';
      $('#sebelum', el).disabled = i === 0;
      var akhir = i === d.soal.length - 1, b = $('#berikut', el);
      b.innerHTML = akhir ? ik('cekBulat') + '<span>Kumpulkan</span>' : '<span>Berikutnya</span>' + ik('kanan');
      $$('[data-opsi]', kolom).forEach(function (o) {
        o.onclick = function () {
          var s = Ujian.state(); if (!s) return;
          if (s.jawab[q.id] === o.dataset.opsi) delete s.jawab[q.id]; else s.jawab[q.id] = o.dataset.opsi;   // ketuk lagi = batal pilih
          Ujian.simpan(s); gambar();
        };
      });
      $('#ragu', kolom).onclick = function () { var s = Ujian.state(); if (s.ragu[q.id]) delete s.ragu[q.id]; else s.ragu[q.id] = 1; Ujian.simpan(s); gambar(); };
      var lp = $('#lipat', kolom); if (lp) lp.onclick = function () { HST.lipatBacaan = !(HST.lipatBacaan !== false); gambar(); };
    }
    function ke(i) { var s = Ujian.state(); if (!s) return; s.idx = Math.max(0, Math.min(d.soal.length - 1, i)); Ujian.simpan(s); gambar(); window.scrollTo(0, 0); }
    function grid() {
      var s = Ujian.state(), terjawab = 0, ragu = 0;
      var h = d.soal.map(function (q, i) {
        var isi = !!s.jawab[q.id], rg = !!s.ragu[q.id]; if (isi) terjawab++; if (rg) ragu++;
        return '<button data-no="' + i + '" class="' + (isi ? 'isi ' : '') + (rg ? 'ragu ' : '') + (i === s.idx ? 'kini' : '') + '">' + (i + 1) + '</button>';
      }).join('');
      var m = Modal.buka('<div class="baris antara"><h3>Nomor soal</h3><button class="ikon-btn" data-tutup aria-label="Tutup">' + ik('silang') + '</button></div>' +
        '<div class="legenda"><span><i style="background:var(--primary)"></i>Terjawab ' + terjawab + '</span><span><i style="background:var(--warn-bg)"></i>Ragu ' + ragu + '</span><span><i></i>Kosong ' + (d.soal.length - terjawab) + '</span></div>' +
        '<div class="grid-no">' + h + '</div><button class="btn blok" id="kumpul-grid">' + ik('cekBulat') + 'Kumpulkan jawaban</button>');
      $$('[data-no]', m).forEach(function (b) { b.onclick = function () { Modal.tutup(); ke(+b.dataset.no); }; });
      $('#kumpul-grid', m).onclick = function () { Modal.tutup(); konfirmasi(); };
    }
    function konfirmasi() {
      var s = Ujian.state(), terjawab = 0, ragu = 0;
      d.soal.forEach(function (q) { if (s.jawab[q.id]) terjawab++; if (s.ragu[q.id]) ragu++; });
      var kosong = d.soal.length - terjawab;
      Modal.konfirmasi('Kumpulkan jawaban?', '<div class="angka3" style="margin:12px 0"><div class="b"><b class="num">' + terjawab + '</b>Terjawab</div><div class="k" style="background:var(--warn-bg);color:var(--warn)"><b class="num">' + ragu + '</b>Ragu-ragu</div><div class="s"><b class="num">' + kosong + '</b>Kosong</div></div>' +
        (kosong ? '<p>Soal kosong dihitung salah (tanpa nilai minus).</p>' : '<p>Semua soal sudah terjawab. Mantap!</p>') + '<p>Sisa waktu ' + durasi(Ujian.sisa(s)) + '.</p>', 'Kumpulkan', { batal: 'Periksa lagi' }).then(function (ya) { if (ya) Ujian.kumpul(false); });
    }
    $('#sebelum', el).onclick = function () { ke(Ujian.state().idx - 1); };
    $('#berikut', el).onclick = function () { var s = Ujian.state(); if (s.idx === d.soal.length - 1) konfirmasi(); else ke(s.idx + 1); };
    $('#grid-btn', el).onclick = grid;
    gambar();
    // timer: dihitung dari waktu mulai yang tersimpan → tetap benar walau halaman dimuat ulang
    clearInterval(Ujian._t);
    function tik() {
      var s = Ujian.state(); if (!s || !document.body.contains(el)) { clearInterval(Ujian._t); return; }
      var sisa = Ujian.sisa(s), t = $('#timer', el);
      $('#sisa', el).textContent = durasi(sisa);
      t.className = 'timer' + (sisa < 60 ? ' bad' : sisa < 300 ? ' warn' : '');
      if (sisa === 299 || sisa === 59) Toast.tampil(sisa === 299 ? 'Sisa waktu 5 menit.' : 'Sisa waktu 1 menit!', 'warn');
      if (sisa <= 0) { clearInterval(Ujian._t); Modal.tutup(); Ujian.kumpul(true); }
    }
    Ujian._t = setInterval(tik, 1000);
    ctx.nanti(function () { tik(); if (!st.tiket) Ujian.ambilTiket(); });
  }
});
// cegah tertutup tanpa sengaja saat ujian berjalan
window.addEventListener('beforeunload', function (e) { if (location.hash.indexOf('#/ujian') === 0 && Ujian.state()) { e.preventDefault(); e.returnValue = ''; } });
