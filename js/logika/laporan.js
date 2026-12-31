/* SALINAN OTOMATIS dari backend/Logika_Laporan.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Laporan.gs — data dasbor, laporan kustom (sumber data, kolom, filter,
 * pengelompokan & subtotal, template tersimpan), grafik, dan log audit.
 * ========================================================================== */
var CC = CC || {};
/* Didaftarkan saat permintaan pertama (urutan berkas di Apps Script tidak berpengaruh). */
(CC._modul = CC._modul || []).push(function () {

CC.daftar('dash.data', {
  roles: CC.R.SEMUA, fn: function (ctx, p) {
    var db = CC.db(), u = ctx.u, hari = CC.hariIni(), per = {}, kp = CC.peta(db.all('Kapal'));
    db.all('Detail_Inspeksi').forEach(function (d) { if (CC.aktif(d)) (per[d.jo_id] = per[d.jo_id] || []).push(d); });
    ctx.unitPerJo = per;
    var semuaJo = db.all('Job_Order').filter(function (j) { return j.status !== 'BATAL' && (u.peran !== 'TEKNISI' || BS.csv(j.teknisi).indexOf(u.id) >= 0); });
    var aktif = semuaJo.filter(function (j) { return j.status !== 'TERBIT'; });
    var jenis = CC.jenisAlat().map(function (j) {
      var n = aktif.filter(function (x) { return BS.csv(x.jenis_alat).indexOf(j.kode) >= 0; }).length;
      return { kode: j.kode, nama: j.nama, nama_en: j.nama_en, ikon: j.ikon, warna: j.warna, kategori: j.kategori, aktif: n };
    });
    var urutTerbaru = function (a, b) { return String(b.diperbarui || b.dibuat).localeCompare(String(a.diperbarui || a.dibuat)); };
    var progres = semuaJo.slice().sort(urutTerbaru).slice(0, 8).map(function (j) { return CC.ringkasJo(j, ctx); });
    var dari = BS.tambahHari(p.tanggal || hari, -45), sampai = BS.tambahHari(p.tanggal || hari, 120), acara = [];
    aktif.forEach(function (j) { if (j.jadwal && j.jadwal >= dari && j.jadwal <= sampai) acara.push({ tanggal: j.jadwal, jenis: 'jadwal', label: 'Inspeksi ' + (kp[j.kapal_id] || {}).nama + ' (' + j.nomor + ')', status: j.status, id: j.id }); });
    if (u.peran !== 'TEKNISI') db.all('Sertifikat').forEach(function (s) { if (s.status === 'TERBIT' && s.tanggal_berikut >= dari && s.tanggal_berikut <= sampai) acara.push({ tanggal: s.tanggal_berikut, jenis: 'kedaluwarsa', label: 'Jatuh tempo ' + s.nomor + ' · ' + (kp[s.kapal_id] || {}).nama, id: s.id }); });
    var baru = aktif.filter(function (j) { return ['DRAFT', 'INSPEKSI', 'REVISI'].indexOf(j.status) >= 0; }).sort(function (a, b) { return String(b.dibuat).localeCompare(String(a.dibuat)); }).slice(0, 5).map(function (j) { var k = kp[j.kapal_id] || {}, kl = db.get('Klien', k.klien_id) || {}; return { id: j.id, nomor: j.nomor, kapal: k.nama, jenis_alat: BS.csv(j.jenis_alat), status: j.status, hp: kl.hp || '', unit: (per[j.id] || []).length }; });
    var st = CC.stokSemua(), menipis = db.all('Bahan').filter(CC.aktif).map(function (b) { var s = (st[b.id] || { sisa: 0 }).sisa; return { id: b.id, nama: b.nama, satuan: b.satuan, sisa: s, minimum: Number(b.stok_minimum) || 0 }; })
      .filter(function (b) { return b.sisa < b.minimum; }).sort(function (a, b) { return a.sisa / Math.max(1, a.minimum) - b.sisa / Math.max(1, b.minimum); }).slice(0, 6);
    var b = CC.hitungBadge(u), out = {
      ringkas: { review: b.review, tugas: b.tugas, revisi: b.revisi, jatuhTempo: b.jatuhTempo, stokMenipis: b.stokMenipis, stokMinus: b.stokMinus, joAktif: aktif.length, unitAktif: aktif.reduce(function (n, j) { return n + (per[j.id] || []).length; }, 0) },
      jenis: jenis, progres: progres, acara: acara.sort(function (x, y) { return x.tanggal.localeCompare(y.tanggal); }), jobBaru: baru, stokMenipis: menipis
    };
    if (u.peran === 'TEKNISI') out.tugasSaya = aktif.filter(function (j) { return ['DRAFT', 'INSPEKSI', 'REVISI', 'MENUNGGU_REVIEW'].indexOf(j.status) >= 0; }).sort(function (a, c) { return String(a.jadwal).localeCompare(String(c.jadwal)); }).map(function (j) { return CC.ringkasJo(j, ctx); });
    if (CC.boleh(u, CC.R.KEU_LIHAT)) { var inv = db.all('Penawaran_Invoice').filter(function (r) { return r.jenis === 'INVOICE' && r.status === 'BELUM_LUNAS'; }); out.keuangan = { piutang: inv.reduce(function (n, r) { return n + BS.angka(r.total); }, 0), invoiceBelum: inv.length }; }
    return out;
  }
});

/* ---------------------------------------------------------------- laporan kustom */
CC.kolomKustomGabungan = function (awalanForm) {
  var out = [], ada = {}, f = CC.semuaForm();
  Object.keys(f).forEach(function (k) {
    if (k.indexOf(awalanForm) !== 0) return;
    f[k].kolom.forEach(function (c) { if (c.sumber === 'KUSTOM' && c.aktif && !ada[c.kode]) { ada[c.kode] = 1; out.push({ kode: c.kode, label: c.label + (awalanForm === 'inspeksi_' ? ' (' + k.replace('inspeksi_', '') + ')' : ''), tipe: c.tipe === 'angka' ? 'angka' : 'teks', kustom: true, tipeAsli: c.tipe }); } });
  });
  return out;
};
CC.SUMBER = {
  job: { nama: 'Job Order', tanggal: 'tanggal', roles: CC.R.KANTOR, kolom: [['nomor', 'No. JO'], ['tanggal', 'Tanggal', 'tanggal'], ['jadwal', 'Jadwal', 'tanggal'], ['kapal', 'Kapal'], ['imo', 'IMO'], ['klien', 'Klien'], ['jenis', 'Jenis Alat'], ['teknisi', 'Teknisi'], ['status', 'Status'], ['unit', 'Jumlah Unit', 'angka'], ['lokasi', 'Lokasi']],
    baris: function (ctx) { var db = CC.db(); ctx.unitPerJo = {}; db.all('Detail_Inspeksi').forEach(function (d) { if (CC.aktif(d)) (ctx.unitPerJo[d.jo_id] = ctx.unitPerJo[d.jo_id] || []).push(d); }); return db.all('Job_Order').filter(function (j) { return j.status !== 'BATAL'; }).map(function (j) { var r = CC.ringkasJo(j, ctx); return { id: j.id, nomor: r.nomor, tanggal: r.tanggal, jadwal: r.jadwal, kapal: r.kapal, kapal_id: r.kapal_id, imo: r.imo, klien: r.klien, jenis: r.jenis_alat.join(', '), jenis_list: r.jenis_alat, teknisi: r.teknisi_nama.join(', '), status: CC.STATUS_JO[r.status] || r.status, status_kode: r.status, unit: r.unit, lokasi: r.lokasi }; }); } },
  inspeksi: { nama: 'Detail Inspeksi (per unit)', tanggal: 'tanggal_inspeksi', roles: CC.R.KANTOR, kolom: [['jo_nomor', 'No. JO'], ['tanggal_inspeksi', 'Tgl Inspeksi', 'tanggal'], ['kapal', 'Kapal'], ['jenis_kode', 'Jenis'], ['nomor_seri', 'Nomor Seri'], ['lokasi_unit', 'Lokasi Unit'], ['bulan_produksi', 'Produksi'], ['hasil', 'Hasil'], ['komponen_diganti', 'Komponen Diganti'], ['teknisi', 'Teknisi'], ['status', 'Status'], ['catatan', 'Catatan']], kustom: 'inspeksi_',
    baris: function () { var db = CC.db(), jo = CC.peta(db.all('Job_Order')), kp = CC.peta(db.all('Kapal')), nm = CC.namaPengguna(); return CC.gabungKustom('Detail_Inspeksi', db.all('Detail_Inspeksi').filter(CC.aktif)).map(function (d) { var j = jo[d.jo_id] || {}; d.jo_nomor = j.nomor; d.kapal = (kp[j.kapal_id] || {}).nama; d.kapal_id = j.kapal_id; d.teknisi = nm[d.teknisi] || d.teknisi; d.status_kode = d.status; return d; }).filter(function (d) { return d.jo_nomor && jo[d.jo_id].status !== 'BATAL'; }); } },
  sertifikat: { nama: 'Sertifikat', tanggal: 'tanggal_terbit', roles: CC.R.KANTOR, kolom: [['nomor', 'No. Sertifikat'], ['jenis_kode', 'Jenis'], ['kapal', 'Kapal'], ['imo', 'IMO'], ['nomor_seri', 'Nomor Seri'], ['jumlah_unit', 'Jumlah Unit', 'angka'], ['tanggal_terbit', 'Tgl Terbit', 'tanggal'], ['tanggal_berikut', 'Berlaku s.d.', 'tanggal'], ['status', 'Status'], ['disetujui_oleh', 'Disetujui'], ['jo_nomor', 'No. JO'], ['cetak_ke', 'Jumlah Cetak', 'angka']],
    baris: function (ctx) { return CC.A['sertifikat.list'].fn(ctx, {}).baris.map(function (s) { s.status_kode = s.status; if (s.kedaluwarsa) s.status = 'KEDALUWARSA'; return s; }); } },
  arsip: { nama: 'Arsip Sertifikat (unggahan & sistem)', tanggal: 'tanggal_sertifikat', roles: CC.R.KANTOR, kolom: [['nomor_sertifikat', 'No. Sertifikat'], ['jenis_kode', 'Jenis'], ['kapal', 'Kapal'], ['nomor_seri', 'Nomor Seri'], ['tanggal_sertifikat', 'Tgl Sertifikat', 'tanggal'], ['sumber', 'Sumber'], ['status_validasi', 'Status'], ['pengunggah', 'Oleh'], ['nama_asli', 'Berkas']],
    baris: function (ctx) { return CC.A['arsip.list'].fn(ctx, {}).baris; } },
  penawaran: { nama: 'Penawaran', tanggal: 'tanggal', roles: CC.R.KEU_LIHAT, kolom: [['nomor', 'No. Penawaran'], ['tanggal', 'Tanggal', 'tanggal'], ['kapal', 'Kapal'], ['klien', 'Klien'], ['subtotal', 'Subtotal', 'angka'], ['total', 'Total', 'angka'], ['hpp_total', 'HPP', 'angka'], ['margin_persen', 'Margin %', 'angka'], ['status', 'Status'], ['jo_nomor', 'No. JO']],
    baris: function (ctx) { return CC.A['keu.list'].fn(ctx, { jenis: 'PENAWARAN' }).baris; } },
  invoice: { nama: 'Invoice', tanggal: 'tanggal', roles: CC.R.KEU_LIHAT, kolom: [['nomor', 'No. Invoice'], ['tanggal', 'Tanggal', 'tanggal'], ['jatuh_tempo', 'Jatuh Tempo', 'tanggal'], ['kapal', 'Kapal'], ['klien', 'Klien'], ['jo_nomor', 'No. JO'], ['subtotal', 'Subtotal', 'angka'], ['ppn', 'PPN', 'angka'], ['total', 'Total', 'angka'], ['status', 'Status'], ['dibayar_pada', 'Dibayar', 'tanggal']],
    baris: function (ctx) { return CC.A['keu.list'].fn(ctx, { jenis: 'INVOICE' }).baris; } },
  margin: { nama: 'Margin per Pekerjaan', tanggal: 'tanggal', roles: CC.R.KEU_LIHAT, kolom: [['nomor', 'No. Invoice'], ['tanggal', 'Tanggal', 'tanggal'], ['jo_nomor', 'No. JO'], ['kapal', 'Kapal'], ['pendapatan', 'Pendapatan', 'angka'], ['hpp_jasa', 'HPP Jasa', 'angka'], ['biaya_bahan', 'Biaya Bahan', 'angka'], ['hpp', 'Total HPP', 'angka'], ['laba', 'Laba', 'angka'], ['margin_persen', 'Margin %', 'angka'], ['status', 'Status']],
    baris: function () { return CC.marginJo({}); } },
  stok: { nama: 'Posisi Stok Bahan', tanggal: '', roles: CC.R.KANTOR, kolom: [['kode', 'Kode'], ['nama', 'Bahan'], ['kategori', 'Kategori'], ['satuan', 'Satuan'], ['masuk', 'Total Masuk', 'angka'], ['keluar', 'Total Terpakai', 'angka'], ['sisa', 'Sisa', 'angka'], ['stok_minimum', 'Minimum', 'angka'], ['status', 'Status'], ['harga_rata', 'Harga Rata-rata', 'angka'], ['nilai', 'Nilai Stok', 'angka']],
    baris: function (ctx) { return CC.A['stok.ringkasan'].fn(ctx, {}).baris; } },
  stok_masuk: { nama: 'Bahan Masuk', tanggal: 'tanggal', roles: CC.R.KANTOR, kolom: [['tanggal', 'Tanggal', 'tanggal'], ['bahan', 'Bahan'], ['jumlah', 'Jumlah', 'angka'], ['satuan', 'Satuan'], ['harga_beli', 'Harga Beli', 'angka'], ['total', 'Total', 'angka'], ['supplier', 'Supplier'], ['nomor_nota', 'No. Nota'], ['pencatat', 'Dicatat oleh']],
    baris: function (ctx) { return CC.A['stok.masukList'].fn(ctx, {}).baris; } },
  stok_terpakai: { nama: 'Bahan Terpakai', tanggal: 'tanggal', roles: CC.R.KANTOR, kolom: [['tanggal', 'Tanggal', 'tanggal'], ['bahan', 'Bahan'], ['jumlah', 'Jumlah', 'angka'], ['satuan', 'Satuan'], ['jo_nomor', 'No. JO'], ['kapal', 'Kapal'], ['unit', 'Unit'], ['teknisi', 'Teknisi'], ['minus', 'Stok Minus']],
    baris: function (ctx) { return CC.A['stok.terpakaiList'].fn(ctx, {}).baris; } }
};
CC.kolomSumber = function (k) {
  var s = CC.SUMBER[k], out = s.kolom.map(function (c) { return { kode: c[0], label: c[1], tipe: c[2] || 'teks' }; });
  if (s.kustom) out = out.concat(CC.kolomKustomGabungan(s.kustom));
  return out;
};
CC.daftar('laporan.sumber', {
  roles: CC.R.KANTOR, fn: function (ctx) {
    return { sumber: Object.keys(CC.SUMBER).filter(function (k) { return CC.boleh(ctx.u, CC.SUMBER[k].roles); }).map(function (k) { return { kode: k, nama: CC.SUMBER[k].nama, tanggal: CC.SUMBER[k].tanggal, kolom: CC.kolomSumber(k) }; }) };
  }
});
CC.daftar('laporan.jalankan', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var s = CC.SUMBER[p.sumber]; if (!s) throw CC.galat('VALIDATION', 'Sumber data tidak dikenal.');
    if (!CC.boleh(ctx.u, s.roles)) throw CC.tolak();
    var semuaKol = CC.kolomSumber(p.sumber), peta = CC.peta(semuaKol, 'kode'), kolom = (p.kolom && p.kolom.length ? p.kolom : semuaKol.slice(0, 8).map(function (k) { return k.kode; })).filter(function (k) { return peta[k]; }).map(function (k) { return peta[k]; });
    var rows = s.baris(ctx);
    if (s.tanggal && (p.dari || p.sampai)) rows = CC.filterTanggal(rows, p, s.tanggal);
    if (p.kapal_id) rows = rows.filter(function (r) { return r.kapal_id === p.kapal_id; });
    if (p.jenis_kode) rows = rows.filter(function (r) { return r.jenis_kode === p.jenis_kode || (r.jenis_list || []).indexOf(p.jenis_kode) >= 0; });
    if (p.status) rows = rows.filter(function (r) { return (r.status_kode || r.status) === p.status || r.status === p.status; });
    var q = BS.normal(p.cari); if (q) rows = rows.filter(function (r) { return BS.normal(kolom.map(function (k) { return r[k.kode]; }).join(' ')).indexOf(q) >= 0; });
    var urut = p.urut || (s.tanggal || kolom[0].kode), arah = p.arah === 'asc' ? 1 : -1;
    rows.sort(function (a, b) { var x = a[urut], y = b[urut]; if (typeof x === 'number' || typeof y === 'number') return ((Number(x) || 0) - (Number(y) || 0)) * arah; return String(x || '').localeCompare(String(y || '')) * arah; });
    var keluar = rows.slice(0, 5000).map(function (r) { var o = {}; kolom.forEach(function (k) { var v = r[k.kode]; if (Array.isArray(v)) v = v.map(function (x) { return x && x.nama ? x.nama : x; }).join(', '); if (k.tipeAsli === 'ya_tidak') v = v === 'Y' ? 'Ya' : (v === 'N' ? 'Tidak' : ''); o[k.kode] = k.tipe === 'angka' ? BS.angka(v) : (v === undefined || v === null ? '' : v); }); return o; });
    var angka = kolom.filter(function (k) { return k.tipe === 'angka' && !/persen|margin/.test(k.kode); }), total = {};
    angka.forEach(function (k) { total[k.kode] = keluar.reduce(function (n, r) { return n + (Number(r[k.kode]) || 0); }, 0); });
    var kelompok = null;
    if (p.kelompok && peta[p.kelompok]) {
      var m = {}, urutK = [];
      keluar.forEach(function (r, i) { var g = String(rows[i][p.kelompok] === undefined ? '' : rows[i][p.kelompok]) || '(kosong)'; if (!m[g]) { m[g] = { nilai: g, jumlah: 0, subtotal: {}, baris: [] }; urutK.push(g); } m[g].jumlah++; m[g].baris.push(i); angka.forEach(function (k) { m[g].subtotal[k.kode] = (m[g].subtotal[k.kode] || 0) + (Number(r[k.kode]) || 0); }); });
      kelompok = urutK.sort().map(function (g) { return m[g]; });
    }
    return { judul: s.nama, kolom: kolom, baris: keluar, total: total, jumlah: rows.length, terpotong: rows.length > 5000, kelompok: kelompok, dibuat: CC.sekarang() };
  }
});

CC.daftar('laporan.grafik', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var db = CC.db(), thn = String(p.tahun || CC.hariIni().slice(0, 4)), kat = CC.peta(db.all('Jenis_Alat')), bulan = [];
    for (var i = 0; i < 12; i++) bulan.push({ bulan: i + 1, LSA: 0, FFA: 0, sertifikat: 0, pendapatan: 0 });
    var jo = db.all('Job_Order').filter(function (j) { return j.status !== 'BATAL' && String(j.tanggal).slice(0, 4) === thn; });
    jo.forEach(function (j) { var b = bulan[Number(String(j.tanggal).slice(5, 7)) - 1]; if (!b) return; var k = {}; BS.csv(j.jenis_alat).forEach(function (x) { k[(kat[x] || {}).kategori === 'FFA' ? 'FFA' : 'LSA'] = 1; }); Object.keys(k).forEach(function (x) { b[x]++; }); });
    var serts = db.all('Sertifikat').filter(function (s) { return (s.status === 'TERBIT' || s.status === 'DICABUT') && String(s.tanggal_terbit).slice(0, 4) === thn; });
    serts.forEach(function (s) { var b = bulan[Number(String(s.tanggal_terbit).slice(5, 7)) - 1]; if (b) b.sertifikat++; });
    var perStatus = {}; db.all('Job_Order').forEach(function (j) { if (j.status !== 'BATAL') perStatus[j.status] = (perStatus[j.status] || 0) + 1; });
    var perJenis = {}; serts.forEach(function (s) { perJenis[s.jenis_kode] = (perJenis[s.jenis_kode] || 0) + 1; });
    var out = { tahun: thn, bulanan: bulan, sertifikatYTD: serts.length, terverifikasi: serts.length ? Math.round(serts.filter(function (s) { return s.kode_verifikasi; }).length / serts.length * 100) : 100, perStatus: perStatus, perJenis: perJenis };
    if (CC.boleh(ctx.u, CC.R.KEU_LIHAT)) CC.marginJo({ dari: thn + '-01-01', sampai: thn + '-12-31' }).forEach(function (m) { var b = bulan[Number(String(m.tanggal).slice(5, 7)) - 1]; if (b) b.pendapatan += m.pendapatan; });
    return out;
  }
});

CC.daftar('laporan.templateList', { roles: CC.R.KANTOR, fn: function () { return { baris: CC.db().all('Template_Laporan').filter(CC.aktif).map(function (t) { return { id: t.id, nama: t.nama, sumber: t.sumber, konfigurasi: BS.json(t.konfigurasi, {}), pemilik: t.pemilik, diperbarui: t.diperbarui }; }) }; } });
CC.daftar('laporan.templateSimpan', {
  roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}; CC.wajib(d, [['nama', 'Nama template'], ['sumber', 'Sumber data']]);
    if (!CC.SUMBER[d.sumber]) throw CC.galat('VALIDATION', 'Sumber data tidak dikenal.');
    var baris = { nama: CC.teks(d.nama, 100), sumber: d.sumber, konfigurasi: JSON.stringify(d.konfigurasi || {}), pemilik: ctx.u.nama, aktif: 'Y', diperbarui: CC.sekarang() }, id = p.id;
    if (id && db.get('Template_Laporan', id)) db.update('Template_Laporan', id, baris); else { id = CC.id('TPL'); baris.id = id; baris.dibuat = CC.sekarang(); db.insert('Template_Laporan', [baris]); }
    CC.audit(ctx, 'SIMPAN', 'Template_Laporan', id, 'Template laporan: ' + baris.nama);
    return { id: id };
  }
});
CC.daftar('laporan.templateHapus', { roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) { if (CC.db().get('Template_Laporan', p.id)) CC.db().update('Template_Laporan', p.id, { aktif: 'N', diperbarui: CC.sekarang() }); CC.audit(ctx, 'HAPUS', 'Template_Laporan', p.id, 'Hapus template laporan'); return { id: p.id }; } });
CC.daftar('laporan.keDrive', {
  roles: CC.R.KANTOR, tulis: true, kunci: false, fn: function (ctx, p) {
    var r = CC.A['laporan.jalankan'].fn(ctx, p.konfigurasi || {});
    var url = CC.env.laporanKeSheet(CC.teks(p.judul || r.judul, 100) + ' — ' + CC.hariIni(), r.kolom, r.baris);
    CC.env.lock(function () { CC.audit(ctx, 'EKSPOR', 'Laporan', '', 'Simpan laporan ke Drive: ' + (p.judul || r.judul)); });
    return { url: url };
  }
});

CC.daftar('audit.list', {
  roles: CC.R.QC, fn: function (ctx, p) {
    var rows = CC.db().akhir('Log_Audit', Number(p.batas) || 300), q = BS.normal(p.cari);
    if (q) rows = rows.filter(function (r) { return BS.normal([r.email, r.aksi, r.objek, r.ringkas].join(' ')).indexOf(q) >= 0; });
    return { baris: rows.reverse().map(function (r) { return { id: r.id, waktu: r.waktu, email: r.email, peran: r.peran, aksi: r.aksi, objek: r.objek, id_objek: r.id_objek, ringkas: r.ringkas }; }) };
  }
});
});
