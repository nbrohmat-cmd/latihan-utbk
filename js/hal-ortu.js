/* hal-ortu.js — dashboard orang tua & laporan (unduh PDF lewat cetak browser) */
function anakAktif(b) {
  var a = b.anak || []; if (!a.length) return null;
  var id = HST.anak || LS.get('utbk_anak_' + Sesi.uid, '');
  return a.filter(function (x) { return x.id === id; })[0] || a[0];
}
function pasangPilihAnak(b) {
  var slot = $('#slot-anak'); if (!slot) return;
  var a = b.anak || [], kini = anakAktif(b);
  if (a.length < 2) { slot.innerHTML = kini ? '<span class="pill putih" style="padding:8px 12px">' + ik('user', 's') + esc(kini.nama) + (kini.kelas ? ' · ' + esc(kini.kelas) : '') + '</span>' : ''; return; }
  slot.innerHTML = '<select class="pilih-anak" aria-label="Pilih anak">' + a.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === kini.id ? ' selected' : '') + '>' + esc(x.nama) + (x.kelas ? ' · ' + esc(x.kelas) : '') + '</option>'; }).join('') + '</select>';
  slot.firstChild.onchange = function () { HST.anak = this.value; LS.set('utbk_anak_' + Sesi.uid, this.value); Router.segarkanDiam(); };
}
function pilihAnakMobile(b) {
  var a = b.anak || [], kini = anakAktif(b);
  if (a.length < 2) return '';
  return '<div class="filter-chip no-print" style="margin-bottom:12px">' + a.map(function (x) { return '<button data-anak="' + esc(x.id) + '" class="' + (x.id === kini.id ? 'on' : '') + '">' + esc(x.nama) + '</button>'; }).join('') + '</div>';
}
function ikatPilihAnak(el) { $$('[data-anak]', el).forEach(function (b) { b.onclick = function () { HST.anak = b.dataset.anak; LS.set('utbk_anak_' + Sesi.uid, b.dataset.anak); Router.segarkanDiam(); }; }); }
var tanpaAnak = '<div class="kartu kosong">' + Ilus('awan') + '<h3>Belum ada anak yang terhubung</h3><p>Minta admin mengisi kolom id_siswa pada akun orang tua di Google Sheets.</p></div>';

Router.daftar('ortu', {
  judul: 'Dashboard orang tua', peran: ['ortu'],
  muat: function () { return [['auth.boot', {}]]; },
  render: function (ctx) {
    return Q('auth.boot').then(function (b) {
      if (ctx.basi()) return;
      pasangPilihAnak(b);
      var a = anakAktif(b); if (!a) { ctx.el.innerHTML = tanpaAnak; return; }
      var rata = a.riwayat.length ? Math.round(a.riwayat.reduce(function (s, h) { return s + h.skor; }, 0) / a.riwayat.length) : 0;
      var h = pilihAnakMobile(b) + '<div class="tumpuk-l"><section class="kartu petal hero-ortu"><div><span class="pill putih" style="color:#792F4B">' + ik('hati', 's') + 'Mode Pemantauan Orang Tua</span>' +
        '<h1>Pantau Belajar ' + esc(namaPendek(a.nama)) + '</h1><p><span class="nilai">' + a.ringkas.lulus + ' dari ' + a.ringkas.total + ' level lulus</span> · Rata-rata skor <span class="nilai">' + rata + '%</span> · ' + a.riwayat.length + ' percobaan</p></div>' +
        '<div class="catatan-kunci">' + ik('gembok') + '<span>Orang tua hanya dapat melihat data dan menandai pembahasan, tidak dapat mengubah soal atau skor.</span></div></section>' +
        '<div class="grid2"><div class="tumpuk-l"><section class="kartu"><div class="baris antara" style="align-items:flex-start;margin-bottom:12px"><div class="baris" style="align-items:flex-start"><span class="logo-ik" style="background:var(--warn-bg);color:var(--warn)">' + ik('obrolan') + '</span>' +
        '<div><h2 style="font-size:18px">Perlu dibahas bersama</h2><p class="muted" style="font-size:13px">Percobaan yang belum mencapai batas lulus 70%</p></div></div><span class="pill warn">' + a.perluDibahas.length + ' sesi</span></div>';
      if (!a.perluDibahas.length) h += '<div class="kosong">' + Ilus('pesta') + '<h3>Tidak ada yang perlu dibahas</h3><p>Semua percobaan sudah lulus atau sudah ditandai. Terima kasih sudah mendampingi!</p></div>';
      else h += '<div class="tumpuk">' + a.perluDibahas.map(function (x) {
        return '<div class="bahas-item"><div><span class="chip ' + x.subtes + '">' + x.subtes + '</span><p style="font-weight:700;margin-top:6px">' + x.subtes + ' · ' + labelLevel(x.level).replace(' · ', ' (') + ')' + (x.jenis === 'remedial' ? ' · Remedial' : '') +
          ' · <span style="color:var(--bad)">' + x.skor + '%</span></p><p class="muted baris" style="font-size:13px">' + ik('kalender', 's') + tgl(x.waktu_selesai, true) + '</p></div>' +
          '<div class="btns"><a class="btn dua kecil" href="#/pembahasan/' + x.id_hasil + '">Lihat Pembahasan</a><button class="btn kecil" data-tandai="' + x.id_hasil + '">Tandai Pembahasan Selesai</button></div></div>';
      }).join('') + '</div>';
      h += '</section><section class="kartu"><h2 style="font-size:18px">Grafik Perkembangan Skor</h2><p class="muted" style="font-size:13px">Semua percobaan berurutan waktu, termasuk remedial</p><div style="margin-top:10px">' + Grafik.garis(titikGrafik(a.riwayat.slice(-12))) + '</div></section></div>' +
        '<section class="kartu"><h2 style="font-size:18px">Peta Level Anak</h2><p class="muted" style="font-size:13px">7 subtes × 3 level</p><table class="peta" style="margin-top:10px"><thead><tr><th>Subtes</th><th>Dasar</th><th>Menengah</th><th>Lanjut</th></tr></thead><tbody>' +
        b.subtes.map(function (s) { return '<tr><td>' + s.kode + '</td>' + (a.progres[s.kode] || []).map(function (l) {
          var t = { lulus: 'Lulus', tersedia: 'Tersedia', remedial: 'Remedial', menunggu: 'Perlu bahas', terkunci: 'Terkunci' }[l.status];
          return '<td class="' + l.status + '" title="' + esc(s.nama) + ' ' + labelLevel(l.level) + (l.terbaik ? ' · terbaik ' + l.terbaik + '%' : '') + '">' + t + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table><div class="legenda" style="margin-top:12px;border-top:1px solid var(--mist);padding-top:12px"><span><i style="background:var(--ok-bg)"></i>Lulus</span><span><i style="background:var(--warn-bg)"></i>Perlu remedial</span><span><i style="background:var(--primary-soft)"></i>Tersedia</span><span><i style="background:#EFE0E7"></i>Terkunci</span></div></section></div></div>';
      ctx.el.innerHTML = h;
      ikatPilihAnak(ctx.el);
      $$('[data-tandai]', ctx.el).forEach(function (btn) { btn.onclick = function () { tandai(btn.dataset.tandai, a); }; });
      ctx.nanti(function () { Data.prefetch(a.perluDibahas.map(function (x) { return ['hasil.pembahasan', { id_hasil: x.id_hasil }]; })); });
    });
  }
});
function tandai(id, anak) {
  var m = Modal.buka('<h3>Tandai pembahasan selesai</h3><p class="muted" style="font-size:14px">Setelah ditandai, remedial dengan <b>paket soal baru</b> terbuka untuk ' + esc(namaPendek(anak.nama)) + '.</p>' +
    '<label class="label" for="catatan" style="margin-top:14px">Catatan untuk anak (opsional)</label><textarea class="input" id="catatan" maxlength="500" placeholder="Contoh: Sudah dibahas sifat pangkat, ulangi soal 5 dan 7."></textarea>' +
    '<div class="aksi"><button class="btn dua" data-tutup>Batal</button><button class="btn" id="ok-tandai">Tandai selesai</button></div>');
  $('#ok-tandai', m).onclick = function () {
    var b = this; b.classList.add('sibuk');
    T('ortu.tandai', { id_hasil: id, catatan: $('#catatan', m).value }, { sesudah: [['auth.boot', {}]] }).then(function () {
      Modal.tutup(); Toast.tampil('Pembahasan ditandai selesai. Remedial terbuka untuk ' + namaPendek(anak.nama) + '.', 'ok', 4500); Router.segarkanDiam();
    }, function (er) { b.classList.remove('sibuk'); Toast.tampil(er.message, 'bad', 5000); });
  };
}

Router.daftar('laporan', {
  judul: 'Laporan', peran: ['ortu'],
  muat: function () { return [['auth.boot', {}]]; },
  render: function (ctx) {
    return Q('auth.boot').then(function (b) {
      if (ctx.basi()) return;
      pasangPilihAnak(b);
      var a = anakAktif(b); if (!a) { ctx.el.innerHTML = tanpaAnak; return; }
      var f = HST.lap = HST.lap || { subtes: '', level: '', status: '', dari: '', sampai: '' };
      var data = a.riwayat.filter(function (h) {
        var t = String(h.waktu_selesai).slice(0, 10);
        return (!f.subtes || h.subtes === f.subtes) && (!f.level || String(h.level) === f.level) && (!f.status || h.status === f.status) && (!f.dari || t >= f.dari) && (!f.sampai || t <= f.sampai);
      });
      var rata = data.length ? Math.round(data.reduce(function (s, h) { return s + h.skor; }, 0) / data.length) : 0;
      var lulus = data.filter(function (h) { return h.status === 'lulus'; }).length;
      var opsi = function (nilai, daftar) { return daftar.map(function (x) { return '<option value="' + x[0] + '"' + (String(nilai) === String(x[0]) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); };
      var ketFilter = [f.subtes ? 'Subtes ' + f.subtes : 'Semua subtes', f.level ? 'Level ' + f.level : 'semua level', f.status ? (f.status === 'lulus' ? 'lulus' : 'belum lulus') : 'semua status', (f.dari || f.sampai) ? (f.dari ? tgl(f.dari) : '…') + ' – ' + (f.sampai ? tgl(f.sampai) : '…') : 'semua tanggal'].join(', ');
      var h = pilihAnakMobile(b) + '<div class="cetak-kepala"><h2>Laporan Latihan UTBK Berjenjang</h2><p>' + esc(a.nama) + (a.kelas ? ' · ' + esc(a.kelas) : '') + ' · Dicetak ' + tgl(new Date().toISOString().slice(0, 10)) + ' · Filter: ' + esc(ketFilter) + '</p></div>' +
        '<div class="baris antara wrap no-print" style="margin-bottom:14px"><div><h1 style="font-size:22px">Laporan & Riwayat Belajar</h1><p class="muted" style="font-size:13px">' + esc(a.nama) + (a.kelas ? ' · ' + esc(a.kelas) : '') + '</p></div>' +
        '<button class="btn" id="pdf">' + ik('unduh') + 'Unduh PDF</button></div>' +
        '<div class="kartu filter-lap" style="margin-bottom:16px">' +
        '<select class="input" data-f="subtes" aria-label="Subtes">' + opsi(f.subtes, [['', 'Semua Subtes']].concat(b.subtes.map(function (s) { return [s.kode, s.kode + ' - ' + s.nama]; }))) + '</select>' +
        '<select class="input" data-f="level" aria-label="Level">' + opsi(f.level, [['', 'Semua Level'], ['1', 'Dasar'], ['2', 'Menengah'], ['3', 'Lanjut']]) + '</select>' +
        '<select class="input" data-f="status" aria-label="Status">' + opsi(f.status, [['', 'Semua Status'], ['lulus', 'Lulus'], ['belum', 'Perlu Remedial']]) + '</select>' +
        '<input class="input" type="date" data-f="dari" value="' + esc(f.dari) + '" aria-label="Dari tanggal"><input class="input" type="date" data-f="sampai" value="' + esc(f.sampai) + '" aria-label="Sampai tanggal"></div>' +
        '<div class="angka3" style="margin:0 0 16px"><div class="k"><b class="num">' + data.length + '</b>Percobaan</div><div class="b"><b class="num">' + lulus + '</b>Lulus</div><div class="k"><b class="num">' + rata + '%</b>Rata-rata skor</div></div>' +
        '<section class="kartu" style="margin-bottom:16px"><h2 style="font-size:17px">Grafik perkembangan</h2>' + Grafik.garis(titikGrafik(data.slice(-16))) + '</section>' +
        '<section class="kartu"><div class="tabel-wrap"><table class="tabel"><thead><tr><th>Tanggal</th><th>Subtes</th><th>Level</th><th>Jenis</th><th>Skor</th><th>Benar/Total</th><th>Durasi</th><th>Status</th><th>Pembahasan</th></tr></thead><tbody>' +
        (data.length ? data.slice().reverse().map(function (x) {
          var total = x.benar + x.salah + x.kosong;
          return '<tr class="klik" data-id="' + x.id_hasil + '"><td>' + tgl(x.waktu_selesai, true) + '</td><td><span class="chip ' + x.subtes + '">' + x.subtes + '</span></td><td>' + ({ 1: 'Dasar', 2: 'Menengah', 3: 'Lanjut' })[x.level] + '</td><td>' + (x.jenis === 'remedial' ? 'Remedial' : 'Utama') + '</td>' +
            '<td class="num" style="font-weight:700;color:' + (x.status === 'lulus' ? 'var(--ok)' : 'var(--bad)') + '">' + x.skor + '%</td><td class="num">' + x.benar + '/' + total + '</td><td class="num">' + durasiPanjang(x.durasi_detik) + '</td>' +
            '<td><span class="pill ' + (x.status === 'lulus' ? 'ok' : 'warn') + '">' + (x.status === 'lulus' ? 'Lulus' : 'Belum') + '</span></td><td>' + (x.status === 'lulus' ? '—' : x.dibahas ? '<span style="color:var(--ok)">✓ Sudah</span>' : '<span style="color:var(--warn)">Belum</span>') + '</td></tr>';
        }).join('') : '<tr><td colspan="9" class="kosong">Tidak ada percobaan untuk filter ini.</td></tr>') + '</tbody></table></div></section>';
      ctx.el.innerHTML = h;
      ikatPilihAnak(ctx.el);
      $$('[data-f]', ctx.el).forEach(function (x) { x.onchange = function () { HST.lap[x.dataset.f] = x.value; Router.segarkanDiam(); }; });
      $$('tr[data-id]', ctx.el).forEach(function (tr) { tr.onclick = function () { location.hash = '#/pembahasan/' + tr.dataset.id; }; });
      $('#pdf', ctx.el).onclick = function () { Toast.tampil('Pilih "Simpan sebagai PDF" di jendela cetak.', 'info'); setTimeout(function () { window.print(); }, 300); };
    });
  }
});
