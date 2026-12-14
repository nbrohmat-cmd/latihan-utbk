/* hal-admin.js — panel admin di aplikasi: ringkasan, akun (siswa & orang tua), hasil semua siswa, bank soal.
 * Semua aksi diperiksa ulang di server (peran admin). Tulis memakai _sesudah agar daftar terbarui dalam 1 panggilan. */
var SESUDAH_BOOT = [['auth.boot', {}]];

function salinTeks(t) {
  var ok = function () { Toast.tampil('Disalin: ' + t, 'ok', 2000); };
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(ok, function () { prompt('Salin teks ini:', t); });
  var x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select();
  try { document.execCommand('copy'); ok(); } catch (e) { prompt('Salin teks ini:', t); } x.remove();
}
function kartuKode(judul, baris, catatan) {          // baris: [[label, nilai], ...] — tampil sekali setelah akun dibuat / PIN direset
  var m = Modal.buka('<h3>' + esc(judul) + '</h3><p class="muted" style="font-size:13px">' + (catatan || 'Catat sekarang. PIN hanya tampil sekali.') + '</p>' +
    '<div class="tumpuk" style="margin-top:14px">' + baris.map(function (b) {
      return '<div class="kode-box"><div><small>' + esc(b[0]) + '</small><b class="num">' + esc(b[1]) + '</b></div><button class="btn dua kecil" data-salin="' + esc(b[1]) + '">Salin</button></div>';
    }).join('') + '</div><div class="aksi" style="grid-template-columns:1fr"><button class="btn" data-tutup>Sudah saya catat</button></div>', { wajib: true });
  $$('[data-salin]', m).forEach(function (b) { b.onclick = function () { salinTeks(b.dataset.salin); }; });
}
function tulisAdmin(btn, aksi, payload) {
  if (btn) btn.classList.add('sibuk');
  return T(aksi, payload, { sesudah: SESUDAH_BOOT }).then(function (d) { if (btn) btn.classList.remove('sibuk'); Router.segarkanDiam(); return d; },
    function (er) { if (btn) btn.classList.remove('sibuk'); Toast.tampil(er.message, 'bad', 5000); throw er; });
}

/* ---------- form siswa & orang tua ---------- */
function formSiswa(s) {
  s = s || {};
  var m = Modal.buka('<h3>' + (s.id ? 'Ubah data siswa' : 'Tambah siswa') + '</h3>' +
    '<label class="label" for="f-nama" style="margin-top:12px">Nama lengkap</label><input class="input" id="f-nama" maxlength="80" value="' + esc(s.nama || '') + '" placeholder="Contoh: Nadia Putri" autofocus>' +
    '<label class="label" for="f-kelas" style="margin-top:12px">Kelas</label><input class="input" id="f-kelas" maxlength="30" value="' + esc(s.kelas || '') + '" placeholder="Contoh: XII IPA 1">' +
    (s.id ? '' : '<p class="muted" style="font-size:13px;margin-top:10px">Kode Siswa dan PIN dibuat otomatis setelah disimpan.</p>') +
    '<p class="pesan-salah" id="f-salah"></p><div class="aksi"><button class="btn dua" data-tutup>Batal</button><button class="btn" id="f-ok">Simpan</button></div>');
  $('#f-ok', m).onclick = function () {
    var nama = $('#f-nama', m).value.trim(); if (!nama) { $('#f-salah', m).textContent = 'Nama wajib diisi.'; $('#f-nama', m).focus(); return; }
    tulisAdmin(this, 'admin.siswa.simpan', { id: s.id || '', nama: nama, kelas: $('#f-kelas', m).value.trim() }).then(function (d) {
      Modal.tutup();
      if (d.kode) kartuKode('Akun siswa dibuat', [['Nama', d.nama], ['Kode Siswa', d.kode], ['PIN', d.pin]], 'Berikan Kode dan PIN ini kepada siswa. PIN hanya tampil sekali.');
      else Toast.tampil('Data siswa disimpan.', 'ok');
    }, function () { });
  };
}
function formOrtu(b, o) {
  o = o || {};
  var anak = o.anak || [], aktif = b.siswa.filter(function (s) { return s.aktif || anak.indexOf(s.id) > -1; });
  var m = Modal.buka('<h3>' + (o.id ? 'Ubah akun orang tua' : 'Tambah orang tua') + '</h3>' +
    '<label class="label" for="f-nama" style="margin-top:12px">Nama</label><input class="input" id="f-nama" maxlength="80" value="' + esc(o.nama || '') + '" placeholder="Contoh: Ibu Rina" autofocus>' +
    '<p class="label" style="margin-top:12px">Anak yang dipantau</p><div class="pilih-anak-list">' + (aktif.length ? aktif.map(function (s) {
      return '<label class="cek-baris"><input type="checkbox" value="' + esc(s.id) + '"' + (anak.indexOf(s.id) > -1 ? ' checked' : '') + '><span>' + esc(s.nama) + (s.kelas ? ' <small class="muted">· ' + esc(s.kelas) + '</small>' : '') + '</span></label>';
    }).join('') : '<p class="muted" style="font-size:13px">Belum ada siswa. Tambah siswa dulu.</p>') + '</div>' +
    (o.id ? '' : '<p class="muted" style="font-size:13px;margin-top:10px">Kode Orang Tua (8 huruf) dibuat otomatis. Orang tua masuk tanpa PIN.</p>') +
    '<p class="pesan-salah" id="f-salah"></p><div class="aksi"><button class="btn dua" data-tutup>Batal</button><button class="btn" id="f-ok">Simpan</button></div>');
  $('#f-ok', m).onclick = function () {
    var nama = $('#f-nama', m).value.trim(), pilih = $$('.pilih-anak-list input:checked', m).map(function (x) { return x.value; });
    if (!nama) { $('#f-salah', m).textContent = 'Nama wajib diisi.'; return; }
    if (!pilih.length) { $('#f-salah', m).textContent = 'Pilih minimal satu anak.'; return; }
    tulisAdmin(this, 'admin.ortu.simpan', { id: o.id || '', nama: nama, anak: pilih }).then(function (d) {
      Modal.tutup();
      if (d.kode) kartuKode('Akun orang tua dibuat', [['Nama', d.nama], ['Kode Orang Tua', d.kode]], 'Berikan kode ini kepada orang tua. Orang tua masuk cukup dengan kode ini.');
      else Toast.tampil('Akun orang tua disimpan.', 'ok');
    }, function () { });
  };
}
function resetPin(s) {
  Modal.konfirmasi('Reset PIN ' + s.nama + '?', 'PIN lama langsung tidak berlaku. PIN baru tampil sekali setelah ini.', 'Reset PIN').then(function (y) {
    if (!y) return;
    tulisAdmin(null, 'admin.resetPin', { id_siswa: s.id }).then(function (d) { kartuKode('PIN baru untuk ' + d.nama, [['Kode Siswa', d.kode], ['PIN baru', d.pin]]); }, function () { });
  });
}
function ubahAktif(jenis, x) {
  var mati = x.aktif;
  Modal.konfirmasi((mati ? 'Nonaktifkan ' : 'Aktifkan lagi ') + x.nama + '?', mati ? 'Akun ini tidak bisa masuk sampai diaktifkan lagi. Data dan skor tetap tersimpan.' : 'Akun ini bisa masuk lagi dengan kode yang sama.', mati ? 'Nonaktifkan' : 'Aktifkan', { bahaya: mati }).then(function (y) {
    if (y) tulisAdmin(null, 'admin.aktif', { jenis: jenis, id: x.id, aktif: !mati }).then(function () { Toast.tampil(mati ? 'Akun dinonaktifkan.' : 'Akun aktif lagi.', 'ok'); }, function () { });
  });
}
function gantiPinAdmin() {
  var m = Modal.buka('<h3>Ganti PIN admin</h3>' +
    '<label class="label" for="p-lama" style="margin-top:12px">PIN lama</label><input class="input" id="p-lama" type="password" inputmode="numeric" maxlength="6" autofocus>' +
    '<label class="label" for="p-baru" style="margin-top:12px">PIN baru (6 angka)</label><input class="input" id="p-baru" type="password" inputmode="numeric" maxlength="6">' +
    '<p class="pesan-salah" id="p-salah"></p><div class="aksi"><button class="btn dua" data-tutup>Batal</button><button class="btn" id="p-ok">Simpan</button></div>');
  $('#p-ok', m).onclick = function () {
    var lama = $('#p-lama', m).value.trim(), baru = $('#p-baru', m).value.trim(), b = this;
    if (!/^\d{6}$/.test(baru)) { $('#p-salah', m).textContent = 'PIN baru harus 6 angka.'; return; }
    b.classList.add('sibuk');
    T('admin.gantiPin', { lama: lama, baru: baru }).then(function () { Modal.tutup(); Toast.tampil('PIN admin diganti. Pakai PIN baru saat masuk berikutnya.', 'ok', 4500); },
      function (er) { b.classList.remove('sibuk'); $('#p-salah', m).textContent = er.message; });
  };
}
function segarkanSemua(btn) {
  btn.classList.add('sibuk');
  T('admin.segarkan', {}, { sesudah: SESUDAH_BOOT }).then(function () { btn.classList.remove('sibuk'); Toast.tampil('Data dibaca ulang dari Google Sheets.', 'ok'); Router.segarkanDiam(); },
    function (er) { btn.classList.remove('sibuk'); Toast.tampil(er.message, 'bad'); });
}
function bilahLulus(a, b) { var p = b ? Math.round(a / b * 100) : 0; return '<div class="bilah-k" title="' + a + ' dari ' + b + ' level lulus"><i style="width:' + p + '%"></i></div>'; }

/* ---------- RINGKASAN ---------- */
Router.daftar('admin', {
  judul: 'Panel admin', peran: ['admin'],
  muat: function () { return [['auth.boot', {}]]; },
  render: function (ctx) {
    return Q('auth.boot').then(function (b) {
      if (ctx.basi()) return;
      var st = b.statistik, perlu = b.siswa.filter(function (s) { return s.aktif && s.menunggu; });
      var h = '<div class="tumpuk-l"><section class="kartu petal hero-ortu"><div><span class="pill putih" style="color:#792F4B">' + ik('gembok', 's') + 'Panel Admin</span>' +
        '<h1>Halo, ' + esc(namaPendek(b.me.nama)) + '</h1><p>' + st.siswaAktif + ' siswa aktif · ' + st.ortu + ' orang tua · ' + st.percobaan + ' percobaan tercatat</p></div>' +
        '<div class="btns"><button class="btn" id="tb-siswa">' + ik('user') + 'Tambah siswa</button><button class="btn dua" id="tb-ortu">' + ik('hati') + 'Tambah orang tua</button></div></section>' +
        '<div class="angka4"><div class="k"><b class="num">' + st.siswaAktif + '</b>Siswa aktif</div><div class="k"><b class="num">' + st.percobaan + '</b>Percobaan</div>' +
        '<div class="b"><b class="num">' + st.rata + '%</b>Rata-rata skor</div><div class="' + (st.perluDibahas ? 's' : 'k') + '"><b class="num">' + st.perluDibahas + '</b>Menunggu dibahas</div></div>' +
        '<div class="grid2"><section class="kartu"><div class="baris antara" style="margin-bottom:10px"><h2 style="font-size:18px">Perkembangan siswa</h2><a class="btn dua kecil" href="#/akun">Kelola akun</a></div>' +
        (b.siswa.length ? '<div class="tumpuk">' + b.siswa.map(function (s) {
          return '<a class="akun-item klik" href="#/admin-hasil" data-siswa="' + esc(s.id) + '"><span class="logo-ik">' + ik('user') + '</span><div style="flex:1;min-width:0"><div class="baris antara"><b>' + esc(s.nama) + '</b>' +
            (!s.aktif ? '<span class="pill kunci">Nonaktif</span>' : s.menunggu ? '<span class="pill warn">' + s.menunggu + ' menunggu dibahas</span>' : '') + '</div>' +
            '<small class="muted">' + esc(s.kelas || '-') + ' · ' + s.lulus + '/' + s.totalLevel + ' level lulus · rata ' + s.rata + '% · ' + (s.terakhir ? 'terakhir ' + tgl(s.terakhir) : 'belum latihan') + '</small>' + bilahLulus(s.lulus, s.totalLevel) + '</div></a>';
        }).join('') + '</div>' : '<div class="kosong">' + Ilus('buku') + '<h3>Belum ada siswa</h3><p>Tekan Tambah siswa untuk membuat akun pertama.</p></div>') + '</section>' +
        '<div class="tumpuk-l"><section class="kartu"><h2 style="font-size:18px">Perlu perhatian</h2>' + (perlu.length ? '<p class="muted" style="font-size:13px;margin-bottom:10px">Remedial terbuka setelah orang tua menandai pembahasan selesai.</p><div class="tumpuk">' +
          perlu.map(function (s) { return '<div class="baris antara"><span>' + esc(s.nama) + '</span><span class="pill warn">' + s.menunggu + ' level</span></div>'; }).join('') + '</div>'
          : '<p class="muted" style="font-size:14px;margin-top:6px">Tidak ada percobaan yang menunggu dibahas.</p>') + '</section>' +
        '<section class="kartu tumpuk"><h2 style="font-size:18px">Pengaturan</h2><p class="muted" style="font-size:13px">Kode Admin: <b class="num">' + esc(b.me.kode || '-') + '</b></p>' +
        '<button class="btn dua blok" id="pin-admin">' + ik('gembok') + 'Ganti PIN admin</button><button class="btn dua blok" id="segar-admin">' + ik('segar') + 'Segarkan data dari Google Sheets</button>' +
        '<button class="btn dua blok" id="pasang-admin">' + ik('pasang') + 'Pasang aplikasi di layar utama</button>' +
        '<p class="muted" style="font-size:12px;text-align:center">Versi ' + VERSI_APP + (API.lastMs ? ' · server ' + API.lastMs + ' ms' : '') + '</p></section></div></div></div>';
      ctx.el.innerHTML = h;
      $('#tb-siswa', ctx.el).onclick = function () { formSiswa(); };
      $('#tb-ortu', ctx.el).onclick = function () { formOrtu(b); };
      $('#pin-admin', ctx.el).onclick = gantiPinAdmin;
      $('#segar-admin', ctx.el).onclick = function () { segarkanSemua(this); };
      $('#pasang-admin', ctx.el).onclick = function () { Pasang.tawarkan(); };
      $$('[data-siswa]', ctx.el).forEach(function (a) { a.onclick = function () { (HST.ah = HST.ah || {}).siswa = a.dataset.siswa; }; });
      ctx.nanti(function () { Data.prefetch([['admin.hasil', {}], ['admin.bank', {}]]); });
    });
  }
});

/* ---------- AKUN ---------- */
Router.daftar('akun', {
  judul: 'Akun', peran: ['admin'],
  muat: function () { return [['auth.boot', {}]]; },
  render: function (ctx) {
    return Q('auth.boot').then(function (b) {
      if (ctx.basi()) return;
      var tab = HST.akunTab || 'siswa', cari = (HST.akunCari || '').toLowerCase();
      var cocok = function (x) { return !cari || (x.nama + ' ' + (x.kode || '') + ' ' + (x.kelas || '')).toLowerCase().indexOf(cari) > -1; };
      var list = (tab === 'siswa' ? b.siswa : b.ortu).filter(cocok);
      var h = '<div class="baris antara wrap" style="margin-bottom:14px"><div><h1 style="font-size:22px">Kelola akun</h1><p class="muted" style="font-size:13px">' + b.siswa.length + ' siswa · ' + b.ortu.length + ' orang tua</p></div>' +
        '<button class="btn" id="tambah">' + ik('user') + (tab === 'siswa' ? 'Tambah siswa' : 'Tambah orang tua') + '</button></div>' +
        '<div class="filter-chip"><button data-tab="siswa" class="' + (tab === 'siswa' ? 'on' : '') + '">Siswa (' + b.siswa.length + ')</button><button data-tab="ortu" class="' + (tab === 'ortu' ? 'on' : '') + '">Orang Tua (' + b.ortu.length + ')</button></div>' +
        '<input class="input" id="cari" placeholder="Cari nama atau kode" value="' + esc(HST.akunCari || '') + '" style="margin:4px 0 14px">' +
        '<div class="tumpuk">' + (list.length ? list.map(function (x) {
          var meta = tab === 'siswa' ? esc(x.kelas || '-') + ' · ' + x.lulus + '/' + x.totalLevel + ' level lulus' : 'Anak: ' + esc(x.anakNama.join(', ') || '-');
          return '<div class="kartu garis akun-baris' + (x.aktif ? '' : ' mati') + '"><div class="info"><div class="baris wrap" style="gap:8px"><b>' + esc(x.nama) + '</b>' + (x.aktif ? '' : '<span class="pill kunci">Nonaktif</span>') + '</div>' +
            '<small class="muted">' + meta + '</small><div class="baris" style="margin-top:6px;gap:6px"><span class="pill putih num">' + esc(x.kode || 'belum ada kode') + '</span>' + (x.kode ? '<button class="btn dua kecil" data-salin="' + esc(x.kode) + '">Salin kode</button>' : '') + '</div></div>' +
            '<div class="btns"><button class="btn dua kecil" data-ubah="' + esc(x.id) + '">Ubah</button>' + (tab === 'siswa' ? '<button class="btn dua kecil" data-pin="' + esc(x.id) + '">Reset PIN</button>' : '') +
            '<button class="btn dua kecil" data-aktif="' + esc(x.id) + '" style="color:' + (x.aktif ? 'var(--bad)' : 'var(--ok)') + '">' + (x.aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button></div></div>';
        }).join('') : '<div class="kartu kosong">' + Ilus('awan') + '<h3>' + (cari ? 'Tidak ditemukan' : 'Belum ada akun') + '</h3><p>' + (cari ? 'Coba kata kunci lain.' : 'Tekan tombol Tambah di atas.') + '</p></div>') + '</div>';
      ctx.el.innerHTML = h;
      var cariId = function (id) { return (tab === 'siswa' ? b.siswa : b.ortu).filter(function (x) { return x.id === id; })[0]; };
      $('#tambah', ctx.el).onclick = function () { if (tab === 'siswa') formSiswa(); else formOrtu(b); };
      $$('[data-tab]', ctx.el).forEach(function (t) { t.onclick = function () { HST.akunTab = t.dataset.tab; Router.segarkanDiam(); }; });
      var ci = $('#cari', ctx.el); ci.oninput = debounce(function () { HST.akunCari = ci.value; Router.tampilkan({ diam: true }); setTimeout(function () { var c = $('#cari'); if (c) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); } }, 0); }, 250);
      $$('[data-salin]', ctx.el).forEach(function (x) { x.onclick = function () { salinTeks(x.dataset.salin); }; });
      $$('[data-ubah]', ctx.el).forEach(function (x) { x.onclick = function () { var a = cariId(x.dataset.ubah); if (tab === 'siswa') formSiswa(a); else formOrtu(b, a); }; });
      $$('[data-pin]', ctx.el).forEach(function (x) { x.onclick = function () { resetPin(cariId(x.dataset.pin)); }; });
      $$('[data-aktif]', ctx.el).forEach(function (x) { x.onclick = function () { ubahAktif(tab, cariId(x.dataset.aktif)); }; });
    });
  }
});

/* ---------- HASIL SEMUA SISWA ---------- */
Router.daftar('admin-hasil', {
  judul: 'Hasil siswa', peran: ['admin'],
  muat: function () { return [['admin.hasil', {}], ['auth.boot', {}]]; },
  render: function (ctx) {
    return Promise.all([Q('admin.hasil'), Q('auth.boot')]).then(function (r) {
      if (ctx.basi()) return;
      var d = r[0], b = r[1], f = HST.ah = HST.ah || {};
      var data = d.hasil.filter(function (x) { return (!f.siswa || x.id_siswa === f.siswa) && (!f.subtes || x.subtes === f.subtes) && (!f.status || (f.status === 'menunggu' ? x.status !== 'lulus' && !x.dibahas : x.status === f.status)); });
      var rata = data.length ? Math.round(data.reduce(function (s, x) { return s + x.skor; }, 0) / data.length) : 0;
      var lulus = data.filter(function (x) { return x.status === 'lulus'; }).length;
      var opsi = function (nilai, daftar) { return daftar.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(nilai || '') === String(x[0]) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); };
      var h = '<div class="baris antara wrap" style="margin-bottom:14px"><div><h1 style="font-size:22px">Hasil semua siswa</h1><p class="muted" style="font-size:13px">' + d.total + ' percobaan tercatat' + (d.total > d.hasil.length ? ' · menampilkan ' + d.hasil.length + ' terbaru' : '') + '</p></div></div>' +
        '<div class="kartu filter-lap tiga" style="margin-bottom:16px">' +
        '<select class="input" data-f="siswa" aria-label="Siswa">' + opsi(f.siswa, [['', 'Semua Siswa']].concat(b.siswa.map(function (s) { return [s.id, s.nama]; }))) + '</select>' +
        '<select class="input" data-f="subtes" aria-label="Subtes">' + opsi(f.subtes, [['', 'Semua Subtes']].concat(b.subtes.map(function (s) { return [s.kode, s.kode + ' - ' + s.nama]; }))) + '</select>' +
        '<select class="input" data-f="status" aria-label="Status">' + opsi(f.status, [['', 'Semua Status'], ['lulus', 'Lulus'], ['belum', 'Belum lulus'], ['menunggu', 'Menunggu dibahas']]) + '</select></div>' +
        '<div class="angka3" style="margin:0 0 16px"><div class="k"><b class="num">' + data.length + '</b>Percobaan</div><div class="b"><b class="num">' + lulus + '</b>Lulus</div><div class="k"><b class="num">' + rata + '%</b>Rata-rata skor</div></div>' +
        '<section class="kartu"><div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Siswa</th><th>Subtes</th><th>Level</th><th>Jenis</th><th>Skor</th><th>Benar/Total</th><th>Durasi</th><th>Status</th></tr></thead><tbody>' +
        (data.length ? data.slice(0, 300).map(function (x) {
          var total = x.benar + x.salah + x.kosong;
          return '<tr class="klik" data-id="' + esc(x.id_hasil) + '"><td>' + tgl(x.waktu_selesai, true) + '</td><td>' + esc(x.nama) + '</td><td><span class="chip ' + x.subtes + '">' + x.subtes + '</span></td><td>' + ({ 1: 'Dasar', 2: 'Menengah', 3: 'Lanjut' })[x.level] + '</td><td>' + (x.jenis === 'remedial' ? 'Remedial' : 'Utama') + '</td>' +
            '<td class="num" style="font-weight:700;color:' + (x.status === 'lulus' ? 'var(--ok)' : 'var(--bad)') + '">' + x.skor + '%</td><td class="num">' + x.benar + '/' + total + '</td><td class="num">' + durasiPanjang(x.durasi_detik) + '</td>' +
            '<td>' + (x.status === 'lulus' ? '<span class="pill ok">Lulus</span>' : x.dibahas ? '<span class="pill info">Sudah dibahas</span>' : '<span class="pill warn">Menunggu</span>') + '</td></tr>';
        }).join('') : '<tr><td colspan="9" class="kosong">Belum ada percobaan untuk filter ini.</td></tr>') + '</tbody></table></div></section>';
      ctx.el.innerHTML = h;
      $$('[data-f]', ctx.el).forEach(function (x) { x.onchange = function () { HST.ah[x.dataset.f] = x.value; Router.segarkanDiam(); }; });
      $$('tr[data-id]', ctx.el).forEach(function (tr) { tr.onclick = function () { location.hash = '#/pembahasan/' + tr.dataset.id; }; });
      ctx.nanti(function () { Data.prefetch(data.slice(0, 3).map(function (x) { return ['hasil.pembahasan', { id_hasil: x.id_hasil }]; })); });
    });
  }
});

/* ---------- BANK SOAL ---------- */
Router.daftar('bank', {
  judul: 'Bank soal', peran: ['admin'],
  muat: function () { return [['admin.bank', {}]]; },
  render: function (ctx) {
    return Q('admin.bank').then(function (d) {
      if (ctx.basi()) return;
      var sehat = d.total > 0 && !d.masalah && !d.perlu;
      var h = '<div class="baris antara wrap" style="margin-bottom:14px"><div><h1 style="font-size:22px">Bank soal</h1><p class="muted" style="font-size:13px">Isi sheet BankSoal di Google Sheets</p></div>' +
        '<button class="btn dua" id="segar-bank">' + ik('segar') + 'Segarkan data</button></div>' +
        '<div class="angka3" style="margin:0 0 16px"><div class="k"><b class="num">' + d.total + '</b>Total soal</div><div class="' + (d.masalah ? 's' : 'b') + '"><b class="num">' + d.masalah + '</b>Masalah data</div><div class="' + (d.perlu ? 's' : 'b') + '"><b class="num">' + d.perlu + '</b>Paket perlu dicek</div></div>' +
        (sehat ? '<div class="kartu garis baris" style="margin-bottom:16px;color:var(--ok)">' + ik('cekBulat') + '<span>Semua paket lengkap dan siap dipakai.</span></div>' : '') +
        '<section class="kartu" style="margin-bottom:16px"><div class="tabel-wrap"><table class="tabel ringkas"><thead><tr><th>Subtes</th><th>Dasar</th><th>Menengah</th><th>Lanjut</th></tr></thead><tbody>' +
        d.subtes.map(function (s) {
          return '<tr><td><span class="chip ' + s.kode + '">' + s.kode + '</span> <small class="muted">' + s.jumlah_soal + ' soal/paket</small></td>' + s.level.map(function (l) {
            if (!l.paket.length) return '<td><span class="pill bad">Kosong</span></td>';
            return '<td>' + l.paket.map(function (p) { return '<span class="pill ' + (p.ok ? 'ok' : 'warn') + '" style="margin:2px" title="' + esc(p.paket) + '">' + (p.paket === 'utama' ? 'U' : p.paket.replace('remedial-', 'R')) + ' ' + p.jumlah + '</span>'; }).join('') + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div><p class="muted" style="font-size:12px;margin-top:10px">U = paket utama, R1/R2 = paket remedial. Angka = jumlah soal aktif.</p></section>' +
        (d.contohMasalah.length ? '<section class="kartu" style="margin-bottom:16px"><h2 style="font-size:17px">Masalah data</h2><ul class="daftar-masalah">' + d.contohMasalah.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
          (d.masalah > d.contohMasalah.length ? '<p class="muted" style="font-size:12px">… dan ' + (d.masalah - d.contohMasalah.length) + ' lainnya.</p>' : '') + '</section>' : '') +
        '<section class="kartu"><h2 style="font-size:17px">Cara menambah atau mengganti soal</h2><ol class="langkah-ol"><li>Buka spreadsheet database di Google Sheets, tab <b>BankSoal</b>.</li>' +
        '<li>Ketik/ubah soal langsung, atau <b>File → Impor</b> berkas xlsx (kolom sama dengan sheet BankSoal).</li><li>Kembali ke sini dan tekan <b>Segarkan data</b> agar aplikasi memakai soal terbaru.</li></ol></section>';
      ctx.el.innerHTML = h;
      $('#segar-bank', ctx.el).onclick = function () { segarkanSemua(this); };
    });
  }
});
