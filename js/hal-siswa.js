/* hal-siswa.js — halaman masuk, beranda, jalur level, hasil, pembahasan, riwayat, profil */
var STATUS = {
  lulus: { teks: 'Lulus', pill: 'ok', titik: 'lulus' },
  tersedia: { teks: 'Tersedia', pill: 'info', titik: 'buka' },
  remedial: { teks: 'Remedial terbuka', pill: 'warn', titik: 'warn' },
  menunggu: { teks: 'Perlu remedial', pill: 'warn', titik: 'warn' },
  terkunci: { teks: 'Terkunci', pill: 'kunci', titik: '' }
};
function subtesDari(boot, kode) { return (boot.subtes || []).filter(function (s) { return s.kode === kode; })[0]; }
function labelLevel(l) { return 'Level ' + l + ' · ' + ({ 1: 'Dasar', 2: 'Menengah', 3: 'Lanjut' })[l]; }
function namaPendek(n) { return String(n || '').split(' ')[0]; }

/* ======================= MASUK ======================= */
Router.daftar('masuk', {
  judul: 'Masuk', shell: false,
  render: function (ctx) {
    var peran = HST.masukPeran || 'siswa';
    ctx.el.innerHTML = '<div class="masuk-wrap"><div class="masuk"><div class="gagang"></div><div class="ilus">' + Ilus('buku').replace('class="ilus"', 'width="96" height="72"') + '</div>' +
      '<h1>Latihan UTBK Berjenjang</h1><p class="muted" style="margin-top:4px">Latihan rutin, naik level pelan-pelan.</p>' +
      '<form novalidate><div class="seg tiga" role="tablist"><button type="button" data-peran="siswa">Siswa</button><button type="button" data-peran="ortu">Orang Tua</button><button type="button" data-peran="admin">Admin</button></div>' +
      '<div style="margin-top:18px"><label class="label" for="kode" id="lbl-kode"></label><input class="input" id="kode" autocomplete="username" autocapitalize="characters" spellcheck="false"></div>' +
      '<div id="blok-pin" style="margin-top:14px"><label class="label" for="pin">PIN</label><div class="pin-wrap"><input class="input" id="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" placeholder="Masukkan 6 digit PIN">' +
      '<button type="button" class="ikon-btn" id="lihat-pin" aria-label="Tampilkan PIN">' + ik('mata') + '</button></div></div>' +
      '<p class="pesan-salah" id="salah" role="alert"></p><button class="btn blok" id="tombol-masuk" style="margin-top:12px">Masuk</button></form>' +
      '<div class="kaki" id="kaki"></div></div></div>';
    var el = ctx.el, kode = $('#kode', el), pin = $('#pin', el);
    function atur(p) {
      peran = HST.masukPeran = p;
      $$('[data-peran]', el).forEach(function (b) { b.classList.toggle('on', b.dataset.peran === p); b.setAttribute('aria-selected', b.dataset.peran === p); });
      $('#lbl-kode', el).textContent = p === 'ortu' ? 'Kode Orang Tua' : p === 'admin' ? 'Kode Admin' : 'Kode Siswa';
      kode.placeholder = p === 'ortu' ? 'Contoh: K7MQ2XPA' : p === 'admin' ? 'Contoh: ADM-AB12' : 'Contoh: UTBK-AB12';
      $('#blok-pin', el).hidden = p === 'ortu';
      $('#kaki', el).innerHTML = (p === 'ortu' ? 'Kode Orang Tua (8 karakter) diberikan oleh admin. Orang tua hanya dapat melihat data dan menandai pembahasan.'
        : p === 'admin' ? 'Kode Admin & PIN tampil di Log eksekusi saat setup dijalankan di Apps Script.' : 'Lupa Kode Siswa atau PIN? Hubungi admin atau orang tua.') +
        (MODE_DEMO && window.Demo ? '<div class="demo-hint">Coba demo · Siswa: <b>DEMO-01</b> PIN <b>123456</b> · Orang tua: <b>ORTUDEMO</b> · Admin: <b>ADM-DEMO</b> PIN <b>123456</b></div>' : '');
      $('#salah', el).textContent = ''; kode.classList.remove('salah');
    }
    atur(peran);
    $$('[data-peran]', el).forEach(function (b) { b.onclick = function () { atur(b.dataset.peran); kode.focus(); }; });
    $('#lihat-pin', el).onclick = function () { var t = pin.type === 'password'; pin.type = t ? 'text' : 'password'; this.innerHTML = ik(t ? 'mataTutup' : 'mata'); };
    $('form', el).onsubmit = function (e) {
      e.preventDefault();
      var k = kode.value.trim(), p = pin.value.trim(), btn = $('#tombol-masuk', el), salah = $('#salah', el);
      if (!k) { salah.textContent = $('#lbl-kode', el).textContent + ' wajib diisi.'; kode.classList.add('salah'); kode.focus(); return; }
      if (peran !== 'ortu' && !/^\d{6}$/.test(p)) { salah.textContent = 'PIN terdiri dari 6 angka.'; pin.focus(); return; }
      btn.classList.add('sibuk'); btn.textContent = 'Memeriksa'; salah.textContent = '';
      Sesi.masuk(peran, k, p).then(function () {
        Shell.pasang(); location.hash = '#/' + Router.beranda();
        Toast.tampil('Selamat datang, ' + namaPendek(Sesi.me.nama) + '!', 'ok');
      }, function (er) {
        btn.classList.remove('sibuk'); btn.textContent = 'Masuk';
        salah.textContent = er.message; kode.classList.add('salah');
      });
    };
    ctx.nanti(function () { API.hangatkan('masuk'); });
  }
});

/* ======================= BERANDA SISWA ======================= */
function hariBeruntun(riwayat) {
  var hari = {}; riwayat.forEach(function (h) { hari[String(h.waktu_selesai).slice(0, 10)] = 1; });
  var n = 0, d = new Date();
  var iso = function (x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); };
  if (!hari[iso(d)]) d.setDate(d.getDate() - 1);
  while (hari[iso(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
Router.daftar('beranda', {
  judul: 'Beranda', peran: ['siswa'],
  muat: function () { return [['auth.boot', {}]]; },
  render: function (ctx) {
    return Q('auth.boot').then(function (b) {
      if (ctx.basi()) return;
      var r = b.ringkas, persen = r.total ? Math.round(r.lulus / r.total * 100) : 0, streak = hariBeruntun(b.riwayat);
      var aktif = Ujian.state(), tunda = Antrean.daftar();
      var h = '<div class="tumpuk-l">';
      if (aktif) h += '<a class="kartu klik lanjut-ujian" href="#/ujian">' + ik('jam', 'l') + '<div style="flex:1"><b>Lanjutkan ujian ' + esc(aktif.data.subtes) + ' ' + labelLevel(aktif.data.level) + '</b><p>Sisa waktu ' + durasi(Ujian.sisa(aktif)) + '. Timer tetap berjalan.</p></div>' + ik('kanan') + '</a>';
      if (tunda.length) h += '<div class="kartu" style="background:var(--warn-bg);color:var(--warn)"><div class="baris">' + ik('wifiMati') + '<b style="flex:1">' + tunda.length + ' jawaban menunggu dikirim</b><button class="btn kecil dua" onclick="Antrean.kirim()">Kirim sekarang</button></div><p style="font-size:13px;margin-top:6px">Jawaban tersimpan aman di perangkat dan terkirim otomatis saat internet kembali.</p></div>';
      h += '<section class="kartu petal sapa"><span class="washi">' + ik('kilau', 's') + 'Target UTBK-SNBT</span><div class="baris antara" style="align-items:center;gap:14px"><div>' +
        '<h2>Halo, ' + esc(namaPendek(b.me.nama)) + ' ✨</h2><span class="api">' + ik('api', 's') + (streak ? streak + ' hari latihan beruntun' : 'Mulai latihan hari ini') + '</span>' +
        '<p class="muted" style="font-size:13px;color:#43474F">' + (r.lulus === r.total && r.total ? 'Semua level tuntas. Hebat! Tetap jaga ritme latihan.' : 'Lanjutkan langkahmu hari ini, sedikit demi sedikit pasti tuntas!') + '</p></div>' +
        '<div class="cincin-box">' + Grafik.cincin(persen, { ukuran: 84, tebal: 9 }) + '<small>' + r.lulus + ' dari ' + r.total + ' level lulus</small></div></div></section>';
      ['TPS', 'Literasi'].forEach(function (kel) {
        var list = b.subtes.filter(function (s) { return s.kelompok === kel; });
        if (!list.length) return;
        h += '<section><div class="judul-sek"><h2>' + (kel === 'TPS' ? 'TPS — Tes Potensi Skolastik' : 'Literasi') + '</h2><span>' + list.length + ' subtes</span></div><div class="daftar-subtes">' + list.map(function (s) {
          var lv = b.progres[s.kode] || [], tanda = '';
          if (lv.some(function (l) { return l.status === 'menunggu'; })) tanda = '<span class="pill warn">Perlu remedial</span>';
          else if (lv.some(function (l) { return l.status === 'remedial'; })) tanda = '<span class="pill warn">Remedial terbuka</span>';
          else if (lv.length && lv.every(function (l) { return l.status === 'lulus'; })) tanda = '<span class="pill ok">Tuntas</span>';
          return '<a class="kartu klik subtes-k" href="#/subtes/' + s.kode + '"><div class="tg"><span class="chip ' + s.kode + '">' + s.kode + '</span><h3>' + esc(s.nama) + '</h3>' +
            '<div class="meta"><span>' + s.jumlah_soal + ' soal · ' + menit(s.durasi_menit) + '</span>' + tanda + '</div>' +
            '<div class="titik" aria-label="Status level">' + lv.map(function (l) { return '<i class="' + STATUS[l.status].titik + '" title="' + labelLevel(l.level) + ': ' + STATUS[l.status].teks + '"></i>'; }).join('') + '</div></div>' + ik('kanan') + '</a>';
        }).join('') + '</div></section>';
      });
      ctx.el.innerHTML = h + '</div>';
    });
  }
});

/* ======================= JALUR LEVEL PER SUBTES ======================= */
Router.daftar('subtes', {
  judul: 'Jalur level', peran: ['siswa'], nav: 'beranda',
  muat: function (arg) { return [['auth.boot', {}]]; },
  render: function (ctx) {
    var kode = ctx.arg[0];
    return Q('auth.boot').then(function (b) {
      if (ctx.basi()) return;
      var s = subtesDari(b, kode); if (!s) { location.replace('#/beranda'); return; }
      var lv = b.progres[kode], selesai = lv.filter(function (l) { return l.status === 'lulus'; }).length;
      var riw = b.riwayat.filter(function (h) { return h.subtes === kode; }).slice().reverse();
      var h = '<div class="kepala-hal"><a class="ikon-btn" href="#/beranda" aria-label="Kembali">' + ik('panahKiri') + '</a><div><div class="sub"><span class="chip ' + kode + '">' + kode + '</span>Subtes UTBK-SNBT</div><h1>' + esc(s.nama) + '</h1></div></div>' +
        '<div class="info-pill"><span>' + ik('soal', 's') + s.jumlah_soal + ' soal</span><span>' + ik('clock', 's') + menit(s.durasi_menit) + '</span><span>' + ik('cekBulat', 's') + 'Lulus ≥ ' + b.lulusMin + '%</span></div>' +
        '<div class="grid2"><section><div class="judul-sek"><h2>Jalur Level</h2><span>' + selesai + ' dari 3 level selesai</span></div><div class="jalur">';
      lv.forEach(function (l) {
        var ikon = { lulus: 'cek', tersedia: 'putar', remedial: 'jam', menunggu: 'jam', terkunci: 'gembok' }[l.status];
        h += '<div class="lv ' + l.status + '"><span class="node">' + ik(ikon) + '</span>';
        if (l.status === 'lulus') {
          h += '<div class="baris antara"><small>Level ' + l.level + '</small><span class="pill putih" style="color:var(--ok)">Lulus</span></div><h3>' + l.nama + '</h3><div class="baris" style="font-weight:600">' + ik('medali', 's') + 'Terbaik ' + l.terbaik + '% · ' + l.percobaan + ' percobaan</div>' +
            (l.paket ? '<button class="btn kecil dua" data-mulai="' + l.level + '">' + ik('segar', 's') + 'Latihan lagi (tidak mengubah status)</button>' : '');
        } else if (l.status === 'tersedia') {
          h += '<small>Level ' + l.level + ' • Tersedia</small><h3>' + l.nama + '</h3><p style="opacity:.9">' + s.jumlah_soal + ' soal • ' + menit(s.durasi_menit) + '</p>' +
            (l.siap ? '<button class="btn putih blok" data-mulai="' + l.level + '">' + ik('putar') + 'Mulai Latihan</button>' : '<p style="margin-top:10px;font-size:13px">Bank soal level ini belum diisi admin.</p>');
        } else if (l.status === 'remedial') {
          h += '<small>Level ' + l.level + ' • Remedial terbuka</small><h3>' + l.nama + '</h3><p style="color:#43474F;font-size:14px">Orang tua sudah menandai pembahasan. Remedial memakai paket soal baru dengan tingkat kesulitan setara.</p>' +
            '<button class="btn blok" data-mulai="' + l.level + '">' + ik('putar') + 'Mulai Remedial</button>';
        } else if (l.status === 'menunggu') {
          h += '<small>Level ' + l.level + ' • Perlu remedial</small><h3>' + l.nama + '</h3><p style="color:#43474F;font-size:14px">Skor terakhir ' + l.terakhir.skor + '%. Pelajari pembahasan bersama orang tua. Remedial terbuka setelah orang tua menandai <b>pembahasan selesai</b>.</p>' +
            '<a class="btn dua blok" style="margin-top:12px" href="#/pembahasan/' + l.terakhir.id_hasil + '">' + ik('buku') + 'Lihat Pembahasan</a>';
        } else {
          h += '<div class="baris antara"><small>Level ' + l.level + '</small>' + ik('gembok') + '</div><h3>' + l.nama + '</h3><p style="font-size:14px">Lulus level sebelumnya untuk membuka.</p>';
        }
        h += '</div>';
      });
      h += '</div></section><section><div class="judul-sek"><h2>Riwayat percobaan</h2><span>' + riw.length + ' percobaan</span></div>' +
        (riw.length ? '<div class="tumpuk">' + riw.map(kartuRiwayat).join('') + '</div>' : '<div class="kartu garis kosong">' + Ilus('buku') + '<h3>Belum ada percobaan</h3><p>Mulai Level 1 untuk mencatat skor pertamamu.</p></div>') + '</section></div>';
      ctx.el.innerHTML = h;
      $$('[data-mulai]', ctx.el).forEach(function (btn) { btn.onclick = function () { Ujian.konfirmasiMulai(s, lv[+btn.dataset.mulai - 1], btn); }; });
      // ambil lebih dulu soal level yang bisa dikerjakan → tombol Mulai terasa instan
      ctx.nanti(function () { Data.prefetch(lv.filter(function (l) { return l.status === 'tersedia' || l.status === 'remedial'; }).map(function (l) { return ['soal.ambil', { subtes: kode, level: l.level }]; })); });
    });
  }
});
function kartuRiwayat(h) {
  return '<a class="kartu garis klik riwayat-item" href="#/hasil/' + h.id_hasil + '"><span class="ik ' + (h.jenis === 'remedial' ? 'rem' : '') + '">' + ik('history') + '</span>' +
    '<div class="tg"><b>' + labelLevel(h.level).replace(' · ', ': ') + (h.jenis === 'remedial' ? ' · Remedial' : '') + '</b><span class="muted" style="font-size:13px">' + tgl(h.waktu_selesai, true) + '</span></div>' +
    '<span class="skor num">' + h.skor + '%</span><span class="pill ' + (h.status === 'lulus' ? 'ok' : 'warn') + '">' + (h.status === 'lulus' ? 'Lulus' : 'Belum') + '</span></a>';
}

/* ======================= HASIL ======================= */
Router.daftar('hasil', {
  judul: 'Hasil latihan', peran: ['siswa', 'ortu'], nav: 'beranda',
  muat: function (arg) { return [['hasil.pembahasan', { id_hasil: arg[0] }]]; },
  render: function (ctx) {
    return Q('hasil.pembahasan', { id_hasil: ctx.arg[0] }).then(function (d) {
      if (ctx.basi()) return;
      var h = d.hasil, lulus = h.status === 'lulus', ortu = Sesi.peran() === 'ortu';
      var judul = lulus ? (h.skor >= 90 ? 'Luar Biasa!' : 'Kerja Bagus!') : 'Tetap Semangat!';
      var html = '<div class="kartu hasil-k"><span style="position:absolute;left:22px;top:22px;color:var(--accent)">' + ik('kilau', 'l') + '</span><span style="position:absolute;right:22px;top:30px;color:#AAC7FF">' + ik('kilau', 'l') + '</span>' +
        '<span class="pill info">HASIL LATIHAN • LEVEL ' + h.level + (h.jenis === 'remedial' ? ' • REMEDIAL' : '') + '</span><h1>' + judul + '</h1><p class="muted">' + esc(d.nama) + ' — Paket ' + esc(d.levelNama) + '</p>' +
        '<div style="margin:20px auto 16px;width:190px">' + Grafik.cincin(h.skor, { ukuran: 190, tebal: 18, font: 46, sub: 'SKOR AKHIR', latar: '#F6E4EC' }) + '</div>' +
        (lulus ? '<span class="pill ok" style="font-size:14px;padding:8px 16px">' + ik('cekBulat', 's') + 'LULUS' + (h.level < 3 ? ' — Level ' + (h.level + 1) + ' terbuka!' : ' — Level tertinggi!') + '</span>'
          : '<span class="pill warn" style="font-size:14px;padding:8px 16px;white-space:normal">' + ik('info', 's') + 'BELUM LULUS — perlu ' + 70 + '% untuk lulus</span>') +
        '<div class="angka3"><div class="b"><b class="num">' + h.benar + '</b>Benar</div><div class="s"><b class="num">' + h.salah + '</b>Salah</div><div class="k"><b class="num">' + h.kosong + '</b>Kosong</div></div>' +
        '<p class="muted baris" style="justify-content:center;font-size:14px">' + ik('clock', 's') + 'Waktu terpakai ' + durasi(h.durasi_detik) + ' · ' + tgl(h.waktu_selesai, true) + '</p>';
      if (!lulus && !ortu) html += '<div class="kartu garis" style="text-align:left;margin-top:16px;background:var(--warn-bg);border-color:transparent;color:var(--warn);font-size:14px">' +
        (h.dibahas ? '<b>Pembahasan sudah ditandai orang tua.</b> Remedial dengan paket soal baru sudah terbuka.' : '<b>Langkah berikutnya:</b> pelajari pembahasan bersama orang tua. Remedial (paket soal baru) terbuka setelah orang tua menandai pembahasan selesai.') + '</div>';
      html += '<div class="tumpuk" style="margin-top:18px">';
      if (!ortu && lulus && h.level < 3) html += '<a class="btn blok" href="#/subtes/' + h.subtes + '">Lanjut ke Level ' + (h.level + 1) + ' ' + ik('panahKanan') + '</a>';
      if (!ortu && (!lulus || h.level === 3)) html += '<a class="btn blok" href="#/subtes/' + h.subtes + '">' + ik('target') + 'Ke jalur level ' + esc(h.subtes) + '</a>';
      html += '<a class="btn dua blok" href="#/pembahasan/' + h.id_hasil + '">' + ik('buku') + 'Lihat Pembahasan</a>';
      if (ortu) html += '<a class="btn dua blok" href="#/ortu">' + ik('panahKiri') + 'Kembali ke dashboard</a>';
      ctx.el.innerHTML = html + '</div></div>';
    });
  }
});

/* ======================= PEMBAHASAN (siswa & orang tua) ======================= */
Router.daftar('pembahasan', {
  judul: 'Pembahasan', peran: ['siswa', 'ortu', 'admin'], nav: 'beranda',
  muat: function (arg) { return [['hasil.pembahasan', { id_hasil: arg[0] }]]; },
  render: function (ctx) {
    var id = ctx.arg[0];
    return Q('hasil.pembahasan', { id_hasil: id }).then(function (d) {
      if (ctx.basi()) return;
      var f = (HST.bahas = HST.bahas || {})[id] || 'semua';
      var hit = { semua: d.item.length, salah: 0, ragu: 0, benar: 0 };
      d.item.forEach(function (x) { if (x.hasil === 'benar') hit.benar++; else hit.salah++; if (x.ragu) hit.ragu++; });
      var cocok = function (x) { return f === 'semua' || (f === 'benar' && x.hasil === 'benar') || (f === 'salah' && x.hasil !== 'benar') || (f === 'ragu' && x.ragu); };
      var kembali = Sesi.peran() === 'ortu' ? '#/ortu' : Sesi.peran() === 'admin' ? '#/admin-hasil' : '#/hasil/' + id;
      var h = '<div class="kepala-hal"><a class="ikon-btn" href="' + kembali + '" aria-label="Kembali">' + ik('panahKiri') + '</a><div><div class="sub"><span class="chip ' + d.hasil.subtes + '">' + d.hasil.subtes + '</span>' + labelLevel(d.hasil.level) + (d.hasil.jenis === 'remedial' ? ' · Remedial' : '') + '</div>' +
        '<h1>Pembahasan</h1><p class="muted" style="font-size:13px">Skor ' + d.hasil.skor + '% · ' + tgl(d.hasil.waktu_selesai, true) + '</p></div></div>';
      if (d.catatanOrtu) h += '<div class="kartu petal" style="margin-bottom:14px;font-size:14px">' + ik('hati', 's') + ' <b>Catatan orang tua:</b> ' + esc(d.catatanOrtu) + '</div>';
      h += '<div class="filter-chip" role="tablist">' + [['semua', 'Semua'], ['salah', 'Salah'], ['ragu', 'Ragu-ragu'], ['benar', 'Benar']].map(function (x) {
        return '<button data-f="' + x[0] + '" class="' + (f === x[0] ? 'on' : '') + '">' + x[1] + ' (' + hit[x[0]] + ')</button>'; }).join('') + '</div><div class="tumpuk">';
      var tampil = d.item.filter(cocok);
      if (!tampil.length) h += '<div class="kartu kosong">' + Ilus('pesta') + '<h3>Tidak ada soal di filter ini</h3></div>';
      tampil.forEach(function (x) {
        var st = x.hasil === 'benar' ? '<span class="pill ok">' + ik('cek', 's') + 'Benar</span>' : x.hasil === 'salah' ? '<span class="pill bad">Salah</span>' : '<span class="pill kunci">Kosong</span>';
        h += '<article class="kartu bahas-k"><div class="baris antara wrap"><b style="font-family:var(--f-head);font-size:16px">Soal ' + x.no + '</b><span class="baris">' + (x.ragu ? '<span class="pill warn">' + ik('flag', 's') + 'Ragu</span>' : '') + st + '</span></div>' +
          (x.b > -1 ? '<details class="bacaan-d"><summary>Teks bacaan' + (x.tema ? ' · ' + esc(x.tema) : '') + '</summary><div style="margin-top:8px">' + teksParagraf(d.bacaan[x.b]) + '</div></details>' : (x.tema ? '<span class="chip" style="margin-top:8px;background:var(--lav-bg)">' + esc(x.tema) + '</span>' : '')) +
          '<p class="tanya" style="margin-top:10px;font-size:15px">' + esc(x.q) + '</p>' + (x.img ? '<img src="' + esc(x.img) + '" alt="Gambar soal" style="max-width:100%;border-radius:12px;margin-top:8px">' : '') +
          '<div class="opsi-b">' + x.o.map(function (t, i) {
            var hrf = 'ABCDE'[i], k = hrf === x.kunci ? 'kunci' : (hrf === x.jawab ? 'keliru' : '');
            return '<div class="' + k + '"><span class="hrf">' + hrf + '</span><span style="flex:1">' + esc(t) + '</span>' + (hrf === x.jawab ? '<small>' + (Sesi.peran() === 'siswa' ? 'Jawabanmu' : 'Jawaban siswa') + '</small>' : '') + '</div>';
          }).join('') + '</div><div class="penjelasan"><b>Pembahasan:</b> ' + esc(x.bahas || 'Belum ada pembahasan untuk soal ini.') + '</div></article>';
      });
      ctx.el.innerHTML = h + '</div>';
      $$('[data-f]', ctx.el).forEach(function (b) { b.onclick = function () { HST.bahas[id] = b.dataset.f; Router.segarkanDiam(); }; });
    });
  }
});

/* ======================= RIWAYAT ======================= */
function titikGrafik(list) {
  return list.map(function (h) { return { label: h.subtes + ' ' + h.level, skor: h.skor, jenis: h.jenis, judul: h.subtes + ' ' + labelLevel(h.level) + ' (' + tgl(h.waktu_selesai) + ')' }; });
}
Router.daftar('riwayat', {
  judul: 'Riwayat', peran: ['siswa'],
  muat: function () { return [['auth.boot', {}]]; },
  render: function (ctx) {
    return Q('auth.boot').then(function (b) {
      if (ctx.basi()) return;
      var pilih = HST.riwayat || 'semua';
      var data = b.riwayat.filter(function (h) { return pilih === 'semua' || h.subtes === pilih; });
      var rata = data.length ? Math.round(data.reduce(function (a, h) { return a + h.skor; }, 0) / data.length) : 0;
      var h = '<div class="kepala-hal"><div><h1>Riwayat & Progres</h1><p class="muted" style="font-size:13px">' + b.riwayat.length + ' percobaan tercatat · semua skor disimpan</p></div></div>' +
        '<div class="filter-chip">' + ['semua'].concat(b.subtes.map(function (s) { return s.kode; })).map(function (k) { return '<button data-s="' + k + '" class="' + (pilih === k ? 'on' : '') + '">' + (k === 'semua' ? 'Semua' : k) + '</button>'; }).join('') + '</div>' +
        '<div class="grid2"><section class="kartu"><div class="baris antara wrap"><div><h2 style="font-size:17px">Grafik Perkembangan Skor</h2><p class="muted" style="font-size:13px">' + (pilih === 'semua' ? 'Semua subtes' : esc(subtesDari(b, pilih).nama)) + ' · rata-rata ' + rata + '%</p></div></div>' +
        '<div style="margin-top:10px">' + Grafik.garis(titikGrafik(data.slice(-14))) + '</div></section>' +
        '<section><div class="judul-sek"><h2>Daftar percobaan</h2><span>' + data.length + '</span></div>' +
        (data.length ? '<div class="tumpuk">' + data.slice().reverse().map(function (x) {
          return kartuRiwayat(x).replace('<b>', '<b><span class="chip ' + x.subtes + '" style="margin-right:6px">' + x.subtes + '</span>');
        }).join('') + '</div>' : '<div class="kartu garis kosong">' + Ilus('buku') + '<h3>Belum ada percobaan</h3><p>Hasil latihanmu akan muncul di sini.</p></div>') + '</section></div>';
      ctx.el.innerHTML = h;
      $$('[data-s]', ctx.el).forEach(function (x) { x.onclick = function () { HST.riwayat = x.dataset.s; Router.segarkanDiam(); }; });
    });
  }
});

/* ======================= PROFIL ======================= */
Router.daftar('profil', {
  judul: 'Profil', peran: ['siswa'],
  muat: function () { return [['auth.boot', {}]]; },
  render: function (ctx) {
    return Q('auth.boot').then(function (b) {
      if (ctx.basi()) return;
      var m = b.me, r = b.ringkas;
      var rata = b.riwayat.length ? Math.round(b.riwayat.reduce(function (a, h) { return a + h.skor; }, 0) / b.riwayat.length) : 0;
      ctx.el.innerHTML = '<div class="tumpuk-l" style="max-width:620px;margin:0 auto"><section class="kartu petal sapa" style="text-align:center"><div class="logo-ik" style="width:72px;height:72px;border-radius:50%;margin:0 auto 10px;background:#fff">' + ik('user', 'l') + '</div>' +
        '<h2>' + esc(m.nama) + '</h2><p class="muted">' + esc(m.kelas || '') + ' · Kode ' + esc(m.kode) + '</p></section>' +
        '<div class="angka3" style="margin:0"><div class="k"><b class="num">' + r.lulus + '/' + r.total + '</b>Level lulus</div><div class="k"><b class="num">' + b.riwayat.length + '</b>Percobaan</div><div class="k"><b class="num">' + rata + '%</b>Rata-rata</div></div>' +
        '<div class="kartu tumpuk"><button class="btn dua blok" id="pasang">' + ik('pasang') + 'Pasang aplikasi di layar utama</button>' +
        '<button class="btn dua blok" id="segar">' + ik('segar') + 'Segarkan data</button>' +
        '<button class="btn dua blok" style="color:var(--bad)" onclick="Shell.keluar()">' + ik('keluar') + 'Keluar</button></div>' +
        '<p class="muted" style="text-align:center;font-size:12px">Latihan UTBK Berjenjang · versi ' + VERSI_APP + (API.lastMs ? ' · server ' + API.lastMs + ' ms' : '') + '</p></div>';
      $('#pasang', ctx.el).onclick = function () { Pasang.tawarkan(); };
      $('#segar', ctx.el).onclick = function () { var t = this; t.classList.add('sibuk'); Q('auth.boot', { _fresh: true }, { paksa: true }).then(function (nb) { Data.isi('auth.boot', {}, nb); Sesi.simpanBoot(nb); Toast.tampil('Data sudah terbaru.', 'ok'); Router.segarkanDiam(); }, function (e) { t.classList.remove('sibuk'); Toast.tampil(e.message, 'bad'); }); };
    });
  }
});
