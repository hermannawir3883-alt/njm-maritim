/* hal-job.js — Job Order & Inspeksi: daftar, buat/ubah JO, lembar kerja inspeksi per unit
 * (ILR/HRU per nomor seri, jenis lain per kapal), bahan terpakai, simpan draf, ajukan review. */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  var FILTER = [['AKTIF', 'Semua Aktif'], ['DRAFT', 'Draft'], ['INSPEKSI', 'Inspeksi'], ['MENUNGGU_REVIEW', 'Menunggu Review'], ['REVISI', 'Revisi'], ['DISETUJUI', 'Disetujui'], ['TERBIT', 'Terbit']];

  function formJo(jo, kapal) {
    var def = Sesi.form('job_order');
    var l = UI.laci({ judul: jo && jo.id ? 'Ubah Job Order ' + jo.nomor : 'Buat Job Order', isi: '<form data-form-jo novalidate>' + Form.render(def, jo || {}, { awalan: 'jo', data: { kapal: kapal } }) + '</form>', kaki: '<button class="tbl hantu" data-tutup>Batal</button><button class="tbl" data-simpan>' + ik('save') + 'Simpan</button>' });
    Form.pasang(l.el);
    l.el.querySelector('[data-simpan]').onclick = function (e) {
      var f = l.el.querySelector('[data-form-jo]'), nilai = Form.ambil(f, def); if (!Form.validasi(f, def, nilai)) return;
      UI.sibuk(e.currentTarget, T('job.simpan', { id: jo && jo.id, data: nilai })).then(function (r) { l.tutup(); UI.toast('Job Order ' + r.nomor + ' disimpan.', 'sukses'); Router.ke('job/' + r.id); }, function (er) { UI.galat(er, f); });
    };
    return l;
  }
  w.HalJob = { formJo: formJo };

  /* ---------------------------------------------------------------- daftar */
  function renderDaftar(ctx) {
    var st = ctx.st, q = ctx.q, tek = Sesi.peran() === 'TEKNISI';
    if (q.status) st.status = q.status; st.status = st.status || 'AKTIF'; if (q.jenis !== undefined) st.jenis = q.jenis;
    var perlu = [Q('job.list', {})]; if (q.baru && Sesi.boleh(R.KANTOR)) perlu.push(Q('master.list', { entitas: 'Kapal' }));
    return Promise.all(perlu).then(function (h) {
      if (ctx.basi()) return;
      var semua = h[0].baris, cocok = function (j) { return (st.status === 'AKTIF' ? ['TERBIT', 'BATAL'].indexOf(j.status) < 0 : j.status === st.status) && (!st.jenis || j.jenis_alat.indexOf(st.jenis) >= 0); };
      var rows = semua.filter(cocok), hit = {}; semua.forEach(function (j) { hit[j.status] = (hit[j.status] || 0) + 1; });
      var html = Komponen.judul(tek ? 'Tugas Saya' : 'Job Order & Inspeksi', tek ? 'Perintah kerja inspeksi yang ditugaskan kepada Anda' : 'Perintah kerja servis & inspeksi alat keselamatan', Sesi.boleh(R.KANTOR) ? '<button class="tbl" data-aksi="baru">' + ik('plus') + 'Buat Job Order</button>' : '');
      html += '<div class="tab-pil kecil" style="margin-bottom:12px">' + FILTER.map(function (f) { var n = f[0] === 'AKTIF' ? semua.filter(function (j) { return ['TERBIT', 'BATAL'].indexOf(j.status) < 0; }).length : hit[f[0]] || 0; return '<button class="' + (st.status === f[0] ? 'aktif' : '') + '" data-aksi="status" data-s="' + f[0] + '">' + f[1] + ' <span class="redup">' + n + '</span></button>'; }).join('') + '</div>';
      html += '<div class="kartu rapat"><div class="baris-flex" style="padding:16px 20px;border-bottom:1px solid var(--garis)"><div class="inp-ikon spasi" style="min-width:200px">' + ik('search') + '<input class="inp" data-aksi="cari" data-ev="input" placeholder="Saring kapal, nomor JO, jenis…" aria-label="Saring"></div><select class="inp" style="width:auto" data-aksi="jenis" aria-label="Jenis alat"><option value="">Semua jenis</option>' + Sesi.jenis().map(function (j) { return '<option value="' + j.kode + '"' + (st.jenis === j.kode ? ' selected' : '') + '>' + j.kode + '</option>'; }).join('') + '</select></div>' +
        Komponen.tabel({ kolom: [
          { k: 'nomor', label: 'No. JO', kelas: 'utama nowrap', fmt: function (v, r) { return '<b style="color:var(--primer)">' + esc(v) + '</b>'; } },
          { k: 'kapal', label: 'Kapal', kelas: 'sekunder', fmt: function (v, r) { return esc(v) + (r.imo ? '<div class="redup kecil">IMO ' + esc(r.imo) + '</div>' : ''); } },
          { k: 'jenis_alat', label: 'Jenis Alat', kelas: 'sembunyi-hp', fmt: function (v) { return esc(v.join(', ')); } },
          { k: 'teknisi_nama', label: 'Teknisi', kelas: 'sembunyi-hp', fmt: function (v) { return esc(v.join(', ') || '-'); } },
          { k: 'jadwal', label: 'Jadwal', kelas: 'sembunyi-hp nowrap', fmt: function (v) { return U.tglP(v); } },
          { k: 'unit', label: 'Unit', num: true, kelas: 'sembunyi-hp', fmt: function (v, r) { return r.unit_selesai + '/' + v; } },
          { k: 'status', label: 'Status', kelas: 'status-sel', fmt: function (v) { return U.status('JO', v); } }
        ], baris: rows, aksiBaris: 'buka', kelas: 'hp-kartu', kosongJudul: 'Tidak ada Job Order', kosongPesan: tek ? 'Belum ada tugas pada filter ini.' : 'Ubah filter atau buat Job Order baru.' }) + '</div>';
      ctx.el.innerHTML = html;
      var dat = [['DRAFT', 'Draft', '#1F4FD8'], ['INSPEKSI', 'Inspeksi', '#6FD0C0'], ['MENUNGGU_REVIEW', 'Menunggu Review', '#FF9A4D'], ['REVISI', 'Revisi', '#F25C5C'], ['DISETUJUI', 'Disetujui', '#3DBE7A']].map(function (x) { return { label: x[1], nilai: hit[x[0]] || 0, warna: x[2] }; }).filter(function (x) { return x.nilai; });
      var minggu = semua.filter(function (j) { var s = BS.selisihHari(BS.hariIni(), j.jadwal); return s !== null && s >= 0 && s <= 7 && ['TERBIT', 'BATAL'].indexOf(j.status) < 0; }).sort(function (a, b) { return String(a.jadwal).localeCompare(b.jadwal); });
      ctx.panel.innerHTML = '<div class="panel-judul"><h3>Status Pekerjaan</h3></div>' + Grafik.donat(dat, { satuan: 'job', judul: 'Job per status' }) + '<div class="panel-judul"><h3>Jadwal 7 Hari</h3></div><div class="kotak-panel daftar-orang">' + (minggu.length ? minggu.slice(0, 6).map(function (j) { return '<a class="orang" href="#/job/' + j.id + '" style="color:inherit"><span class="avatar kecil ' + U.warnaAv(j.kapal) + '">' + esc(BS.keTanggal(j.jadwal).getDate()) + '</span><span class="info"><b>' + esc(j.kapal) + '</b><small>' + esc(j.nomor + ' · ' + j.jenis_alat.join(', ')) + '</small></span></a>'; }).join('') : '<div class="redup kecil">Tidak ada jadwal inspeksi 7 hari ke depan.</div>') + '</div>';
      ctx.aksi({
        status: function (b) { st.status = b.getAttribute('data-s'); U.gantiQ('job'); Router.tampilkan({ diam: true }); },
        jenis: function (s) { st.jenis = s.value; U.gantiQ('job'); Router.tampilkan({ diam: true }); },
        cari: function (i) { var t = BS.normal(i.value); U.$$('tbody tr', ctx.el).forEach(function (tr) { tr.hidden = !!t && BS.normal(tr.textContent).indexOf(t) < 0; }); },
        buka: function (tr) { Router.ke('job/' + tr.getAttribute('data-id')); },
        baru: function () { Q('master.list', { entitas: 'Kapal' }).then(function (k) { formJo({ kapal_id: q.kapal_id || '', jadwal: BS.hariIni() }, k.baris); }); }
      });
      if (q.baru && h[1]) ctx.nanti(function () { U.gantiQ('job'); formJo({ kapal_id: q.kapal_id || '', jadwal: BS.hariIni(), jenis_alat: q.jenis ? [q.jenis] : [] }, h[1].baris); });
    });
  }

  /* ---------------------------------------------------------------- lembar kerja */
  function renderDetail(ctx) {
    var id = ctx.param, st = ctx.st;
    return Q('job.detail', { id: id }).then(function (d) {
      var jenisJo = d.jo.jenis_alat, perlu = [Q('master.list', { entitas: 'Bahan' })].concat(jenisJo.map(function (k) { return Q('master.list', { entitas: 'Katalog_' + k }); }));
      if (Sesi.peran() === 'TEKNISI' || Sesi.boleh(R.KANTOR)) perlu.push(Q('job.list', {}));
      return Promise.all(perlu).then(function (h) { gambarDetail(ctx, d, h[0].baris, h.slice(1, 1 + jenisJo.length).map(function (x) { return x.baris; }), (h[1 + jenisJo.length] || {}).baris || []); });
    });
  }
  function unitHtml(u, j, def, katalog, bahan, bisa, buka, pola) {
    var stat = u.status || 'DRAFT', warna = u.status === 'REVISI' ? 't-telat' : u.status === 'DISETUJUI' ? 't-setuju' : u.hasil === 'LULUS' ? 't-inspeksi' : u.hasil ? 't-tunggu' : 't-abu';
    var kt = katalog.filter(function (k) { return k.id === u.katalog_id; })[0] || {}, hasilL = ((def.kolom.filter(function (k) { return k.kode === 'hasil'; })[0] || { pilihan: [] }).pilihan.filter(function (p) { return p.nilai === u.hasil; })[0] || {}).label;
    var judul = u.nomor_seri ? 'SN: ' + u.nomor_seri : (j.level_terbit === 'SERI' ? 'Nomor seri belum diisi' : 'Unit ' + u._no);
    var sub = [kt.nama || '', u.lokasi_unit || '', hasilL || 'Belum diinspeksi'].filter(Boolean).join(' • ');
    var mati = !bisa || (u.status === 'DISETUJUI' && !Sesi.boleh(R.QC));
    var bahanRows = (u.bahan || []).map(function (b) { return bahanBaris(b, bahan, mati); }).join('');
    return '<div class="unit' + (buka ? ' buka' : '') + '" data-unit="' + esc(u.id || u._tmp) + '" data-jenis="' + esc(j.kode) + '"' + (u._tmp ? ' data-baru="1"' : '') + '><div class="unit-kepala" data-aksi="buka" role="button" tabindex="0" aria-expanded="' + !!buka + '"><i class="titik ' + warna + '"></i><div class="info"><b>' + esc(judul) + '</b><small>' + esc(sub) + (u.status && u.status !== 'DRAFT' ? ' · ' + U.labelStatus('UNIT', stat) : '') + '</small></div>' + ik('chevron-down', 'panah') + '</div>' +
      '<div class="unit-isi"' + (buka ? '' : ' hidden') + '>' + (u.catatan_qc ? '<div class="catatan bahaya" style="margin-bottom:14px">' + ik('alert') + '<span><b>Catatan QC:</b> ' + esc(u.catatan_qc) + '</span></div>' : '') +
      Form.render(def, u, { awalan: 'u' + (u.id || u._tmp), data: { katalog: katalog }, mati: mati, polaProduksi: pola, folder: 'FOTO' }) +
      '<div class="isian penuh" style="margin-top:16px"><label>Bahan Terpakai (Stok Workshop)</label><div data-bahan-wadah>' + (bahanRows || '<div class="redup kecil" data-bahan-kosong>Belum ada bahan dicatat.</div>') + '</div>' + (mati ? '' : '<button type="button" class="tbl lembut kecil" style="justify-self:start;margin-top:8px" data-aksi="tambahBahan">' + ik('plus', 'k') + 'Tambah Bahan</button>') + '<span class="bantu">Jumlah yang dicatat otomatis mengurangi stok workshop.</span></div>' +
      (!mati ? '<div style="margin-top:16px;text-align:right"><button type="button" class="tbl-teks" style="color:var(--telat)" data-aksi="hapusUnit">' + ik('trash', 'k') + ' Hapus unit</button></div>' : '') + '</div></div>';
  }
  function bahanBaris(b, bahan, mati) {
    return '<div class="bahan-baris" data-bahan-baris><select class="inp kecil" data-bahan aria-label="Bahan"' + (mati ? ' disabled' : '') + '><option value="">— Pilih bahan —</option>' + bahan.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === b.bahan_id ? ' selected' : '') + '>' + esc(x.nama) + ' (sisa ' + BS.ribuan(x.stok) + ' ' + esc(x.satuan || '') + ')</option>'; }).join('') + '</select><input class="inp kecil" data-jumlah inputmode="decimal" aria-label="Jumlah" placeholder="Qty" value="' + esc(b.jumlah || '') + '"' + (mati ? ' disabled' : '') + '>' + (mati ? '<span></span>' : '<button type="button" class="tbl-ikon kecil" data-aksi="hapusBahan" aria-label="Hapus bahan">' + ik('x', 'k') + '</button>') + (b.minus === 'MENUNGGU' ? '<span class="pil p-kuning" style="grid-column:1/-1">Stok minus — menunggu persetujuan QC</span>' : '') + '</div>';
  }
  function gambarDetail(ctx, d, bahan, katalogs, daftarJo) {
    if (ctx.basi()) return;
    var st = ctx.st, jo = d.jo, bisa = d.bisaUbah, pola = (Sesi.boot.pola.DEFAULT || {}).produksi;
    if (st.joId !== jo.id) { st.joId = jo.id; st.buka = {}; st.baru = []; st.kotor = false; st.hapus = []; st.ubah = {}; }
    var unitPer = {}; d.unit.forEach(function (u) { (unitPer[u.jenis_kode] = unitPer[u.jenis_kode] || []).push(u); });
    (st.baru || []).forEach(function (u) { (unitPer[u.jenis_kode] = unitPer[u.jenis_kode] || []).push(u); });
    var catQc = d.sertifikat.filter(function (s) { return s.status === 'REVISI' && s.catatan_qc; }).map(function (s) { return s.catatan_qc; });
    var html = Komponen.judul('Lembar Kerja Inspeksi Kapal', '', '<span class="chip-info">' + esc(Sesi.boot.branding.NAMA_PERUSAHAAN) + '</span>', '<a href="#/job">Job Order &amp; Inspeksi</a> / Detail');
    html += '<div class="kartu kartu-jo"><div class="baris-flex" style="align-items:flex-start;gap:16px"><span class="tbl-ikon ikon-kapal" style="width:52px;height:52px;border-radius:12px">' + ik('ship', 'b') + '</span><div class="spasi" style="min-width:180px"><div class="baris-flex"><h2 style="font-size:22px">' + esc(jo.kapal) + '</h2>' + U.pil('JO', jo.status) + '</div><div class="redup" style="margin-top:4px">' + (jo.imo ? 'IMO ' + esc(jo.imo) : '') + (jo.gt ? ' • GT ' + esc(BS.ribuan(jo.gt)) : '') + (jo.klien ? ' • ' + esc(jo.klien) : '') + '</div></div><div class="no-jo" style="text-align:right"><div class="redup kecil">No. Job Order</div><div style="font:700 20px var(--f-judul);color:var(--primer)" class="num">' + esc(jo.nomor) + '</div>' + (Sesi.boleh(R.KANTOR) && ['TERBIT', 'BATAL'].indexOf(jo.status) < 0 ? '<div class="menu-turun" style="display:inline-block;margin-top:6px"><button class="tbl-pil" data-aksi="menuJo">' + ik('more', 'k') + 'Aksi</button><div class="isi-turun" data-isi-jo hidden><button data-aksi="ubahJo">' + ik('edit') + 'Ubah Job Order</button><button data-aksi="surat">' + ik('mail') + 'Buat Surat Permohonan</button>' + (Sesi.boleh(R.KEU) && !jo.invoice_id ? '<button data-aksi="invoice">' + ik('receipt') + 'Buat Invoice</button>' : '') + '<button data-aksi="batal" style="color:var(--telat)">' + ik('x-circle') + 'Batalkan Job Order</button></div></div>' : '') + '</div></div>' +
      '<hr class="pemisah"><div class="grid3 meta-jo"><div class="baris-flex"><span class="tbl-ikon kecil">' + ik('user-cog', 'k') + '</span><div><div class="redup kecil">Teknisi</div><b style="font-weight:500">' + esc(jo.teknisi_nama.join(', ') || '-') + '</b></div></div><div class="baris-flex"><span class="tbl-ikon kecil">' + ik('calendar', 'k') + '</span><div><div class="redup kecil">Tanggal Inspeksi</div><b style="font-weight:500">' + U.tgl(jo.jadwal) + '</b></div></div><div class="baris-flex"><span class="tbl-ikon kecil">' + ik('pin', 'k') + '</span><div><div class="redup kecil">Lokasi</div><b style="font-weight:500">' + esc(jo.lokasi || Sesi.boot.branding.CABANG) + '</b></div></div></div></div>';
    if (catQc.length) html += '<div class="catatan bahaya" style="margin-top:16px">' + ik('alert') + '<span><b>QC meminta revisi:</b> ' + catQc.map(esc).join(' · ') + '</span></div>';
    if (jo.status === 'MENUNGGU_REVIEW') html += '<div class="catatan info" style="margin-top:16px">' + ik('clock') + '<span>Sedang direview Direktur/QC. Data terkunci untuk teknisi sampai ada keputusan.</span></div>';
    if (jo.catatan) html += '<div class="catatan peringatan" style="margin-top:16px">' + ik('note') + '<span>' + esc(jo.catatan) + '</span></div>';
    var infoJenis = {};
    jo.jenis_alat.forEach(function (k, ji) {
      var j = Sesi.jenis(k) || { kode: k, nama: k }, def = Sesi.form('inspeksi_' + k), units = unitPer[k] || [], selesai = units.filter(function (u) { return u.hasil; }).length;
      infoJenis[k] = { j: j, def: def, katalog: katalogs[ji] || [], n: units.length };
      units.forEach(function (u, i) { u._no = i + 1; });
      html += '<div class="kartu" style="margin-top:20px"><div class="kartu-kepala"><div class="baris-flex" style="gap:14px">' + Komponen.ikonJenis(j, true) + '<div><h3>' + esc(j.nama_en || j.nama) + ' (' + esc(k) + ') — ' + (j.level_terbit === 'SERI' ? 'Per Nomor Seri' : 'Per Kapal') + '</h3><p>' + units.length + ' unit • ' + (j.level_terbit === 'SERI' ? 'Satu sertifikat per nomor seri' : 'Satu sertifikat untuk semua unit di kapal ini') + '</p></div></div><span class="tbl-pil">' + selesai + ' dari ' + units.length + ' selesai</span></div>' +
        '<div data-unit-wadah="' + k + '">' + (units.length ? units.map(function (u) { var key = u.id || u._tmp; return unitHtml(u, j, def, katalogs[ji] || [], bahan, bisa, st.buka[key], pola); }).join('') : '<div class="kotak-panel redup kecil" style="text-align:center" data-unit-kosong>Belum ada unit. ' + (bisa ? 'Tambahkan unit pertama.' : '') + '</div>') + '</div>' +
        (bisa ? '<div class="baris-flex" style="margin-top:14px"><button class="tbl lembut" data-aksi="tambahUnit" data-jenis="' + k + '">' + ik('plus') + (j.level_terbit === 'SERI' ? 'Tambah Nomor Seri' : 'Tambah Unit') + '</button>' + (j.level_terbit !== 'SERI' ? '<button class="tbl hantu" data-aksi="tambahBanyak" data-jenis="' + k + '">' + ik('layers') + 'Tambah beberapa sekaligus</button>' : '') + '</div>' : '') + '</div>';
    });
    if (bisa) html += '<div class="bilah-bawah"><span class="redup kecil spasi" data-info-simpan>' + (st.kotor ? 'Ada perubahan yang belum disimpan.' : 'Semua perubahan tersimpan.') + '</span><button class="tbl garis besar" data-aksi="simpan">' + ik('save') + 'Simpan Draf</button>' + (Sesi.boleh(R.LAPANGAN) && ['DRAFT', 'INSPEKSI', 'REVISI'].indexOf(jo.status) >= 0 ? '<button class="tbl besar" data-aksi="ajukan">' + ik('send') + 'Ajukan Review</button>' : '') + '</div>';
    ctx.el.innerHTML = html;
    // panel kanan
    var aktif = daftarJo.filter(function (x) { return ['TERBIT', 'BATAL'].indexOf(x.status) < 0; }).slice(0, 6);
    var tugas = []; jo.jenis_alat.forEach(function (k) { (unitPer[k] || []).forEach(function (u) { tugas.push([u.hasil ? true : false, k + (u.nomor_seri ? ' SN ' + u.nomor_seri : ' unit ' + u._no) + (u.hasil ? ' — tercatat' : ' — isi hasil inspeksi')]); }); });
    ctx.panel.innerHTML = '<div class="panel-judul"><h3>Job Order Aktif</h3><a class="tbl-teks kecil" href="#/job">Lihat Semua</a></div><div style="display:grid;gap:10px">' + aktif.map(function (x) { var on = x.id === jo.id; return '<a href="#/job/' + x.id + '" class="kotak-panel" style="display:block;color:' + (on ? '#fff' : 'inherit') + ';background:' + (on ? 'var(--primer)' : '') + ';padding:14px 16px"><div class="baris-flex"><b class="num">' + esc(x.nomor) + '</b><span class="spasi"></span>' + (on ? '<small>Aktif</small>' : '<i class="titik t-' + ((U.STATUS.JO[x.status] || [])[1] || 'abu') + '"></i>') + '</div><small style="opacity:.85">' + esc(x.kapal + ' • ' + x.jenis_alat.join(', ') + ' (' + x.unit + ' unit)') + '</small></a>'; }).join('') + '</div>' +
      '<div class="panel-judul"><h3>Daftar Tugas</h3></div><div style="display:grid;gap:10px" class="kecil">' + (tugas.length ? tugas.map(function (t) { return '<label class="baris-flex" style="align-items:flex-start;gap:10px"><input type="checkbox" disabled' + (t[0] ? ' checked' : '') + ' style="accent-color:var(--primer);width:16px;height:16px;margin-top:2px"><span>' + esc(t[1]) + '</span></label>'; }).join('') : '<span class="redup">Tambahkan unit untuk mulai mencatat.</span>') + '</div>' +
      '<div class="panel-judul"><h3>Sertifikat</h3></div><div class="daftar-orang">' + (d.sertifikat.length ? d.sertifikat.map(function (s) { return '<div class="orang"><span class="info"><b>' + esc(s.nomor || (s.jenis_kode + (s.nomor_seri ? ' · ' + s.nomor_seri : ' · per kapal'))) + '</b><small>' + U.labelStatus('SERT', s.status) + '</small></span>' + (s.file_url ? '<a class="tbl-ikon kecil biru" href="' + esc(s.file_url) + '" target="_blank" rel="noopener" aria-label="Buka PDF">' + ik('file-text', 'k') + '</a>' : '') + '</div>'; }).join('') : '<span class="redup kecil">Draf sertifikat dibuat otomatis saat diajukan.</span>') + '</div>';

    var root = ctx.el;
    U.$$('.unit', root).forEach(function (el) { Form.pasang(el, { polaProduksi: pola, saatUbah: function () { tandaiKotor(el); } }); });
    function tandaiKotor(el) { st.kotor = true; st.ubah[el.getAttribute('data-unit')] = 1; el.classList.add('kotor'); var i = root.querySelector('[data-info-simpan]'); if (i) i.textContent = 'Ada perubahan yang belum disimpan.'; }
    function kumpulkan() {
      var unit = [];
      U.$$('.unit', root).forEach(function (el) {
        var key = el.getAttribute('data-unit'), baru = el.hasAttribute('data-baru');
        if (!baru && !st.ubah[key]) return;
        var k = el.getAttribute('data-jenis'), nilai = Form.ambil(el, Sesi.form('inspeksi_' + k));
        nilai.jenis_kode = k; if (baru) nilai._tmp = key; else nilai.id = key;
        nilai.bahan = U.$$('[data-bahan-baris]', el).map(function (b) { return { bahan_id: b.querySelector('[data-bahan]').value, jumlah: b.querySelector('[data-jumlah]').value }; }).filter(function (b) { return b.bahan_id && BS.angka(b.jumlah) > 0; });
        unit.push(nilai);
      });
      return unit;
    }
    function simpan(btn) {
      if (U.$$('.unit', root).some(function (el) { return Form.sedangUnggah(el); })) { UI.toast('Tunggu foto selesai diunggah.', 'peringatan'); return Promise.reject(new ApiError('VALIDATION', 'Foto masih diunggah.')); }
      var unit = kumpulkan();
      if (!unit.length && !st.hapus.length) { UI.toast('Tidak ada perubahan untuk disimpan.', 'info'); return Promise.resolve(); }
      return UI.sibuk(btn, T('inspeksi.simpan', { jo_id: jo.id, unit: unit, hapus: st.hapus }, { sesudah: [['job.detail', { id: jo.id }]] })).then(function (r) {
        Object.keys(r.petaId || {}).forEach(function (t) { if (st.buka[t]) st.buka[r.petaId[t]] = true; });
        st.baru = []; st.hapus = []; st.ubah = {}; st.kotor = false;
        (r.peringatan || []).forEach(function (p) { UI.toast(p, 'peringatan', 8000); });
        UI.toast(unit.length + ' unit disimpan.', 'sukses');
        Router.tampilkan({ diam: true });
      }, function (er) { UI.galat(er); throw er; });
    }
    function sisipUnit(k, n, buka) {
      var inf = infoJenis[k], wd = root.querySelector('[data-unit-wadah="' + k + '"]'), kos = wd.querySelector('[data-unit-kosong]'), el = null; if (kos) kos.remove();
      for (var i = 0; i < n; i++) {
        var u = { _tmp: U.idTmp() + i, jenis_kode: k, tanggal_inspeksi: BS.hariIni(), bahan: [], _no: ++inf.n };
        st.baru.push(u); if (buka) st.buka[u._tmp] = true;
        wd.insertAdjacentHTML('beforeend', unitHtml(u, inf.j, inf.def, inf.katalog, bahan, bisa, buka, pola));
        el = wd.lastElementChild; Form.pasang(el, { polaProduksi: pola, saatUbah: (function (x) { return function () { tandaiKotor(x); }; })(el) }); tandaiKotor(el);
      }
      if (el) { try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { } var f = el.querySelector('.unit-isi:not([hidden]) input, .unit-isi:not([hidden]) select'); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 300); }
    }
    ctx.aksi({
      buka: function (h) { var el = h.closest('.unit'), key = el.getAttribute('data-unit'), isi = el.querySelector('.unit-isi'); st.buka[key] = isi.hidden; isi.hidden = !isi.hidden; el.classList.toggle('buka', !isi.hidden); h.setAttribute('aria-expanded', String(!isi.hidden)); },
      tambahUnit: function (b) { sisipUnit(b.getAttribute('data-jenis'), 1, true); },
      tambahBanyak: function (b) { var k = b.getAttribute('data-jenis'); UI.masukan('Tambah beberapa unit ' + k, { label: 'Jumlah unit', tipe: 'number', nilai: '5', wajib: true, labelTombol: 'Tambah' }).then(function (n) { n = Math.min(60, Math.max(0, parseInt(n, 10) || 0)); if (n) sisipUnit(k, n, false); }); },
      hapusUnit: function (b) {
        var el = b.closest('.unit'), key = el.getAttribute('data-unit');
        UI.konfirmasi('Hapus unit ini?', 'Data inspeksi unit dan bahan terpakainya akan dibatalkan (stok dikembalikan).', { label: 'Hapus', bahaya: true }).then(function (ya) {
          if (!ya) return; if (el.hasAttribute('data-baru')) st.baru = st.baru.filter(function (u) { return u._tmp !== key; }); else st.hapus.push(key);
          delete st.ubah[key]; el.remove(); st.kotor = true; var i = root.querySelector('[data-info-simpan]'); if (i) i.textContent = 'Ada perubahan yang belum disimpan.';
        });
      },
      tambahBahan: function (b) { var el = b.closest('.unit'), wd = el.querySelector('[data-bahan-wadah]'), k = wd.querySelector('[data-bahan-kosong]'); if (k) k.remove(); wd.insertAdjacentHTML('beforeend', bahanBaris({}, bahan, false)); tandaiKotor(el); wd.lastElementChild.querySelector('select').focus(); },
      hapusBahan: function (b) { var el = b.closest('.unit'); b.closest('[data-bahan-baris]').remove(); tandaiKotor(el); },
      simpan: function (b) { simpan(b).catch(function () { }); },
      ajukan: function (b) {
        var lanjut = function () {
          UI.konfirmasi('Ajukan untuk review QC?', 'Setelah diajukan, data terkunci sampai Direktur/QC memutuskan. Draf sertifikat dibuat otomatis: ILR & HRU per nomor seri, jenis lain per kapal.', { label: 'Ajukan Review' }).then(function (ya) {
            if (!ya) return;
            UI.sibuk(b, T('job.ajukan', { id: jo.id }, { sesudah: [['job.detail', { id: jo.id }]] })).then(function (r) {
              UI.toast('Diajukan. ' + r.sertifikat + ' draf sertifikat menunggu review QC.', 'sukses');
              (r.peringatan || []).forEach(function (p) { UI.toast(p, 'peringatan', 9000); });
              st.kotor = false; Router.tampilkan({ diam: true });
            }, function (er) { if (/\n•/.test(er.message)) UI.modal({ judul: 'Belum bisa diajukan', isi: '<div class="catatan peringatan">' + ik('alert') + '<span style="white-space:pre-line">' + esc(er.message.replace(/^Belum bisa diajukan:\n/, '')) + '</span></div>', kaki: '<button class="tbl" data-tutup>Mengerti</button>' }); else UI.galat(er); });
          });
        };
        if (st.kotor) simpan(b).then(lanjut, function () { }); else lanjut();
      },
      menuJo: function (b, e) { e.stopPropagation(); var m = root.querySelector('[data-isi-jo]'); m.hidden = !m.hidden; },
      ubahJo: function () { Q('master.list', { entitas: 'Kapal' }).then(function (k) { formJo({ id: jo.id, nomor: jo.nomor, kapal_id: jo.kapal_id, jenis_alat: jo.jenis_alat, teknisi: jo.teknisi, jadwal: jo.jadwal, lokasi: jo.lokasi, catatan: jo.catatan }, k.baris); }); },
      surat: function () { Router.ke('cetak?tab=surat&baru=1&jo_id=' + jo.id); },
      invoice: function (b) { UI.konfirmasi('Buat invoice?', 'Invoice dibuat dari penawaran terkait' + (jo.penawaran_id ? '' : ' (atau dari jumlah unit × harga dasar katalog)') + '.', { label: 'Buat Invoice' }).then(function (ya) { if (ya) T('invoice.buat', { jo_id: jo.id }).then(function (r) { UI.toast('Invoice ' + r.nomor + ' dibuat.', 'sukses'); Router.ke('keuangan?tab=invoice&id=' + r.id); }, UI.galat); }); },
      batal: function () { UI.masukan('Batalkan ' + jo.nomor + '?', { label: 'Alasan pembatalan', wajib: true, panjang: true, labelTombol: 'Batalkan Job Order', bahaya: true, pesan: 'Bahan terpakai dikembalikan ke stok dan draf sertifikat dibatalkan.' }).then(function (a) { if (a) T('job.batal', { id: jo.id, alasan: a }).then(function () { UI.toast('Job Order dibatalkan.', 'sukses'); st.kotor = false; Router.ke('job'); }, UI.galat); }); }
    });
  }

  Router.daftar('job', {
    judul: 'Job Order & Inspeksi', panel: true,
    judulHp: 'Job Order',
    muat: function (q, param) { return param ? [['job.detail', { id: param }]] : [['job.list', {}]]; },
    render: function (ctx) { return ctx.param ? renderDetail(ctx) : renderDaftar(ctx); }
  });
})(window);
