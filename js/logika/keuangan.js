/* SALINAN OTOMATIS dari backend/Logika_Keuangan.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Keuangan.gs — penawaran (quotation) dengan kalkulator HPP & margin,
 * konversi Penawaran → Job Order → Invoice, status pembayaran, ringkasan.
 * ========================================================================== */
var CC = CC || {};
/* Didaftarkan saat permintaan pertama (urutan berkas di Apps Script tidak berpengaruh). */
(CC._modul = CC._modul || []).push(function () {

CC.hitungPenawaran = function (d) {
  var st = CC.stokSemua(), item = (BS.json(d.item, []) || []).slice(0, 80).map(function (x) {
    var q = BS.angka(x.qty) || 0, h = BS.angka(x.harga), c = BS.angka(x.hpp);
    return { deskripsi: CC.teks(x.deskripsi, 300), jenis_kode: CC.teks(x.jenis_kode, 12), satuan: CC.teks(x.satuan || 'Unit', 20), qty: q, harga: h, hpp: c, jumlah: q * h };
  }).filter(function (x) { return x.deskripsi || x.qty; });
  var bahan = (BS.json(d.bahan_estimasi, []) || []).slice(0, 60).map(function (b) { var q = BS.angka(b.jumlah), hr = (st[b.bahan_id] || {}).hargaRata || 0; return { bahan_id: b.bahan_id, jumlah: q, harga: Math.round(hr), biaya: Math.round(q * hr) }; }).filter(function (b) { return b.bahan_id && b.jumlah > 0; });
  var subtotal = item.reduce(function (n, x) { return n + x.jumlah; }, 0), hppItem = item.reduce(function (n, x) { return n + x.qty * x.hpp; }, 0);
  var biayaBahan = bahan.reduce(function (n, b) { return n + b.biaya; }, 0), lain = BS.angka(d.biaya_lain), diskon = Math.min(BS.angka(d.diskon), subtotal);
  var dasar = subtotal - diskon, ppnP = d.ppn_persen === '' || d.ppn_persen === undefined ? BS.angka(CC.p('PPN_PERSEN', '11')) : BS.angka(d.ppn_persen), ppn = Math.round(dasar * ppnP / 100);
  var hpp = Math.round(hppItem + biayaBahan + lain);
  return { item: item, bahan_estimasi: bahan, biaya_lain: lain, hpp_total: hpp, subtotal: subtotal, diskon: diskon, ppn_persen: ppnP, ppn: ppn, total: dasar + ppn, margin_persen: dasar > 0 ? Math.round((dasar - hpp) / dasar * 1000) / 10 : 0, laba: dasar - hpp, biaya_bahan: biayaBahan };
};

CC.barisKeu = function (r, kp, kl) {
  var o = Object.assign({}, r, { item: BS.json(r.item, []), bahan_estimasi: BS.json(r.bahan_estimasi, []), kapal: (kp[r.kapal_id] || {}).nama || '-', klien: (kl[r.klien_id] || {}).nama || '' });
  ['biaya_lain', 'hpp_total', 'subtotal', 'diskon', 'ppn_persen', 'ppn', 'total', 'margin_persen'].forEach(function (k) { o[k] = BS.angka(r[k]); });
  return o;
};

CC.daftar('keu.list', {
  roles: CC.R.KEU_LIHAT, fn: function (ctx, p) {
    var db = CC.db(), kp = CC.peta(db.all('Kapal')), kl = CC.peta(db.all('Klien')), jo = CC.peta(db.all('Job_Order')), q = BS.normal(p.cari), hari = CC.hariIni();
    var rows = db.all('Penawaran_Invoice').filter(function (r) { return r.jenis === (p.jenis || 'PENAWARAN') && r.status !== 'BATAL' && (!p.status || r.status === p.status); })
      .map(function (r) { var o = CC.barisKeu(r, kp, kl); o.jo_nomor = (jo[r.jo_id] || {}).nomor || ''; o.terlambat = r.jenis === 'INVOICE' && r.status === 'BELUM_LUNAS' && r.jatuh_tempo && r.jatuh_tempo < hari; return o; });
    rows = CC.filterTanggal(rows, p);
    if (q) rows = rows.filter(function (r) { return BS.normal([r.nomor, r.kapal, r.klien, r.jo_nomor].join(' ')).indexOf(q) >= 0; });
    rows.sort(function (a, b) { return String(b.tanggal + b.dibuat).localeCompare(String(a.tanggal + a.dibuat)); });
    return { baris: rows.slice(0, 500) };
  }
});

CC.daftar('keu.detail', {
  roles: CC.R.KEU_LIHAT, fn: function (ctx, p) {
    var db = CC.db(), r = db.get('Penawaran_Invoice', p.id); if (!r) throw CC.galat('NOT_FOUND', 'Dokumen tidak ditemukan.');
    var o = CC.barisKeu(r, CC.peta(db.all('Kapal')), CC.peta(db.all('Klien'))), b = CC.peta(db.all('Bahan'));
    o.bahan_estimasi.forEach(function (x) { x.nama = (b[x.bahan_id] || {}).nama || x.bahan_id; x.satuan = (b[x.bahan_id] || {}).satuan || ''; });
    o.klien_detail = db.get('Klien', r.klien_id) || {}; o.jo_nomor = (db.get('Job_Order', r.jo_id) || {}).nomor || '';
    o.ref_nomor = (db.get('Penawaran_Invoice', r.ref_id) || {}).nomor || '';
    o.terbilang = BS.terbilangRupiah(o.total);
    return o;
  }
});

CC.daftar('penawaran.simpan', {
  roles: CC.R.KEU, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, id = p.id, lama = id ? db.get('Penawaran_Invoice', id) : null;
    if (id && (!lama || lama.jenis !== 'PENAWARAN')) throw CC.galat('NOT_FOUND', 'Penawaran tidak ditemukan.');
    if (lama && lama.jo_id) throw CC.galat('VALIDATION', 'Penawaran sudah dijadikan Job Order dan tidak dapat diubah.');
    var isi = CC.pisahIsian('penawaran', d, CC.SKEMA.Penawaran_Invoice, { lama: lama }), kapal = db.get('Kapal', isi.utama.kapal_id || (lama || {}).kapal_id);
    if (!kapal) throw CC.galat('VALIDATION', 'Kapal tidak ditemukan.', { kapal_id: 'Pilih kapal.' });
    var h = CC.hitungPenawaran(d);
    if (!h.item.length) throw CC.galat('VALIDATION', 'Tambahkan minimal satu item pekerjaan.');
    var baris = Object.assign({}, isi.utama, { klien_id: kapal.klien_id, item: JSON.stringify(h.item), bahan_estimasi: JSON.stringify(h.bahan_estimasi), biaya_lain: h.biaya_lain, hpp_total: h.hpp_total, subtotal: h.subtotal, diskon: h.diskon, ppn_persen: h.ppn_persen, ppn: h.ppn, total: h.total, margin_persen: h.margin_persen, diperbarui: CC.sekarang() });
    if (lama) db.update('Penawaran_Invoice', id, baris);
    else { id = CC.id('QUO'); Object.assign(baris, { id: id, jenis: 'PENAWARAN', nomor: CC.nomorBaru('QUO', baris.tanggal || CC.hariIni()), tanggal: baris.tanggal || CC.hariIni(), status: d.status === 'TERKIRIM' ? 'TERKIRIM' : 'DRAF', dibuat: CC.sekarang(), oleh: ctx.u.nama }); db.insert('Penawaran_Invoice', [baris]); }
    CC.kustomSimpan('Penawaran_Invoice', id, isi.kustom);
    CC.audit(ctx, lama ? 'UBAH' : 'TAMBAH', 'Penawaran_Invoice', id, 'Penawaran ' + (baris.nomor || lama.nomor) + ' ' + BS.rupiah(h.total));
    return { id: id, nomor: db.get('Penawaran_Invoice', id).nomor, hitung: h };
  }
});

CC.daftar('penawaran.hitung', { roles: CC.R.KEU_LIHAT, fn: function (ctx, p) { return CC.hitungPenawaran(p.data || {}); } });

CC.daftar('keu.status', {
  roles: CC.R.KEU, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), r = db.get('Penawaran_Invoice', p.id); if (!r) throw CC.galat('NOT_FOUND', 'Dokumen tidak ditemukan.');
    var boleh = r.jenis === 'PENAWARAN' ? ['DRAF', 'TERKIRIM', 'DITERIMA', 'DITOLAK', 'BATAL'] : ['BELUM_LUNAS', 'LUNAS', 'BATAL'];
    if (boleh.indexOf(p.status) < 0) throw CC.galat('VALIDATION', 'Status tidak valid.');
    if (p.status === 'BATAL' && r.jo_id && r.jenis === 'PENAWARAN') throw CC.galat('VALIDATION', 'Penawaran yang sudah menjadi Job Order tidak bisa dibatalkan.');
    var patch = { status: p.status, diperbarui: CC.sekarang() };
    if (p.status === 'LUNAS') patch.dibayar_pada = BS.iso(p.tanggal) || CC.hariIni();
    if (p.status === 'BELUM_LUNAS') patch.dibayar_pada = '';
    db.update('Penawaran_Invoice', p.id, patch);
    if (p.status === 'BATAL' && r.jenis === 'INVOICE' && r.jo_id) db.update('Job_Order', r.jo_id, { invoice_id: '' });
    CC.audit(ctx, 'STATUS', 'Penawaran_Invoice', p.id, r.nomor + ' → ' + p.status);
    return { id: p.id, status: p.status };
  }
});

CC.daftar('penawaran.keJob', {
  roles: CC.R.KEU, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), r = db.get('Penawaran_Invoice', p.id);
    if (!r || r.jenis !== 'PENAWARAN') throw CC.galat('NOT_FOUND', 'Penawaran tidak ditemukan.');
    if (r.jo_id) throw CC.galat('VALIDATION', 'Penawaran ini sudah menjadi Job Order.');
    var jenis = {}; BS.json(r.item, []).forEach(function (x) { if (x.jenis_kode) jenis[x.jenis_kode] = 1; });
    var d = p.data || {}; d.kapal_id = r.kapal_id; if (!d.jenis_alat || !d.jenis_alat.length) d.jenis_alat = Object.keys(jenis);
    var res = CC.A['job.simpan'].fn(ctx, { data: d, penawaran_id: r.id });
    db.update('Penawaran_Invoice', r.id, { jo_id: res.id, status: 'DITERIMA', diperbarui: CC.sekarang() });
    return res;
  }
});

CC.daftar('invoice.buat', {
  roles: CC.R.KEU, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), jo = p.jo_id ? db.get('Job_Order', p.jo_id) : null, pn = p.penawaran_id ? db.get('Penawaran_Invoice', p.penawaran_id) : (jo && jo.penawaran_id ? db.get('Penawaran_Invoice', jo.penawaran_id) : null);
    if (!jo && pn && pn.jo_id) jo = db.get('Job_Order', pn.jo_id);
    if (!jo && !pn) throw CC.galat('VALIDATION', 'Pilih Job Order atau penawaran.');
    if (jo && jo.invoice_id && db.get('Penawaran_Invoice', jo.invoice_id) && db.get('Penawaran_Invoice', jo.invoice_id).status !== 'BATAL') throw CC.galat('VALIDATION', 'Job Order ini sudah punya invoice.');
    var d;
    if (pn) d = { item: pn.item, bahan_estimasi: pn.bahan_estimasi, biaya_lain: pn.biaya_lain, diskon: pn.diskon, ppn_persen: pn.ppn_persen };
    else {
      var units = CC.unitJo(jo.id), per = {}, jn = CC.peta(db.all('Jenis_Alat'));
      units.forEach(function (u) { var k = per[u.jenis_kode] = per[u.jenis_kode] || { n: 0, harga: 0 }; k.n++; var kt = u.katalog_id ? db.get('Katalog_' + u.jenis_kode, u.katalog_id) : null; k.harga = Math.max(k.harga, kt ? BS.angka(kt.harga_dasar) : 0); });
      d = { item: Object.keys(per).map(function (k) { return { deskripsi: 'Servis & sertifikasi ' + ((jn[k] || {}).nama || k), jenis_kode: k, satuan: 'Unit', qty: per[k].n, harga: per[k].harga, hpp: 0 }; }), ppn_persen: '' };
    }
    var h = CC.hitungPenawaran(d), tgl = BS.iso(p.tanggal) || CC.hariIni(), kapalId = (jo || pn).kapal_id, kapal = db.get('Kapal', kapalId) || {};
    var id = CC.id('INV'), baris = { id: id, jenis: 'INVOICE', nomor: CC.nomorBaru('INV', tgl), tanggal: tgl, klien_id: kapal.klien_id, kapal_id: kapalId, jo_id: jo ? jo.id : '', ref_id: pn ? pn.id : '', item: JSON.stringify(h.item), bahan_estimasi: JSON.stringify(h.bahan_estimasi), biaya_lain: h.biaya_lain, hpp_total: h.hpp_total, subtotal: h.subtotal, diskon: h.diskon, ppn_persen: h.ppn_persen, ppn: h.ppn, total: h.total, margin_persen: h.margin_persen, status: 'BELUM_LUNAS', jatuh_tempo: BS.tambahHari(tgl, Number(CC.p('JATUH_TEMPO_HARI', '30')) || 30), dibuat: CC.sekarang(), oleh: ctx.u.nama, diperbarui: CC.sekarang() };
    db.insert('Penawaran_Invoice', [baris]);
    if (jo) db.update('Job_Order', jo.id, { invoice_id: id, diperbarui: CC.sekarang() });
    CC.audit(ctx, 'TAMBAH', 'Penawaran_Invoice', id, 'Invoice ' + baris.nomor + ' ' + BS.rupiah(h.total));
    return { id: id, nomor: baris.nomor };
  }
});

/* Biaya bahan aktual per Job Order (dari pemakaian teknisi × harga rata-rata) */
CC.biayaBahanJo = function () {
  var st = CC.stokSemua(), m = {};
  CC.db().all('Bahan_Terpakai').forEach(function (r) { if (r.status === 'AKTIF') m[r.jo_id] = (m[r.jo_id] || 0) + BS.angka(r.jumlah) * ((st[r.bahan_id] || {}).hargaRata || 0); });
  return m;
};
CC.marginJo = function (p) {
  var db = CC.db(), kp = CC.peta(db.all('Kapal')), bb = CC.biayaBahanJo(), pn = CC.peta(db.all('Penawaran_Invoice'));
  return CC.filterTanggal(db.all('Penawaran_Invoice').filter(function (r) { return r.jenis === 'INVOICE' && r.status !== 'BATAL'; }), p || {}).map(function (r) {
    var dasar = BS.angka(r.subtotal) - BS.angka(r.diskon), item = BS.json(r.item, []), hppJasa = item.reduce(function (n, x) { return n + BS.angka(x.qty) * BS.angka(x.hpp); }, 0) + BS.angka(r.biaya_lain);
    var bahan = r.jo_id ? Math.round(bb[r.jo_id] || 0) : 0, est = BS.json(r.bahan_estimasi, []).reduce(function (n, b) { return n + BS.angka(b.biaya); }, 0);
    var hpp = Math.round(hppJasa + (r.jo_id ? bahan : est));
    return { id: r.id, nomor: r.nomor, tanggal: r.tanggal, jo_id: r.jo_id, jo_nomor: (db.get('Job_Order', r.jo_id) || {}).nomor || '', kapal: (kp[r.kapal_id] || {}).nama || '', pendapatan: dasar, hpp_jasa: Math.round(hppJasa), biaya_bahan: r.jo_id ? bahan : est, hpp: hpp, laba: dasar - hpp, margin_persen: dasar > 0 ? Math.round((dasar - hpp) / dasar * 1000) / 10 : 0, status: r.status, penawaran: (pn[r.ref_id] || {}).nomor || '' };
  });
};
CC.daftar('keu.margin', { roles: CC.R.KEU_LIHAT, fn: function (ctx, p) { var r = CC.marginJo(p); return { baris: r, total: { pendapatan: r.reduce(function (n, x) { return n + x.pendapatan; }, 0), hpp: r.reduce(function (n, x) { return n + x.hpp; }, 0) } }; } });

CC.daftar('keu.ringkasan', {
  roles: CC.R.KEU_LIHAT, fn: function (ctx, p) {
    var db = CC.db(), bln = (p.periode || CC.hariIni()).slice(0, 7), dl = BS.keTanggal(bln + '-01'); dl.setMonth(dl.getMonth() - 1);
    var blnLalu = BS.isoBulan(dl), inv = db.all('Penawaran_Invoice').filter(function (r) { return r.jenis === 'INVOICE' && r.status !== 'BATAL'; });
    var belum = inv.filter(function (r) { return r.status === 'BELUM_LUNAS'; }), hari = CC.hariIni();
    function margin(b) { var m = CC.marginJo({ dari: b + '-01', sampai: b + '-31' }), pd = m.reduce(function (n, x) { return n + x.pendapatan; }, 0), h = m.reduce(function (n, x) { return n + x.hpp; }, 0); return pd > 0 ? Math.round((pd - h) / pd * 1000) / 10 : 0; }
    var lunas = inv.filter(function (r) { return r.status === 'LUNAS' && String(r.dibayar_pada || '').slice(0, 7) === bln; });
    var pn = db.all('Penawaran_Invoice').filter(function (r) { return r.jenis === 'PENAWARAN' && r.status !== 'BATAL'; });
    var mIni = margin(bln), mLalu = margin(blnLalu);
    return {
      periode: bln, piutang: belum.reduce(function (n, r) { return n + BS.angka(r.total); }, 0), piutangJumlah: belum.length, terlambat: belum.filter(function (r) { return r.jatuh_tempo && r.jatuh_tempo < hari; }).length,
      margin: mIni, marginLalu: mLalu, marginSelisih: Math.round((mIni - mLalu) * 10) / 10,
      lunasJumlah: lunas.length, lunasTotal: lunas.reduce(function (n, r) { return n + BS.angka(r.total); }, 0),
      penawaranTerbuka: pn.filter(function (r) { return r.status === 'DRAF' || r.status === 'TERKIRIM'; }).length, penawaranDiterima: pn.filter(function (r) { return r.status === 'DITERIMA'; }).length
    };
  }
});

CC.dataKeu = function (r) {
  var db = CC.db(), P = CC.branding(), kl = db.get('Klien', r.klien_id) || {}, kp = db.get('Kapal', r.kapal_id) || {}, item = BS.json(r.item, []);
  return { bidang: { NOMOR: r.nomor, TANGGAL: BS.tglIndo(r.tanggal), JATUH_TEMPO: r.jatuh_tempo ? BS.tglIndo(r.jatuh_tempo) : '-', KLIEN_NAMA: kl.nama || '', KLIEN_ALAMAT: [kl.alamat, kl.kota].filter(Boolean).join(', '), KLIEN_PIC: kl.pic || '', KAPAL_NAMA: kp.nama || '', KAPAL_IMO: kp.imo || '', JO_NOMOR: (db.get('Job_Order', r.jo_id) || {}).nomor || '-', SUBTOTAL: BS.rupiah(r.subtotal), DISKON: BS.rupiah(r.diskon), PPN_PERSEN: String(BS.angka(r.ppn_persen)), PPN: BS.rupiah(r.ppn), TOTAL: BS.rupiah(r.total), TERBILANG: BS.terbilangRupiah(r.total), CATATAN: r.catatan || '', STATUS: r.status, INSTITUSI_NAMA: P.NAMA_PERUSAHAAN, INSTITUSI_ALAMAT: P.ALAMAT, INSTITUSI_TELEPON: P.TELEPON, INSTITUSI_EMAIL: P.EMAIL, TAGLINE: P.TAGLINE, NAMA_PEJABAT: P.PENANDATANGAN, JABATAN: P.JABATAN_TTD },
    baris: { ITEM: item.map(function (x, i) { return { NO: String(i + 1), DESKRIPSI: x.deskripsi, QTY: BS.ribuan(x.qty), SATUAN: x.satuan || '', HARGA: BS.rupiah(x.harga), JUMLAH: BS.rupiah(BS.angka(x.qty) * BS.angka(x.harga)) }; }) } };
};
CC.daftar('keu.pdf', {
  roles: CC.R.KEU_LIHAT, tulis: true, kunci: false, fn: function (ctx, p) {
    var db = CC.db(), r = db.get('Penawaran_Invoice', p.id); if (!r) throw CC.galat('NOT_FOUND', 'Dokumen tidak ditemukan.');
    var t = CC.pilihTemplate(r.jenis, '*'); if (!t) throw CC.galat('VALIDATION', 'Template ' + r.jenis.toLowerCase() + ' belum diatur di Pengaturan Aplikasi → Template Dokumen.');
    var d = CC.dataKeu(r), h = CC.env.dok.render({ template: t, bidang: d.bidang, baris: d.baris, gambar: { LOGO: { fileId: CC.p('LOGO_ID') }, KOP: { fileId: CC.p('KOP_ID') }, TTD: { fileId: CC.p('TTD_ID') } }, nama: r.nomor + ' ' + ((db.get('Kapal', r.kapal_id) || {}).nama || ''), folder: 'DOKUMEN' });
    CC.env.lock(function () { db.update('Penawaran_Invoice', p.id, { file_id: h.fileId, file_url: h.url }); });
    return { url: h.url, fileId: h.fileId };
  }
});
});
