/* SALINAN OTOMATIS dari backend/Logika_Job.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Job.gs — Job Order, inspeksi digital per unit, bahan terpakai
 * (mengurangi stok otomatis), pengajuan review, dan pembentukan draf sertifikat:
 * ILR & HRU → 1 sertifikat per nomor seri; jenis lain → 1 sertifikat per kapal.
 * ========================================================================== */
var CC = CC || {};
/* Didaftarkan saat permintaan pertama (urutan berkas di Apps Script tidak berpengaruh). */
(CC._modul = CC._modul || []).push(function () {

CC.joBoleh = function (u, jo) {
  if (!jo) throw CC.galat('NOT_FOUND', 'Job Order tidak ditemukan.');
  if (u.peran === 'TEKNISI' && BS.csv(jo.teknisi).indexOf(u.id) < 0) throw CC.tolak('Job Order ini tidak ditugaskan kepada Anda.');
  return jo;
};
CC.unitJo = function (joId) { return CC.db().all('Detail_Inspeksi').filter(function (d) { return d.jo_id === joId && CC.aktif(d); }); };
CC.namaPengguna = function () { var m = {}; CC.db().all('Pengguna').forEach(function (u) { m[u.id] = u.nama; }); m.darurat = 'Akses Darurat'; return m; };
CC.ringkasJo = function (jo, ctx) {
  var db = CC.db(), kapal = db.get('Kapal', jo.kapal_id) || {}, klien = db.get('Klien', jo.klien_id || kapal.klien_id) || {}, nm = ctx.nama || (ctx.nama = CC.namaPengguna());
  var unit = ctx.unitPerJo ? (ctx.unitPerJo[jo.id] || []) : CC.unitJo(jo.id);
  return {
    id: jo.id, nomor: jo.nomor, tanggal: jo.tanggal, jadwal: jo.jadwal, lokasi: jo.lokasi, status: jo.status, catatan: jo.catatan,
    kapal_id: jo.kapal_id, kapal: kapal.nama || '-', imo: kapal.imo || '', gt: kapal.gt || '', klien_id: klien.id || '', klien: klien.nama || '',
    jenis_alat: BS.csv(jo.jenis_alat), teknisi: BS.csv(jo.teknisi), teknisi_nama: BS.csv(jo.teknisi).map(function (t) { return nm[t] || t; }),
    unit: unit.length, unit_selesai: unit.filter(function (d) { return d.hasil; }).length, unit_revisi: unit.filter(function (d) { return d.status === 'REVISI'; }).length,
    penawaran_id: jo.penawaran_id, invoice_id: jo.invoice_id, dibuat: jo.dibuat, diperbarui: jo.diperbarui
  };
};

CC.daftar('job.list', {
  roles: CC.R.SEMUA, fn: function (ctx, p) {
    var db = CC.db(), u = ctx.u, q = BS.normal(p.cari), per = {};
    db.all('Detail_Inspeksi').forEach(function (d) { if (CC.aktif(d)) (per[d.jo_id] = per[d.jo_id] || []).push(d); });
    ctx.unitPerJo = per;
    var rows = db.all('Job_Order').filter(function (j) {
      if (u.peran === 'TEKNISI' && BS.csv(j.teknisi).indexOf(u.id) < 0) return false;
      if (p.status === 'AKTIF') return ['TERBIT', 'BATAL'].indexOf(j.status) < 0;
      if (p.status) return j.status === p.status;
      return p.semua ? true : j.status !== 'BATAL';
    }).map(function (j) { return CC.ringkasJo(j, ctx); });
    if (q) rows = rows.filter(function (r) { return BS.normal([r.nomor, r.kapal, r.imo, r.klien, r.jenis_alat.join(' ')].join(' ')).indexOf(q) >= 0; });
    rows.sort(function (a, b) { return String(b.dibuat || b.tanggal).localeCompare(String(a.dibuat || a.tanggal)); });
    return { baris: rows.slice(0, Number(p.batas) || 400), total: rows.length };
  }
});

CC.detailUnit = function (units) {
  var db = CC.db(), pakai = {};
  db.all('Bahan_Terpakai').forEach(function (r) { if (r.status === 'AKTIF') (pakai[r.detail_id] = pakai[r.detail_id] || []).push({ id: r.id, bahan_id: r.bahan_id, jumlah: BS.angka(r.jumlah), minus: r.minus || '' }); });
  return CC.gabungKustom('Detail_Inspeksi', units).map(function (d) { d.foto = BS.json(d.foto, []); d.bahan = pakai[d.id] || []; return d; });
};

CC.daftar('job.detail', {
  roles: CC.R.SEMUA, fn: function (ctx, p) {
    var db = CC.db(), jo = CC.joBoleh(ctx.u, db.get('Job_Order', p.id));
    var ringkas = CC.ringkasJo(jo, ctx), kapal = db.get('Kapal', jo.kapal_id) || {};
    var units = CC.detailUnit(CC.unitJo(jo.id)).sort(function (a, b) { return String(a.dibuat).localeCompare(String(b.dibuat)); });
    var serts = db.all('Sertifikat').filter(function (s) { return s.jo_id === jo.id && s.status !== 'BATAL'; }).map(function (s) {
      return { id: s.id, nomor: s.nomor, jenis_kode: s.jenis_kode, level: s.level, nomor_seri: s.nomor_seri, status: s.status, catatan_qc: s.catatan_qc, detail_ids: BS.json(s.detail_ids, []), tanggal_terbit: s.tanggal_terbit, file_url: s.file_url };
    });
    return { jo: ringkas, kapal: CC.gabungKustom('Kapal', [kapal])[0], unit: units, sertifikat: serts, bisaUbah: CC.joBisaDiubah(ctx.u, jo) };
  }
});

CC.joBisaDiubah = function (u, jo) {
  if (['DRAFT', 'INSPEKSI', 'REVISI'].indexOf(jo.status) >= 0) return CC.boleh(u, CC.R.LAPANGAN);
  if (jo.status === 'MENUNGGU_REVIEW') return CC.boleh(u, CC.R.QC);
  return false;
};

CC.daftar('job.simpan', {
  roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, id = p.id || d.id, lama = id ? db.get('Job_Order', id) : null;
    if (id && !lama) throw CC.galat('NOT_FOUND', 'Job Order tidak ditemukan.');
    if (lama && ['TERBIT', 'BATAL'].indexOf(lama.status) >= 0) throw CC.galat('VALIDATION', 'Job Order yang sudah ' + CC.STATUS_JO[lama.status] + ' tidak dapat diubah.');
    var isi = CC.pisahIsian('job_order', d, CC.SKEMA.Job_Order, { lama: lama });
    var u = isi.utama, kapal = db.get('Kapal', u.kapal_id || (lama || {}).kapal_id);
    if (!kapal) throw CC.galat('VALIDATION', 'Kapal tidak ditemukan.', { kapal_id: 'Pilih kapal dari daftar.' });
    var jenis = BS.csv(u.jenis_alat !== undefined ? u.jenis_alat : lama.jenis_alat), adaJenis = CC.peta(CC.db().all('Jenis_Alat'));
    jenis.forEach(function (k) { if (!adaJenis[k]) throw CC.galat('VALIDATION', 'Jenis alat ' + k + ' tidak dikenal.'); });
    if (lama) {
      var dipakai = {}; CC.unitJo(id).forEach(function (x) { dipakai[x.jenis_kode] = 1; });
      Object.keys(dipakai).forEach(function (k) { if (jenis.indexOf(k) < 0) throw CC.galat('VALIDATION', 'Jenis ' + k + ' sudah punya data inspeksi, tidak bisa dihapus dari Job Order.'); });
    }
    var tek = BS.csv(u.teknisi !== undefined ? u.teknisi : lama.teknisi), pg = CC.peta(db.all('Pengguna'));
    tek.forEach(function (t) { if (!pg[t]) throw CC.galat('VALIDATION', 'Teknisi tidak ditemukan.', { teknisi: 'Pilih teknisi dari daftar.' }); });
    u.klien_id = kapal.klien_id; u.diperbarui = CC.sekarang();
    if (lama) db.update('Job_Order', id, u);
    else {
      id = CC.id('JO'); u.id = id; u.nomor = CC.nomorBaru('JO', CC.hariIni()); u.tanggal = CC.hariIni(); u.status = 'DRAFT'; u.dibuat = CC.sekarang(); u.oleh = ctx.u.id;
      if (p.penawaran_id) u.penawaran_id = p.penawaran_id;
      db.insert('Job_Order', [u]);
    }
    CC.kustomSimpan('Job_Order', id, isi.kustom);
    CC.audit(ctx, lama ? 'UBAH' : 'TAMBAH', 'Job_Order', id, 'Job Order ' + (u.nomor || lama.nomor) + ' — ' + kapal.nama);
    return { id: id, nomor: (db.get('Job_Order', id) || {}).nomor };
  }
});

CC.daftar('job.batal', {
  roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), jo = db.get('Job_Order', p.id);
    if (!jo) throw CC.galat('NOT_FOUND', 'Job Order tidak ditemukan.');
    CC.wajib(p, [['alasan', 'Alasan pembatalan']]);
    if (db.all('Sertifikat').some(function (s) { return s.jo_id === jo.id && s.status === 'TERBIT'; })) throw CC.galat('VALIDATION', 'Job Order ini sudah punya sertifikat terbit. Cabut sertifikatnya dulu.');
    db.all('Bahan_Terpakai').forEach(function (r) { if (r.jo_id === jo.id && r.status === 'AKTIF') db.update('Bahan_Terpakai', r.id, { status: 'DIBATALKAN', dibatalkan_pada: CC.hariIni(), catatan: 'Job Order dibatalkan' }); });
    db.all('Sertifikat').forEach(function (s) { if (s.jo_id === jo.id && s.status !== 'BATAL') db.update('Sertifikat', s.id, { status: 'BATAL', diperbarui: CC.sekarang() }); });
    db.update('Job_Order', jo.id, { status: 'BATAL', catatan: CC.teks((jo.catatan ? jo.catatan + '\n' : '') + 'Dibatalkan: ' + p.alasan, 2000), diperbarui: CC.sekarang() });
    CC.audit(ctx, 'BATAL', 'Job_Order', jo.id, 'Batalkan ' + jo.nomor + ': ' + p.alasan);
    return { id: jo.id, status: 'BATAL' };
  }
});

/* Simpan banyak unit sekaligus (1 panggilan untuk tombol "Simpan Draf"). */
CC.daftar('inspeksi.simpan', {
  roles: CC.R.LAPANGAN, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), jo = CC.joBoleh(ctx.u, db.get('Job_Order', p.jo_id));
    if (!CC.joBisaDiubah(ctx.u, jo)) throw CC.galat('VALIDATION', 'Job Order berstatus ' + CC.STATUS_JO[jo.status] + ' tidak dapat diubah' + (jo.status === 'MENUNGGU_REVIEW' ? ' (sedang direview QC).' : '.'));
    var jenisJo = BS.csv(jo.jenis_alat), lvl = CC.peta(db.all('Jenis_Alat')), kolom = CC.SKEMA.Detail_Inspeksi, petaId = {}, peringatan = [], ubahBahan = {};
    var semua = CC.unitJo(jo.id), seri = {};
    semua.forEach(function (d) { if (d.nomor_seri) seri[d.jenis_kode + '|' + String(d.nomor_seri).toUpperCase()] = d.id; });
    (p.hapus || []).forEach(function (idH) {
      var d = db.get('Detail_Inspeksi', idH);
      if (!d || d.jo_id !== jo.id) return;
      if (d.status === 'DISETUJUI') throw CC.galat('VALIDATION', 'Unit yang sudah disetujui QC tidak bisa dihapus.');
      db.update('Detail_Inspeksi', idH, { aktif: 'N', diperbarui: CC.sekarang() });
      CC.aturBahanUnit(ctx, jo, d.id, [], ubahBahan);
      if (d.nomor_seri) delete seri[d.jenis_kode + '|' + String(d.nomor_seri).toUpperCase()];
    });
    (p.unit || []).forEach(function (x, i) {
      var jk = x.jenis_kode, idU = x.id, lama = idU ? db.get('Detail_Inspeksi', idU) : null;
      if (jenisJo.indexOf(jk) < 0) throw CC.galat('VALIDATION', 'Jenis ' + jk + ' tidak termasuk dalam Job Order ini.');
      if (idU && (!lama || lama.jo_id !== jo.id)) throw CC.galat('NOT_FOUND', 'Unit inspeksi tidak ditemukan.');
      var isi = CC.pisahIsian('inspeksi_' + jk, x, kolom, { tanpaWajib: true }), u = isi.utama;
      if (u.nomor_seri) {
        u.nomor_seri = String(u.nomor_seri).toUpperCase().trim();
        var kunci = jk + '|' + u.nomor_seri;
        if (seri[kunci] && seri[kunci] !== idU) throw CC.galat('VALIDATION', 'Nomor seri ' + u.nomor_seri + ' (' + jk + ') sudah ada di Job Order ini.', { nomor_seri: 'Nomor seri ganda.' });
        seri[kunci] = idU || ('baru' + i);
      }
      u.diperbarui = CC.sekarang();
      if (lama) {
        if (lama.status === 'DISETUJUI' && !CC.boleh(ctx.u, CC.R.QC)) throw CC.galat('VALIDATION', 'Unit yang sudah disetujui QC tidak bisa diubah.');
        if (['REVISI', 'DIAJUKAN'].indexOf(lama.status) >= 0 && jo.status !== 'MENUNGGU_REVIEW') u.status = 'DRAFT';
        db.update('Detail_Inspeksi', idU, u);
      } else {
        idU = CC.id('UNT'); Object.assign(u, { id: idU, jo_id: jo.id, jenis_kode: jk, status: 'DRAFT', teknisi: ctx.u.id, aktif: 'Y', dibuat: CC.sekarang() });
        if (!u.tanggal_inspeksi) u.tanggal_inspeksi = CC.hariIni();
        db.insert('Detail_Inspeksi', [u]);
        if (u.nomor_seri) seri[jk + '|' + u.nomor_seri] = idU;
      }
      if (x._tmp) petaId[x._tmp] = idU;
      CC.kustomSimpan('Detail_Inspeksi', idU, isi.kustom);
      if (Array.isArray(x.bahan)) CC.aturBahanUnit(ctx, jo, idU, x.bahan, ubahBahan, p.setujuMinus);
    });
    if (jo.status === 'DRAFT') db.update('Job_Order', jo.id, { status: 'INSPEKSI', diperbarui: CC.sekarang() });
    // peringatan stok minus & stok menipis
    var st = CC.stokSemua(), bahan = CC.peta(db.all('Bahan'));
    Object.keys(ubahBahan).forEach(function (bid) {
      var s = (st[bid] || { sisa: 0 }).sisa, b = bahan[bid] || {};
      if (s < 0) peringatan.push('Stok ' + (b.nama || bid) + ' menjadi ' + s + ' ' + (b.satuan || '') + '. ' + (CC.boleh(ctx.u, CC.R.QC) ? 'Pemakaian minus sudah Anda setujui.' : 'Perlu persetujuan Direktur/QC sebelum diajukan.'));
      else if (s < (Number(b.stok_minimum) || 0)) CC.notifStokMenipis(b, s);
    });
    CC.audit(ctx, 'SIMPAN', 'Detail_Inspeksi', jo.id, 'Inspeksi ' + jo.nomor + ': ' + (p.unit || []).length + ' unit disimpan' + ((p.hapus || []).length ? ', ' + p.hapus.length + ' dihapus' : ''));
    return { jo_id: jo.id, petaId: petaId, peringatan: peringatan };
  }
});

/* Sinkronkan bahan terpakai satu unit: baris lama dibatalkan, baris baru dicatat (riwayat tetap utuh). */
CC.aturBahanUnit = function (ctx, jo, detailId, daftar, ubah, setujuMinus) {
  var db = CC.db(), lama = {}, baru = {}, rowsLama = {};
  db.all('Bahan_Terpakai').forEach(function (r) { if (r.detail_id === detailId && r.status === 'AKTIF') { lama[r.bahan_id] = (lama[r.bahan_id] || 0) + BS.angka(r.jumlah); (rowsLama[r.bahan_id] = rowsLama[r.bahan_id] || []).push(r); } });
  (daftar || []).forEach(function (b) { var q = BS.angka(b.jumlah); if (b.bahan_id && q > 0) baru[b.bahan_id] = (baru[b.bahan_id] || 0) + q; });
  var kunci = {}; Object.keys(lama).concat(Object.keys(baru)).forEach(function (k) { kunci[k] = 1; });
  var stok = null, qc = CC.boleh(ctx.u, CC.R.QC);
  Object.keys(kunci).forEach(function (bid) {
    if ((lama[bid] || 0) === (baru[bid] || 0)) return;
    if (!db.get('Bahan', bid)) throw CC.galat('VALIDATION', 'Bahan tidak ditemukan di stok workshop.');
    (rowsLama[bid] || []).forEach(function (r) { db.update('Bahan_Terpakai', r.id, { status: 'DIBATALKAN', dibatalkan_pada: CC.hariIni() }); });
    ubah[bid] = 1;
    if (baru[bid]) {
      stok = CC.stokSemua();
      var sisa = (stok[bid] || { sisa: 0 }).sisa - baru[bid], minus = '', oleh = '';
      if (sisa < 0) { minus = qc && setujuMinus !== false ? 'DISETUJUI' : 'MENUNGGU'; oleh = minus === 'DISETUJUI' ? ctx.u.nama : ''; }
      db.insert('Bahan_Terpakai', [{ id: CC.id('BTP'), tanggal: CC.hariIni(), bahan_id: bid, jumlah: baru[bid], detail_id: detailId, jo_id: jo.id, teknisi: ctx.u.id, status: 'AKTIF', minus: minus, minus_oleh: oleh, catatan: '', dibuat: CC.sekarang() }]);
    }
  });
};

CC.notifStokMenipis = function (b, sisa) {
  if (CC.p('NOTIF_STOK', 'Y') !== 'Y' || !b || !b.id) return;
  if (CC.env.sekali && !CC.env.sekali('stok_' + b.id + '_' + CC.hariIni(), 86400)) return;
  CC.antreEmail(CC.emailPeran(['ADMIN']), 'Stok menipis: ' + b.nama, 'Stok ' + b.nama + ' tersisa ' + sisa + ' ' + (b.satuan || '') + ' (minimum ' + (b.stok_minimum || 0) + '). Silakan catat bahan masuk di menu Stok Workshop.');
};

CC.kunciSertifikat = function (s) { return s.level === 'SERI' ? s.jenis_kode + '|' + String(s.nomor_seri).toUpperCase() : s.jenis_kode + '|' + s.kapal_id; };
CC.sertifikatAktif = function (jenis, level, kapalId, nomorSeri, kecuali, tanggal) {
  var k = CC.kunciSertifikat({ level: level, jenis_kode: jenis, kapal_id: kapalId, nomor_seri: nomorSeri }), hari = tanggal || CC.hariIni();
  return CC.db().all('Sertifikat').filter(function (s) { return s.id !== kecuali && s.status === 'TERBIT' && s.tanggal_berikut >= hari && CC.kunciSertifikat(s) === k; })[0] || null;
};

CC.daftar('job.ajukan', {
  roles: CC.R.LAPANGAN, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), jo = CC.joBoleh(ctx.u, db.get('Job_Order', p.id)), jenisJo = BS.csv(jo.jenis_alat), lvl = CC.peta(db.all('Jenis_Alat'));
    if (['DRAFT', 'INSPEKSI', 'REVISI'].indexOf(jo.status) < 0) throw CC.galat('VALIDATION', 'Job Order berstatus ' + CC.STATUS_JO[jo.status] + ' tidak dapat diajukan.');
    var units = CC.gabungKustom('Detail_Inspeksi', CC.unitJo(jo.id)), galat = [], peringatan = [];
    if (!units.length) throw CC.galat('VALIDATION', 'Belum ada unit yang diinspeksi.');
    jenisJo.forEach(function (k) { if (!units.some(function (x) { return x.jenis_kode === k; })) galat.push(k + ': belum ada unit.'); });
    units.forEach(function (x) {
      try { CC.pisahIsian('inspeksi_' + x.jenis_kode, {}, CC.SKEMA.Detail_Inspeksi, { lama: x }); }
      catch (e) { galat.push(x.jenis_kode + (x.nomor_seri ? ' SN ' + x.nomor_seri : '') + ': ' + Object.keys(e.fields || {}).map(function (f) { return e.fields[f].replace(' wajib diisi.', ''); }).join(', ') + ' belum diisi.'); }
    });
    if (db.all('Bahan_Terpakai').some(function (r) { return r.jo_id === jo.id && r.status === 'AKTIF' && r.minus === 'MENUNGGU'; })) galat.push('Ada pemakaian bahan yang membuat stok minus dan menunggu persetujuan Direktur/QC.');
    if (galat.length) throw CC.galat('VALIDATION', 'Belum bisa diajukan:\n• ' + galat.join('\n• '));

    // bentuk grup sertifikat dari unit yang lulus
    var grup = {}, urut = [];
    units.forEach(function (x) {
      if (x.hasil !== 'LULUS') return;
      var j = lvl[x.jenis_kode] || {}, level = j.level_terbit === 'SERI' ? 'SERI' : 'KAPAL';
      var k = level === 'SERI' ? 'SERI|' + x.id : 'KAPAL|' + x.jenis_kode;
      if (!grup[k]) { grup[k] = { level: level, jenis: x.jenis_kode, unit: [], nomor_seri: level === 'SERI' ? x.nomor_seri : '' }; urut.push(k); }
      grup[k].unit.push(x.id);
    });
    var lamaS = db.all('Sertifikat').filter(function (s) { return s.jo_id === jo.id && ['MENUNGGU', 'REVISI', 'DISETUJUI'].indexOf(s.status) >= 0; }), pakai = {};
    function cariLama(g) { return lamaS.filter(function (s) { return !pakai[s.id] && s.jenis_kode === g.jenis && s.level === g.level && (g.level === 'KAPAL' || BS.json(s.detail_ids, [])[0] === g.unit[0]); })[0]; }
    urut.forEach(function (k) {
      var g = grup[k], s = cariLama(g), baris = { jenis_kode: g.jenis, level: g.level, kapal_id: jo.kapal_id, jo_id: jo.id, detail_ids: JSON.stringify(g.unit), nomor_seri: g.nomor_seri, jumlah_unit: g.unit.length, status: 'MENUNGGU', catatan_qc: '', diperbarui: CC.sekarang() };
      var aktif = CC.sertifikatAktif(g.jenis, g.level, jo.kapal_id, g.nomor_seri);
      if (aktif) peringatan.push(g.jenis + (g.nomor_seri ? ' SN ' + g.nomor_seri : ' kapal ini') + ' masih punya sertifikat aktif ' + aktif.nomor + ' s.d. ' + BS.tglIndo(aktif.tanggal_berikut) + '. Cabut dulu sebelum menerbitkan yang baru.');
      if (s) { pakai[s.id] = 1; db.update('Sertifikat', s.id, baris); g.sid = s.id; }
      else { g.sid = CC.id('SRT'); baris.id = g.sid; baris.dibuat = CC.sekarang(); baris.cetak_ke = 0; db.insert('Sertifikat', [baris]); }
    });
    lamaS.forEach(function (s) { if (!pakai[s.id]) db.update('Sertifikat', s.id, { status: 'BATAL', diperbarui: CC.sekarang() }); });
    var sidUnit = {}; urut.forEach(function (k) { grup[k].unit.forEach(function (uid) { sidUnit[uid] = grup[k].sid; }); });
    units.forEach(function (x) { db.update('Detail_Inspeksi', x.id, { status: 'DIAJUKAN', catatan_qc: '', sertifikat_id: sidUnit[x.id] || '', diperbarui: CC.sekarang() }); });
    db.update('Job_Order', jo.id, { status: 'MENUNGGU_REVIEW', diperbarui: CC.sekarang() });
    if (CC.p('NOTIF_REVIEW', 'Y') === 'Y') {
      var kapal = db.get('Kapal', jo.kapal_id) || {};
      CC.antreEmail(CC.emailPeran(['DIREKTUR']), 'Menunggu review: ' + jo.nomor + ' — ' + kapal.nama, jo.nomor + ' (' + kapal.nama + ') diajukan oleh ' + ctx.u.nama + ' dengan ' + units.length + ' unit dan ' + urut.length + ' draf sertifikat. Buka menu Review & Approval untuk memeriksa.');
    }
    CC.audit(ctx, 'AJUKAN', 'Job_Order', jo.id, 'Ajukan review ' + jo.nomor + ' (' + urut.length + ' draf sertifikat)');
    return { id: jo.id, status: 'MENUNGGU_REVIEW', sertifikat: urut.length, peringatan: peringatan };
  }
});
});
