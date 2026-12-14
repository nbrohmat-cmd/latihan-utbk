/* demo.js — MODE DEMO: menjalankan logika server (logika.js = Logika.gs) langsung di browser.
 * Hanya dimuat bila GAS_API_URL belum diisi DAN berkas demo-data.js ada. Data tersimpan di localStorage perangkat ini.
 * JANGAN unggah demo-data.js ke GitHub Pages produksi (berisi kunci jawaban). */
var Demo = !window.DEMO_BANK ? undefined : (function () {
  var KEY = 'utbk_demo_db_v1', PK = { Admin: 'id_admin', Siswa: 'id_siswa', OrangTua: 'id_ortu', Hasil: 'id_hasil', Pembahasan: 'id' };
  var bank = {}, idx = {}, rate = {}, db;
  (window.DEMO_BANK ? window.DEMO_BANK.rows : []).forEach(function (r) {
    var o = {}; window.DEMO_BANK.head.forEach(function (h, i) { o[h] = r[i]; });
    var k = o.subtes + '|' + o.level + '|' + o.paket; (bank[k] = bank[k] || []).push(o);
    (idx[o.subtes + '|' + o.level] = idx[o.subtes + '|' + o.level] || {})[o.paket] = 1;
  });
  function h53(s, seed) { var a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
  function waktu(d) { var x = new Date((d || new Date()).getTime() + 7 * 3600e3), p = function (n) { return ('0' + n).slice(-2); };
    return x.getUTCFullYear() + '-' + p(x.getUTCMonth() + 1) + '-' + p(x.getUTCDate()) + ' ' + p(x.getUTCHours()) + ':' + p(x.getUTCMinutes()) + ':' + p(x.getUTCSeconds()); }
  function simpan() { LS.set(KEY, { Admin: db.Admin, Siswa: db.Siswa, OrangTua: db.OrangTua, Hasil: db.Hasil, Pembahasan: db.Pembahasan }); }
  var env = {
    db: {
      all: function (t) { return t === 'Subtes' ? CC.SUBTES_AWAL : (db[t] || []); },
      get: function (t, id) { return (db[t] || []).filter(function (r) { return String(r[PK[t]]) === String(id); })[0] || null; },
      insert: function (t, rows) { db[t] = (db[t] || []).concat(rows); simpan(); },
      update: function (t, id, patch) { var r = env.db.get(t, id); if (r) Object.assign(r, patch); simpan(); },
      append: function () { }
    },
    now: function () { return new Date(); },
    uuid: function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(16) + Math.random().toString(16).slice(2); },
    hmac: function (s) { return h53(s, 7) + h53(s, 1301) + h53('demo' + s, 99); },
    b64: function (s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    unb64: function (s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); },
    lock: function (fn) { return fn(); },
    waktu: waktu,
    paket: function (s, l, p) { return bank[s + '|' + l + '|' + p] || []; },
    daftarPaket: function (s, l) { return Object.keys(idx[s + '|' + l] || {}).sort(CC.urutPaket); },
    rate: { get: function (k) { return rate[k]; }, put: function (k, v) { rate[k] = v; } },
    segarkan: function () { }
  };
  CC.env = env;
  db = LS.get(KEY, null);
  if (!db) {
    db = { Siswa: [{ id_siswa: 'S0001', nama: 'Nadia Putri', kelas: 'XII IPA 1', kode_siswa: 'DEMO-01', pin_hash: CC.hashPin('S0001', '123456'), aktif: 'TRUE' }],
      OrangTua: [{ id_ortu: 'O0001', nama: 'Ibu Rina', kode_ortu: 'ORTUDEMO', id_siswa: 'S0001', aktif: 'TRUE' }], Hasil: [], Pembahasan: [] };
    // riwayat contoh: [subtes, level, paket, porsi benar, berapa hari lalu, sudah dibahas]
    [['PK', 1, 'utama', 0.9, 5], ['PU', 1, 'utama', 0.6, 4, true], ['PU', 1, 'remedial-1', 0.8, 3], ['PK', 2, 'utama', 0.84, 2],
      ['PBM', 1, 'utama', 0.5, 1], ['LBI', 1, 'utama', 0.74, 0]].forEach(function (x, n) {
      var rows = env.paket(x[0], x[1], x[2]).slice().sort(function (a, b) { return a.id_soal < b.id_soal ? -1 : 1; });
      var benar = Math.round(rows.length * x[3]), jaw = {};
      rows.forEach(function (r, i) { jaw[r.id_soal] = i < benar ? r.kunci : (i < rows.length - 1 ? (r.kunci === 'A' ? 'B' : 'A') : ''); });
      var k = CC.koreksi(rows, jaw), sel = new Date(Date.now() - x[4] * 864e5 - (6 - n) * 3600e3), dur = Math.round(CC.subtes(x[0]).durasi_menit * 60 * 0.8);
      var id = 'Hdemo' + n;
      db.Hasil.push({ id_hasil: id, id_siswa: 'S0001', subtes: x[0], level: x[1], jenis: x[2] === 'utama' ? 'utama' : 'remedial', paket: x[2], skor_persen: k.skor, benar: k.benar, salah: k.salah, kosong: k.kosong,
        durasi_detik: dur, jawaban_json: JSON.stringify({ j: k.j, r: '2' }), status: k.skor >= CC.LULUS ? 'lulus' : 'belum', waktu_mulai: waktu(new Date(sel - dur * 1000)), waktu_selesai: waktu(sel) });
      if (x[5]) db.Pembahasan.push({ id: 'Pdemo' + n, id_hasil: id, id_siswa: 'S0001', id_ortu: 'O0001', catatan: 'Sudah dibahas bersama, pelajari lagi soal silogisme.', ditandai_pada: waktu(sel) });
    });
    simpan();
  }
  if (!db.Admin) { db.Admin = [{ id_admin: 'A0001', nama: 'Admin Demo', kode_admin: 'ADM-DEMO', pin_hash: CC.hashPin('A0001', '123456'), aktif: 'TRUE' }]; simpan(); }
  function jalankan(req) {
    CC.env = env;
    if (req.action === 'batch') return { ok: true, data: ((req.payload || {}).calls || []).slice(0, 10).map(function (c) {
      var a = CC.A[c.action]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
      return CC.handle({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
    var p = req.payload || {}, sesudah = p._sesudah; delete p._sesudah; delete p._fresh;
    var res = CC.handle(req);
    if (res.ok && sesudah) res.sesudah = sesudah.map(function (c) { return CC.handle({ action: c[0], token: (res.data && res.data.token) || req.token, payload: c[1] || {} }); });
    return res;
  }
  return {
    kirim: function (req) {
      return new Promise(function (ok) {
        setTimeout(function () { var t0 = Date.now(), res = jalankan(JSON.parse(JSON.stringify(req))); res.ms = Date.now() - t0; res.v = 'demo'; ok(JSON.parse(JSON.stringify(res))); }, 80 + Math.random() * 60);
      });
    },
    reset: function () { LS.del(KEY); location.reload(); }
  };
})();
