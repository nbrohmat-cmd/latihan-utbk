/* grafik.js — grafik SVG buatan sendiri (tanpa pustaka chart) */
var Grafik = {
  cincin: function (persen, o) {
    o = o || {}; var uk = o.ukuran || 80, tebal = o.tebal || 8, r = (uk - tebal) / 2, kel = 2 * Math.PI * r;
    var p = Math.max(0, Math.min(100, persen || 0));
    return '<svg width="' + uk + '" height="' + uk + '" viewBox="0 0 ' + uk + ' ' + uk + '" role="img" aria-label="' + p + ' persen">' +
      '<circle cx="' + uk / 2 + '" cy="' + uk / 2 + '" r="' + r + '" fill="none" stroke="' + (o.latar || '#EEDFE7') + '" stroke-width="' + tebal + '"/>' +
      '<circle cx="' + uk / 2 + '" cy="' + uk / 2 + '" r="' + r + '" fill="none" stroke="' + (o.warna || '#E88AA8') + '" stroke-width="' + tebal + '" stroke-linecap="round" ' +
      'stroke-dasharray="' + kel.toFixed(2) + '" stroke-dashoffset="' + (kel * (1 - p / 100)).toFixed(2) + '" transform="rotate(-90 ' + uk / 2 + ' ' + uk / 2 + ')"/>' +
      '<text x="50%" y="' + (o.sub ? '47%' : '50%') + '" text-anchor="middle" dominant-baseline="central" style="font:700 ' + (o.font || 18) + 'px Quicksand,sans-serif;fill:#3A3346">' + Math.round(p) + '%</text>' +
      (o.sub ? '<text x="50%" y="66%" text-anchor="middle" style="font:700 10px Nunito Sans,sans-serif;fill:#8A8197;letter-spacing:.08em">' + o.sub + '</text>' : '') + '</svg>';
  },
  /* titik: [{label, skor, jenis:'utama'|'remedial'}] */
  garis: function (titik, o) {
    o = o || {};
    if (!titik.length) return '<div class="kosong">' + Ilus('buku') + '<h3>Belum ada data</h3><p>Grafik muncul setelah latihan pertama selesai.</p></div>';
    var W = Math.max(560, titik.length * 70), H = 260, kiri = 44, kanan = 20, atas = 26, bawah = 34;
    var lebar = W - kiri - kanan, tinggi = H - atas - bawah;
    var x = function (i) { return kiri + (titik.length === 1 ? lebar / 2 : (lebar * i) / (titik.length - 1)); };
    var y = function (v) { return atas + tinggi * (1 - v / 100); };
    var s = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik perkembangan skor">';
    [0, 25, 50, 75, 100].forEach(function (v) { s += '<line x1="' + kiri + '" x2="' + (W - kanan) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#F3E6EE"/><text x="' + (kiri - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '%</text>'; });
    s += '<line x1="' + kiri + '" x2="' + (W - kanan) + '" y1="' + y(70) + '" y2="' + y(70) + '" stroke="#2F6B45" stroke-width="2" stroke-dasharray="6 5"/>';
    s += '<rect x="' + (W - kanan - 74) + '" y="' + (y(70) - 22) + '" width="72" height="18" rx="9" fill="#E3F2E8"/><text x="' + (W - kanan - 38) + '" y="' + (y(70) - 9) + '" text-anchor="middle" style="fill:#2F6B45;font-weight:700">Lulus 70%</text>';
    s += '<polyline fill="none" stroke="#4F6FA5" stroke-width="2.5" stroke-linejoin="round" points="' + titik.map(function (t, i) { return x(i) + ',' + y(t.skor); }).join(' ') + '"/>';
    titik.forEach(function (t, i) {
      var warna = t.jenis === 'remedial' ? '#8A5A0B' : '#E88AA8';
      s += '<circle cx="' + x(i) + '" cy="' + y(t.skor) + '" r="6" fill="' + warna + '" stroke="#fff" stroke-width="2"><title>' + esc(t.judul || t.label) + ': ' + t.skor + '%</title></circle>';
      s += '<text class="lbl" x="' + x(i) + '" y="' + (y(t.skor) - 11) + '" text-anchor="middle" style="fill:' + (t.jenis === 'remedial' ? '#8A5A0B' : '#3A3346') + '">' + t.skor + '%</text>';
      s += '<text x="' + x(i) + '" y="' + (H - 10) + '" text-anchor="middle">' + esc(t.label) + '</text>';
    });
    return '<div style="overflow-x:auto">' + s + '</svg></div><div class="leg"><span><i style="background:#E88AA8"></i>Percobaan utama</span><span><i style="background:#8A5A0B"></i>Remedial</span><span><i style="background:none;border-top:2px dashed #2F6B45;border-radius:0;width:16px;height:0;vertical-align:3px"></i>Batas lulus 70%</span></div>';
  }
};
