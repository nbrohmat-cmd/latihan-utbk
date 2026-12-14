/* inti.js — Latihan UTBK Berjenjang
 * Klien API, lapisan data cepat (SWR + batch + prefetch), sesi, router instan, toast/modal, antrean offline, PWA.
 * Pola: gas-scale-turbo2 §4.
 */
var CFG = window.CONFIG || {};
var VERSI_APP = '1.1.0';
var MODE_DEMO = !CFG.GAS_API_URL || /GANTI|PASTE|URL_GAS/i.test(CFG.GAS_API_URL);

/* ======================= util ======================= */
function $(s, el) { return (el || document).querySelector(s); }
function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function teksParagraf(s) { return String(s || '').split(/\n{2,}/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function tgl(s, denganJam) {
  var m = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); if (!m) return s || '-';
  return +m[3] + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] + (denganJam && m[4] ? ' · ' + m[4] + '.' + m[5] : '');
}
function durasi(d) { d = Math.max(0, Math.round(d || 0)); var m = Math.floor(d / 60), s = d % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
function durasiPanjang(d) { d = Math.round(d || 0); return Math.floor(d / 60) + 'm ' + (d % 60 < 10 ? '0' : '') + (d % 60) + 'd'; }
function menit(m) { return String(m).replace('.', ',') + ' menit'; }
var LS = {
  get: function (k, def) { try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
};
function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }

/* ======================= bilah progres, toast, modal ======================= */
var Muat = {
  n: 0, t: null,
  mulai: function () { var b = $('#bilah'); this.n++; if (!b) return; clearTimeout(this.t); b.classList.add('on'); b.style.width = '35%'; setTimeout(function () { if (Muat.n) b.style.width = '75%'; }, 400); },
  selesai: function () { var b = $('#bilah'); this.n = Math.max(0, this.n - 1); if (!b || this.n) return; b.style.width = '100%'; this.t = setTimeout(function () { b.classList.remove('on'); b.style.width = '0'; }, 250); }
};
var Toast = {
  tampil: function (pesan, jenis, ms) {
    var box = $('#toast'); if (!box) return;
    var el = document.createElement('div'); el.className = 'toast ' + (jenis || '');
    el.setAttribute('role', jenis === 'bad' ? 'alert' : 'status');
    el.innerHTML = ik(jenis === 'ok' ? 'cekBulat' : jenis === 'bad' ? 'info' : jenis === 'warn' ? 'info' : 'kilau') + '<span>' + esc(pesan) + '</span>';
    box.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(function () { el.remove(); }, 320); }, ms || 3200);
  }
};
var Modal = {
  buka: function (html, o) {
    o = o || {}; Modal.tutup();
    var bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    bg.addEventListener('click', function (e) { if (e.target === bg && !o.wajib) Modal.tutup(); if (e.target.closest('[data-tutup]')) Modal.tutup(); });
    document.body.appendChild(bg);
    var f = bg.querySelector('[autofocus], textarea, input, .btn'); if (f) setTimeout(function () { f.focus(); }, 50);
    return bg;
  },
  tutup: function () { var m = $('#modal'); if (m) m.remove(); },
  konfirmasi: function (judul, isi, okTeks, o) {
    o = o || {};
    return new Promise(function (ok) {
      var m = Modal.buka('<h3>' + esc(judul) + '</h3><div class="muted" style="font-size:14px">' + isi + '</div><div class="aksi">' +
        '<button class="btn dua" data-batal>' + esc(o.batal || 'Batal') + '</button><button class="btn ' + (o.bahaya ? 'bahaya' : '') + '" data-ok>' + esc(okTeks || 'Ya') + '</button></div>');
      m.querySelector('[data-batal]').onclick = function () { Modal.tutup(); ok(false); };
      m.querySelector('[data-ok]').onclick = function () { Modal.tutup(); ok(true); };
    });
  }
};

/* ======================= klien API ======================= */
var BACA = { 'auth.boot': 1, 'soal.ambil': 1, 'hasil.pembahasan': 1, 'admin.hasil': 1, 'admin.bank': 1 };    // aksi baca: boleh diulang otomatis & digabung
var TULIS = { 'auth.login': 1, 'ujian.kumpul': 1, 'ortu.tandai': 1, 'admin.siswa.simpan': 1, 'admin.ortu.simpan': 1, 'admin.resetPin': 1, 'admin.aktif': 1, 'admin.gantiPin': 1, 'admin.segarkan': 1 };     // setelah aksi ini, cache klien ditandai basi
function ApiError(code, message) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; }
ApiError.prototype = Object.create(Error.prototype);

var API = {
  token: '', putus: false, lastMs: 0,
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: Object.assign({}, payload || {}) };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message);
      }
      if (TULIS[action]) Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _kirim: function (req, o, coba) {
    var self = this, bolehUlang = BACA[req.action] || req.action === 'batch' || o.bolehUlang;
    var jalan;
    if (MODE_DEMO) {
      if (!window.Demo) return Promise.reject(new ApiError('KONFIG', 'Alamat backend belum diisi. Buka js/config.js lalu isi GAS_API_URL dengan URL /exec dari Apps Script.'));
      jalan = Demo.kirim(req);
    } else {
      var ctrl = window.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
      jalan = fetch(CFG.GAS_API_URL, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },     // simple request: tanpa preflight CORS
        body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons server bukan JSON. Periksa URL /exec dan akses "Anyone".'); } },
          function (e) { clearTimeout(batas); throw e; });
    }
    return jalan.then(function (res) {
      self.setPutus(false);
      if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      return res;
    }, function (err) {
      if (err instanceof ApiError) throw err;
      if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
      self.setPutus(true);
      throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons. Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa internet.');
    });
  },
  setPutus: function (v) { this.putus = v; Shell.banner(); },
  hangatkan: function (lingkup) {                                         // ping no-cors, maks. 1x per 4 menit
    if (MODE_DEMO) return;
    try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return;
      sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
  }
};

/* ======================= lapisan data (SWR + dedupe + batch + prefetch) ======================= */
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) {
      if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true);
      return Promise.resolve(e.d);
    }
    return this._jaringan(a, p, k, false);
  },
  isi: function (a, p, d) { this.c[this.kunci(a, p)] = { d: d, t: Date.now(), h: hashData(d) }; this.simpanSesi(); },
  _jaringan: function (a, p, k, latar) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pr = this._antre(a, p, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      if (a === 'auth.boot') Sesi.simpanBoot(d);
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { if (k.indexOf('hasil.pembahasan|') !== 0) { c[k].basi = true; c[k].tulis = true; } });   // pembahasan tidak pernah berubah
    (hasil || []).forEach(function (r, i) {
      var q = minta && minta[i];
      if (r && r.ok && q) { self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; if (q[0] === 'auth.boot') Sesi.simpanBoot(r.data); }
    });
    this.simpanSesi();
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.dipakai = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1] || {}), e = self.c[k]; if ((!e || e.tulis) && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; if (!Data.c[k]) Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p || {}, o); }        // baca
function T(a, p, o) { return API.panggil(a, p, o); }            // tulis

/* ======================= sesi ======================= */
var Sesi = {
  uid: '', me: null, boot: null,
  muat: function () { var s = LS.get('utbk_sesi', null); if (s && s.token) { API.token = s.token; this.me = s.me; this.uid = s.me.id; } return !!API.token; },
  ada: function () { return !!API.token; },
  peran: function () { return this.me ? this.me.peran : ''; },
  simpanToken: function (t) { var s = LS.get('utbk_sesi', {}); s.token = t; LS.set('utbk_sesi', s); },
  simpanBoot: function (b) { if (b && this.uid) { this.boot = b; LS.set('utbk_boot_' + this.uid, b); } },
  bootTersimpan: function () { return this.uid ? LS.get('utbk_boot_' + this.uid, null) : null; },
  masuk: function (peran, kode, pin) {
    Data.hapusSemua();
    return T('auth.login', { peran: peran, kode: kode, pin: pin }, { lengkap: true, sesudah: [['auth.boot', {}]] }).then(function (res) {
      API.token = res.data.token; Sesi.me = res.data.me; Sesi.uid = res.data.me.id;
      LS.set('utbk_sesi', { token: res.data.token, me: res.data.me });
      var b = res.sesudah && res.sesudah[0];
      if (b && b.ok) { Data.isi('auth.boot', {}, b.data); Sesi.simpanBoot(b.data); }
      return res.data.me;
    });
  },
  hapus: function () {
    if (this.uid) { LS.del('utbk_boot_' + this.uid); }
    Data.hapusSemua(); LS.del('utbk_sesi'); API.token = ''; this.me = null; this.uid = ''; this.boot = null; HST = {};
  },
  keluar: function () { this.hapus(); location.hash = '#/masuk'; Shell.pasang(); Router.tampilkan(); },
  berakhir: function (pesan) { if (!this.ada()) return; this.hapus(); Toast.tampil(pesan || 'Sesi berakhir. Silakan masuk lagi.', 'warn'); location.hash = '#/masuk'; Shell.pasang(); }
};
var HST = {};   // state filter/tab per halaman

/* ======================= router instan ======================= */
var Halaman = {};
var Router = {
  seq: 0, kini: null,
  daftar: function (id, def) { Halaman[id] = def; },
  parse: function () { var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0]; var a = h.split('/').filter(String).map(decodeURIComponent); return { id: a[0] || '', arg: a.slice(1) }; },
  beranda: function () { var p = Sesi.peran(); return p === 'ortu' ? 'ortu' : p === 'admin' ? 'admin' : 'beranda'; },
  tampilkan: function (o) {
    o = o || {};
    var r = this.parse(), def = Halaman[r.id];
    if (!Sesi.ada()) { if (r.id !== 'masuk') { location.replace('#/masuk'); r = { id: 'masuk', arg: [] }; } def = Halaman.masuk; }
    else if (!def || r.id === 'masuk' || (def.peran && def.peran.indexOf(Sesi.peran()) === -1)) { var b = this.beranda(); location.replace('#/' + b); r = { id: b, arg: [] }; def = Halaman[b]; }
    if (o.diam && this.kini && this.kini.id !== r.id) return;
    document.body.classList.toggle('tanpa-shell', def.shell === false);
    Shell.aktif(r.id, def);
    var seq = ++this.seq, el = document.createElement('div'), isi = $('#isi');
    el.className = 'isi-hal';
    var ctx = { el: el, arg: r.arg, id: r.id, diam: !!o.diam, basi: function () { return seq !== Router.seq; }, _nanti: [], nanti: function (fn) { this._nanti.push(fn); } };
    this.kini = r;
    if (def.judul) document.title = def.judul + ' · Latihan UTBK Berjenjang';
    var sk = null;
    if (!o.diam) sk = setTimeout(function () { if (seq === Router.seq) isi.innerHTML = '<div class="isi-hal">' + Kerangka(def.kerangka) + '</div>'; }, 90);
    else { var lama = isi.firstElementChild; if (lama) lama.classList.add('redup'); }
    var gulir = window.scrollY;
    Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      if (ctx.basi()) return;
      clearTimeout(sk);
      if (o.diam) el.style.animation = 'none';
      isi.innerHTML = ''; isi.appendChild(el);
      if (o.diam) window.scrollTo(0, gulir); else window.scrollTo(0, 0);
      ctx._nanti.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
    }).catch(function (er) {
      if (ctx.basi()) return;
      clearTimeout(sk);
      if (o.diam) { var l = isi.firstElementChild; if (l) l.classList.remove('redup'); return; }
      isi.innerHTML = '<div class="isi-hal"><div class="kartu kosong">' + Ilus('awan') + '<h3>Data belum bisa dimuat</h3><p>' + esc(er && er.message || 'Terjadi kesalahan.') +
        '</p><button class="btn" style="margin-top:14px" onclick="Router.tampilkan()">' + ik('segar') + 'Coba lagi</button></div></div>';
    });
  },
  segarkanDiam: debounce(function () { Router.tampilkan({ diam: true }); }, 120),
  ke: function (hash) { if (location.hash === hash) Router.tampilkan(); else location.hash = hash; }
};
window.addEventListener('hashchange', function () { Router.tampilkan(); });
// prefetch berdasarkan niat: kursor mendekat / jari menyentuh / fokus keyboard
(function () {
  var niat = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.ada()) return;
      var h = a.getAttribute('href'), seg = h.slice(2).split('/'), d = Halaman[seg[0]];
      if (!d || !d.muat || Date.now() - (niat[h] || 0) < 30000) return;
      niat[h] = Date.now(); Data.prefetch(d.muat(seg.slice(1).map(decodeURIComponent)), true);
    }, { passive: true });
  });
})();

function Kerangka(jenis) {
  var k = function (h, mb) { return '<div class="sk" style="height:' + h + 'px;margin-bottom:' + (mb == null ? 14 : mb) + 'px"></div>'; };
  if (jenis === 'ujian') return '<div style="padding:18px 16px">' + k(28) + k(120) + k(56, 10) + k(56, 10) + k(56, 10) + k(56) + '</div>';
  return k(150) + k(22, 12) + k(96) + k(96) + k(96);
}
function Ilus(jenis) {
  if (jenis === 'buku') return '<svg class="ilus" viewBox="0 0 120 90"><rect x="22" y="58" width="76" height="14" rx="4" fill="#DCE8F7"/><rect x="28" y="44" width="68" height="14" rx="4" fill="#F6E4EC"/><rect x="18" y="30" width="72" height="14" rx="4" fill="#4F6FA5"/><rect x="26" y="34" width="40" height="3" rx="1.5" fill="#fff"/><path d="M96 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#E88AA8"/><path d="M14 14l1.4 3.6L19 19l-3.6 1.4L14 24l-1.4-3.6L9 19l3.6-1.4z" fill="#AAC7FF"/></svg>';
  if (jenis === 'pesta') return '<svg class="ilus" viewBox="0 0 120 90"><circle cx="60" cy="48" r="26" fill="#E3F2E8"/><path d="m48 48 8 8 16-16" stroke="#2F6B45" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#E88AA8"/><path d="M98 16l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="#AAC7FF"/><circle cx="100" cy="62" r="4" fill="#FBF1CF"/><circle cx="18" cy="64" r="3" fill="#DCE8F7"/></svg>';
  return '<svg class="ilus" viewBox="0 0 120 90"><path d="M34 62a16 16 0 0 1 2-32 22 22 0 0 1 42-4 18 18 0 0 1 8 36z" fill="#F6E4EC"/><circle cx="50" cy="46" r="3" fill="#8A8197"/><circle cx="72" cy="46" r="3" fill="#8A8197"/><path d="M54 56q7-5 14 0" stroke="#8A8197" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';
}

/* ======================= kerangka aplikasi (shell) ======================= */
var Shell = {
  pasang: function () {
    var peran = Sesi.peran(), top = $('#top'), nav = $('#nav-m');
    if (!Sesi.ada()) { top.innerHTML = ''; nav.innerHTML = ''; top.hidden = true; nav.hidden = true; return; }
    top.hidden = false; nav.hidden = false;
    var menu = peran === 'ortu' ? [['ortu', 'home', 'Dashboard'], ['laporan', 'grafik', 'Laporan']]
      : peran === 'admin' ? [['admin', 'home', 'Ringkasan'], ['akun', 'user', 'Akun'], ['admin-hasil', 'grafik', 'Hasil'], ['bank', 'buku', 'Bank Soal']]
      : [['beranda', 'home', 'Beranda'], ['riwayat', 'history', 'Riwayat'], ['profil', 'user', 'Profil']];
    var adaKeluar = peran === 'ortu' || peran === 'admin';
    var link = function (m) { return '<a href="#/' + m[0] + '" data-nav="' + m[0] + '">' + ik(m[1]) + '<span>' + m[2] + '</span></a>'; };
    top.innerHTML = '<div class="top-in"><a class="logo" href="#/' + Router.beranda() + '"><span class="logo-ik">' + ik('cap') + '</span><span>Latihan UTBK Berjenjang</span></a><span class="sp"></span>' +
      '<nav class="nav-d">' + menu.map(link).join('') + '</nav>' + (adaKeluar ? (peran === 'ortu' ? '<span id="slot-anak"></span>' : '') + '<button class="ikon-btn" title="Keluar" onclick="Shell.keluar()">' + ik('keluar') + '</button>' : '') + '</div>';
    nav.innerHTML = menu.map(link).join('') + (adaKeluar ? '<a href="javascript:void 0" onclick="Shell.keluar()">' + ik('keluar') + '<span>Keluar</span></a>' : '');
    this.banner();
  },
  aktif: function (id, def) {
    var nav = def && def.nav || id; if (nav === 'beranda' && Sesi.peran() === 'ortu') nav = 'ortu'; if (nav === 'beranda' && Sesi.peran() === 'admin') nav = 'admin-hasil';
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === nav); if (a.classList.contains('on')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var shell = !(def && def.shell === false) && Sesi.ada();
    $('#top').hidden = !shell; $('#nav-m').hidden = !shell;
  },
  keluar: function () { Modal.konfirmasi('Keluar dari aplikasi?', 'Kamu perlu memasukkan kode lagi untuk masuk.', 'Keluar').then(function (y) { if (y) Sesi.keluar(); }); },
  banner: function () {
    var b = $('#banner'); if (!b) return;
    var putus = API.putus || navigator.onLine === false;
    if (putus) { b.className = 'banner on'; b.innerHTML = ik('wifiMati', 's') + ' Koneksi terputus — jawaban disimpan sementara di perangkat'; }
    else if (MODE_DEMO && window.Demo) { b.className = 'banner on demo'; b.textContent = 'Mode demo — data tersimpan di perangkat ini saja'; }
    else b.className = 'banner';
  }
};
window.addEventListener('online', function () { API.putus = false; Shell.banner(); Antrean.kirim(); });
window.addEventListener('offline', function () { Shell.banner(); });

/* ======================= antrean jawaban offline ======================= */
var Antrean = {
  k: function () { return 'utbk_antrean_' + Sesi.uid; },
  daftar: function () { return Sesi.uid ? LS.get(this.k(), []) : []; },
  tambah: function (item) { var d = this.daftar(); if (!d.some(function (x) { return x.kunci === item.kunci; })) d.push(item); LS.set(this.k(), d); },
  hapus: function (k) { LS.set(this.k(), this.daftar().filter(function (x) { return x.kunci !== k; })); },
  sibuk: false,
  kirim: function () {
    var d = this.daftar(); if (!d.length || this.sibuk || !Sesi.ada()) return;
    this.sibuk = true;
    var self = this, x = d[0];
    Ujian.kirimItem(x, true).then(function (res) {
      self.hapus(x.kunci);
      Toast.tampil('Jawaban ' + x.nama + ' terkirim. Skor ' + res.hasil.skor + '%', 'ok', 4500);
      self.sibuk = false; Router.segarkanDiam(); self.kirim();
    }, function (er) {
      self.sibuk = false;
      if (er.code === 'JARINGAN' || er.code === 'SERVER_BUSY') return;            // coba lagi nanti
      self.hapus(x.kunci); Toast.tampil('Jawaban ' + x.nama + ' tidak bisa dikirim: ' + er.message, 'bad', 6000); Router.segarkanDiam();
    });
  }
};
setInterval(function () { if (document.visibilityState === 'visible' && Antrean.daftar().length) Antrean.kirim(); }, 20000);

/* ======================= PWA ======================= */
var Pasang = {
  ev: null,
  bisa: function () { return !!this.ev; },
  tawarkan: function () {
    if (this.ev) { this.ev.prompt(); this.ev.userChoice.then(function () { Pasang.ev = null; Router.segarkanDiam(); }); return; }
    Modal.buka('<h3>Pasang di layar utama</h3><div class="muted" style="font-size:14px;line-height:1.7"><b>Android (Chrome):</b> ketuk menu ⋮ lalu <b>Tambahkan ke layar utama</b> / <b>Instal aplikasi</b>.<br><b>iPhone (Safari):</b> ketuk tombol Bagikan lalu <b>Tambahkan ke Layar Utama</b>.</div><div class="aksi" style="grid-template-columns:1fr"><button class="btn" data-tutup>Mengerti</button></div>');
  }
};
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); Pasang.ev = e; });
if ('serviceWorker' in navigator && location.protocol === 'https:' && !MODE_DEMO) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); });
}
