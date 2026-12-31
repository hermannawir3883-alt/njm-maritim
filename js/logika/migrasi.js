/* SALINAN OTOMATIS dari backend/Logika_Migrasi.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Migrasi.gs — impor/sinkron data dari spreadsheet lama (mis. aplikasi
 * "Data Digital Perusahaan") TANPA menyentuh spreadsheet lama:
 * baca berdasarkan nama header, upsert idempoten per kunci alami, pindai dulu
 * (dry-run), lalu jalankan. Aman diulang (delta-sync sebelum cutover).
 * ========================================================================== */
var CC = CC || {};
(CC._modul = CC._modul || []).push(function () {

CC.TARGET_MIGRASI = {
  Klien: { awalan: 'KLN', kunci: 'nama' },
  Kapal: { awalan: 'KPL', kunci: 'imo,nama', relasi: { klien_id: 'Klien' } },
  Instansi: { awalan: 'INS', kunci: 'nama' },
  Bahan: { awalan: 'BHN', kunci: 'kode,nama' },
  Pengguna: { awalan: 'USR', kunci: 'email' },
  Sertifikat: { awalan: 'SRT', kunci: 'nomor', relasi: { kapal_id: 'Kapal' } },
  Bahan_Masuk: { awalan: 'BMS', kunci: '', relasi: { bahan_id: 'Bahan' } }
};
CC.SINONIM = { nama: ['name', 'nama_kapal', 'nama_perusahaan', 'nama_klien', 'nama_bahan', 'vessel', 'vessel_name', 'ship'], imo: ['imo_number', 'no_imo', 'imo_no'], gt: ['gross_tonnage', 'grt'], bendera: ['flag'], call_sign: ['callsign', 'tanda_panggilan'], klien_id: ['klien', 'perusahaan', 'owner', 'pemilik', 'company'], hp: ['telepon', 'no_hp', 'wa', 'whatsapp', 'phone'], email: ['mail', 'e_mail'], alamat: ['address'], nomor: ['no_sertifikat', 'nomor_sertifikat', 'certificate_no', 'cert_no'], jenis_kode: ['jenis', 'jenis_alat', 'equipment', 'tipe_alat'], nomor_seri: ['serial', 'serial_number', 'sn', 'no_seri'], tanggal_terbit: ['tanggal', 'issue_date', 'tgl_terbit', 'tanggal_sertifikat'], tanggal_berikut: ['expired', 'expiry', 'berlaku_sampai', 'jatuh_tempo', 'next_inspection'], kapal_id: ['kapal', 'nama_kapal', 'vessel'], satuan: ['unit', 'uom'], stok_minimum: ['minimum', 'min_stok', 'stok_min'], bahan_id: ['bahan', 'nama_bahan', 'material'], jumlah: ['qty', 'kuantitas', 'stok', 'quantity'], harga_beli: ['harga', 'price'], peran: ['role', 'level'] };

CC.sarankanPeta = function (target, header) {
  var kol = CC.kolomTabel(target).filter(function (k) { return ['id', 'dibuat', 'diperbarui'].indexOf(k) < 0; }), hn = header.map(function (h) { return { asli: h, n: BS.normal(h) }; }), peta = {};
  kol.forEach(function (k) {
    var calon = [k].concat(CC.SINONIM[k] || []).map(BS.normal), cocok = hn.filter(function (h) { return calon.indexOf(h.n) >= 0; })[0];
    if (cocok) peta[k] = cocok.asli;
  });
  return peta;
};

CC.daftar('migrasi.pindai', {
  roles: CC.R.SA, tulis: true, kunci: false, fn: function (ctx, p) {
    if (!CC.env.migrasi) throw CC.galat('VALIDATION', 'Migrasi hanya tersedia di server Google Apps Script.');
    var info = CC.env.migrasi.info(p.sumber), target = Object.keys(CC.TARGET_MIGRASI).concat(CC.jenisAlat(true).map(function (j) { return 'Katalog_' + j.kode; }));
    info.sheets.forEach(function (s) {
      var skor = target.map(function (t) { return { t: t, n: Object.keys(CC.sarankanPeta(t, s.header)).length }; }).sort(function (a, b) { return b.n - a.n; })[0];
      s.saranTarget = skor && skor.n >= 2 ? skor.t : ''; s.saranPeta = s.saranTarget ? CC.sarankanPeta(s.saranTarget, s.header) : {};
    });
    return { sumber: info, target: target.map(function (t) { return { nama: t, kolom: CC.kolomTabel(t).filter(function (k) { return ['id', 'dibuat', 'diperbarui'].indexOf(k) < 0; }), kunci: (CC.TARGET_MIGRASI[t] || { kunci: 'kode' }).kunci }; }) };
  }
});

CC.normalMigrasi = function (target, k, v) {
  if (v instanceof Date) return /tanggal|jadwal|tgl/.test(k) ? BS.iso(v) : CC.env.format(v, 'yyyy-MM-dd HH:mm');
  if (v === null || v === undefined) return '';
  v = String(v).trim();
  if (k === 'email') return v.toLowerCase();
  if (k === 'imo') return v.replace(/\D/g, '');
  if (k === 'hp') { var d = v.replace(/\D/g, ''); if (d.indexOf('62') === 0) d = '0' + d.slice(2); return d; }
  if (/^(tanggal|jadwal)/.test(k)) { var m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); return m ? m[3] + '-' + BS.pad(m[2]) + '-' + BS.pad(m[1]) : (BS.iso(v) || v); }
  if (['jumlah', 'harga_beli', 'stok_minimum', 'gt', 'harga_dasar'].indexOf(k) >= 0) return BS.angka(v);
  if (k === 'jenis_kode' || k === 'peran') return v.toUpperCase().replace(/\s+/g, '');
  return v;
};
CC.cariRelasi = function (tabel, v, cache) {
  if (!v) return '';
  var db = CC.db(); if (db.get(tabel, v)) return v;
  var idx = cache[tabel]; if (!idx) { idx = cache[tabel] = {}; db.all(tabel).forEach(function (r) { [r.nama, r.imo, r.kode, r.email].forEach(function (x) { if (x) idx[BS.normal(x)] = r.id; }); }); }
  return idx[BS.normal(v)] || '';
};

CC.daftar('migrasi.jalankan', {
  roles: CC.R.SA, tulis: true, kunci: false, fn: function (ctx, p) {
    if (!CC.env.migrasi) throw CC.galat('VALIDATION', 'Migrasi hanya tersedia di server Google Apps Script.');
    var r = p.rencana || {}, target = r.target, cfg = CC.TARGET_MIGRASI[target] || (/^Katalog_/.test(target) ? { awalan: 'KTL', kunci: 'kode' } : null);
    if (!cfg) throw CC.galat('VALIDATION', 'Tabel tujuan tidak didukung untuk migrasi.');
    var peta = r.peta || {}, kunci = r.kunci || cfg.kunci, kolom = CC.kolomTabel(target), mulai = Number(p.mulai) || 0, BATAS = 3000;
    var sumber = CC.env.migrasi.baca(r.sumber_id, r.sumber_sheet), potong = sumber.slice(mulai, mulai + BATAS);
    var jalan = function () {
      var db = CC.db(), idx = {}, cache = {}, hasil = { ditambah: 0, diperbarui: 0, dilewati: 0, galat: [], contoh: [] }, dilihat = {};
      var daftarKunci = BS.csv(kunci);
      function kunciBaris(o) { for (var z = 0; z < daftarKunci.length; z++) { var v = BS.normal(o[daftarKunci[z]]); if (v) return daftarKunci[z] + ':' + v; } return ''; }
      if (daftarKunci.length) db.all(target).forEach(function (x) { daftarKunci.forEach(function (c) { var v = BS.normal(x[c]); if (v) idx[c + ':' + v] = x.id; }); });
      var upd = r.update_kolom && r.update_kolom.length ? r.update_kolom : Object.keys(peta).filter(function (k) { return BS.csv(kunci).indexOf(k) < 0; });
      potong.forEach(function (src, i) {
        var o = {};
        Object.keys(peta).forEach(function (t) { if (peta[t] && kolom.indexOf(t) >= 0) o[t] = CC.normalMigrasi(target, t, src[peta[t]]); });
        Object.keys(r.nilaiTetap || {}).forEach(function (t) { if (kolom.indexOf(t) >= 0 && CC.kosong(o[t])) o[t] = r.nilaiTetap[t]; });
        Object.keys(cfg.relasi || {}).forEach(function (t) { if (o[t]) { var idR = CC.cariRelasi(cfg.relasi[t], o[t], cache); if (!idR) { hasil.galat.push('Baris ' + (mulai + i + 2) + ': ' + cfg.relasi[t] + ' "' + o[t] + '" tidak ditemukan.'); o[t] = ''; } else o[t] = idR; } });
        if (target === 'Sertifikat') {
          var j = db.get('Jenis_Alat', o.jenis_kode); if (!j) { hasil.dilewati++; hasil.galat.push('Baris ' + (mulai + i + 2) + ': jenis alat "' + o.jenis_kode + '" tidak dikenal.'); return; }
          o.level = j.level_terbit; if (!o.tanggal_berikut && o.tanggal_terbit) o.tanggal_berikut = BS.tambahTahunKurangSehari(o.tanggal_terbit);
          if (!o.status) o.status = 'TERBIT'; if (!o.jumlah_unit) o.jumlah_unit = 1;
        }
        if (target === 'Pengguna' && !CC.PERAN[o.peran]) o.peran = 'TEKNISI';
        var k = daftarKunci.length ? kunciBaris(o) : BS.normal([o.tanggal, o.bahan_id, o.jumlah, o.nomor_nota].join('|'));
        if (!k || dilihat[k]) { hasil.dilewati++; return; } dilihat[k] = 1;
        if (target === 'Bahan_Masuk' && !o.bahan_id) { hasil.dilewati++; return; }
        var idAda = idx[k];
        if (!daftarKunci.length && target === 'Bahan_Masuk') idAda = db.all('Bahan_Masuk').filter(function (x) { return BS.normal([x.tanggal, x.bahan_id, x.jumlah, x.nomor_nota].join('|')) === k; }).map(function (x) { return x.id; })[0];
        if (idAda) {
          var lama = db.get(target, idAda), patch = {};
          upd.forEach(function (f) { if (o[f] !== undefined && o[f] !== '' && String(lama[f]) !== String(o[f])) patch[f] = o[f]; });
          if (Object.keys(patch).length) { if (!p.dryRun) db.update(target, idAda, patch); hasil.diperbarui++; if (hasil.contoh.length < 8) hasil.contoh.push({ aksi: 'ubah', kunci: k, data: patch }); }
          else hasil.dilewati++;
        } else {
          var baru = Object.assign({}, o, { id: CC.id(cfg.awalan) });
          if (kolom.indexOf('aktif') >= 0 && !baru.aktif) baru.aktif = 'Y';
          if (kolom.indexOf('dibuat') >= 0) baru.dibuat = CC.sekarang();
          if (target === 'Sertifikat') { baru.kode_verifikasi = CC.env.kodeVerifikasi(); baru.diterbitkan_oleh = 'Migrasi'; baru.disetujui_oleh = baru.disetujui_oleh || 'Migrasi'; }
          if (target === 'Bahan_Masuk') { baru.pencatat = 'Migrasi'; if (!baru.tanggal) baru.tanggal = CC.hariIni(); }
          if (!p.dryRun) db.insert(target, [baru]);
          daftarKunci.forEach(function (c) { var v = BS.normal(baru[c]); if (v) idx[c + ':' + v] = baru.id; });
          hasil.ditambah++; if (hasil.contoh.length < 8) hasil.contoh.push({ aksi: 'tambah', kunci: k, data: o });
        }
      });
      hasil.galat = hasil.galat.slice(0, 30);
      if (!p.dryRun) CC.audit(ctx, 'MIGRASI', target, r.sumber_sheet, 'Migrasi ' + r.sumber_sheet + ' → ' + target + ': +' + hasil.ditambah + ' / ~' + hasil.diperbarui + ' / =' + hasil.dilewati);
      return hasil;
    };
    var h = p.dryRun ? jalan() : CC.env.lock(jalan);
    h.totalSumber = sumber.length; h.mulai = mulai; h.sisa = Math.max(0, sumber.length - mulai - BATAS); h.dryRun = !!p.dryRun;
    return h;
  }
});

CC.daftar('migrasi.rencanaList', { roles: CC.R.SA, fn: function () { return { baris: CC.db().all('Migrasi_Rencana').map(function (r) { return Object.assign({}, r, { peta: BS.json(r.peta, {}), update_kolom: BS.csv(r.update_kolom), hasil: BS.json(r.hasil, null) }); }) }; } });
CC.daftar('migrasi.rencanaSimpan', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, id = p.id;
    var baris = { nama: CC.teks(d.nama || (d.sumber_sheet + ' → ' + d.target), 100), sumber_id: CC.teks(d.sumber_id, 120), sumber_sheet: CC.teks(d.sumber_sheet, 100), target: CC.teks(d.target, 60), kunci: CC.teks(d.kunci, 40), peta: JSON.stringify(d.peta || {}), update_kolom: (d.update_kolom || []).join(','), terakhir: d.hasil ? CC.sekarang() : '', hasil: d.hasil ? JSON.stringify(d.hasil) : '' };
    if (id && db.get('Migrasi_Rencana', id)) db.update('Migrasi_Rencana', id, baris); else { id = CC.id('MIG'); baris.id = id; baris.dibuat = CC.sekarang(); db.insert('Migrasi_Rencana', [baris]); }
    return { id: id };
  }
});
});
