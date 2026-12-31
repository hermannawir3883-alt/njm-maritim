/* hal-cetak.js — Penomoran & Cetak: penerbitan sertifikat bernomor (gerbang persetujuan QC),
 * pratinjau F4/A4 ber-watermark, PDF resmi ber-QR, cabut sertifikat, dan surat permohonan A4. */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  var TAB = [['siap', 'Siap Terbit'], ['menunggu', 'Menunggu QC'], ['terbit', 'Sudah Terbit'], ['surat', 'Surat']];
  function bukaUrl(u) { if (u) w.open(u, '_blank', 'noopener'); }

  function isiSuratBawaan(jenis, jo, kapal) {
    if (!kapal) return '';
    var j = jo ? jo.jenis_alat.map(function (k) { var x = Sesi.jenis(k) || {}; return x.nama_en || x.nama || k; }).join(', ') : 'alat keselamatan (LSA/FFA)';
    if (jenis === 'KELUAR') return 'Bersama surat ini kami sampaikan bahwa pekerjaan servis dan inspeksi ' + j + ' pada kapal ' + kapal.nama + (kapal.imo ? ' (IMO ' + kapal.imo + ')' : '') + (jo ? ' sesuai Job Order ' + jo.nomor : '') + ' telah selesai dilaksanakan oleh teknisi kami.';
    return 'Bersama ini kami mengajukan permohonan pemeriksaan dan pengesahan hasil servis ' + j + ' untuk kapal ' + kapal.nama + (kapal.imo ? ' (IMO ' + kapal.imo + ')' : '') + (kapal.gt ? ', GT ' + BS.ribuan(kapal.gt) : '') + (jo ? ' sesuai Job Order ' + jo.nomor : '') + '.\n\nPekerjaan dilaksanakan oleh teknisi bersertifikat di ' + (jo && jo.lokasi ? jo.lokasi : 'workshop kami') + (jo && jo.jadwal ? ' pada ' + BS.tglIndo(jo.jadwal) : '') + '. Sebagai bahan pertimbangan, kami lampirkan salinan laporan inspeksi dan sertifikat terkait.';
  }

  function formSurat(o, data) {
    var s = o || {}, ins = data.instansi, kp = data.kapal, jos = data.jo;
    var jo = jos.filter(function (j) { return j.id === s.jo_id; })[0], kapal = kp.filter(function (k) { return k.id === (s.kapal_id || (jo || {}).kapal_id); })[0];
    if (!s.id && !s.isi) s.isi = isiSuratBawaan(s.jenis || 'PERMOHONAN', jo, kapal);
    if (!s.perihal && !s.id) s.perihal = (s.jenis === 'KELUAR' ? 'Pemberitahuan Selesai Pekerjaan' : 'Permohonan Pemeriksaan Alat Keselamatan') + (kapal ? ' ' + kapal.nama : '');
    if (!s.kapal_id && kapal) s.kapal_id = kapal.id;
    var opsi = function (arr, v, lbl) { return '<option value="">— Pilih —</option>' + arr.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === v ? ' selected' : '') + '>' + esc(lbl(x)) + '</option>'; }).join(''); };
    var l = UI.laci({ judul: s.id ? 'Ubah Surat' : 'Buat Surat (A4)', isi: '<form class="form" data-form-surat novalidate>' +
      '<div class="isian" data-kode="jenis"><label>Jenis surat<span class="wajib">*</span></label><select name="jenis"><option value="PERMOHONAN"' + (s.jenis !== 'KELUAR' ? ' selected' : '') + '>Surat Permohonan ke Instansi</option><option value="KELUAR"' + (s.jenis === 'KELUAR' ? ' selected' : '') + '>Surat Keluar / Pemberitahuan</option></select></div>' +
      '<div class="isian" data-kode="instansi_id"><label>Instansi tujuan<span class="wajib">*</span></label><select name="instansi_id">' + opsi(ins, s.instansi_id, function (x) { return x.nama + (x.jenis ? ' (' + x.jenis + ')' : ''); }) + '</select>' + (ins.length ? '' : '<span class="bantu">Tambahkan instansi dulu di Data Master → Instansi.</span>') + '</div>' +
      '<div class="isian" data-kode="jo_id"><label>Job Order (opsional)</label><select name="jo_id" data-isi-ulang>' + opsi(jos, s.jo_id, function (x) { return x.nomor + ' · ' + x.kapal; }) + '</select></div>' +
      '<div class="isian" data-kode="kapal_id"><label>Kapal</label><select name="kapal_id" data-isi-ulang>' + opsi(kp, s.kapal_id, function (x) { return x.nama + (x.imo ? ' · IMO ' + x.imo : ''); }) + '</select></div>' +
      '<div class="isian" data-kode="perihal"><label>Perihal<span class="wajib">*</span></label><input name="perihal" value="' + esc(s.perihal || '') + '"></div>' +
      '<div class="grid2"><div class="isian" data-kode="tanggal"><label>Tanggal</label><input type="date" name="tanggal" value="' + esc(s.tanggal || BS.hariIni()) + '"></div><div class="isian" data-kode="lampiran"><label>Lampiran</label><input name="lampiran" value="' + esc(s.lampiran || '') + '" placeholder="Mis. 1 berkas"></div></div>' +
      '<div class="isian" data-kode="isi"><label>Isi surat<span class="wajib">*</span></label><textarea name="isi" rows="9">' + esc(s.isi || '') + '</textarea><span class="bantu">Salam pembuka & penutup ditambahkan otomatis sesuai template surat.</span></div></form>',
      kaki: '<button class="tbl hantu" data-pratinjau>' + ik('eye') + 'Pratinjau</button><span class="spasi"></span><button class="tbl garis" data-simpan>' + ik('save') + 'Simpan Draf</button><button class="tbl" data-terbit>' + ik('send') + 'Terbitkan</button>' });
    var f = l.el.querySelector('[data-form-surat]'), ambil = function () { var o2 = {}; U.$$('[name]', f).forEach(function (e) { o2[e.name] = e.value.trim(); }); return o2; };
    f.addEventListener('change', function (e) {
      if (!e.target.hasAttribute('data-isi-ulang') && e.target.name !== 'jenis') return;
      var v = ambil(), j2 = jos.filter(function (j) { return j.id === v.jo_id; })[0];
      if (e.target.name === 'jo_id' && j2) f.querySelector('[name=kapal_id]').value = j2.kapal_id;
      var k2 = kp.filter(function (k) { return k.id === f.querySelector('[name=kapal_id]').value; })[0];
      f.querySelector('[name=isi]').value = isiSuratBawaan(v.jenis, j2, k2);
      f.querySelector('[name=perihal]').value = (v.jenis === 'KELUAR' ? 'Pemberitahuan Selesai Pekerjaan' : 'Permohonan Pemeriksaan Alat Keselamatan') + (k2 ? ' ' + k2.nama : '');
    });
    var simpan = function (btn) { var v = ambil(); return UI.sibuk(btn, T('surat.simpan', { id: s.id, data: v })).then(function (r) { s.id = r.id; return r; }, function (er) { UI.galat(er, f); throw er; }); };
    l.el.querySelector('[data-simpan]').onclick = function (e) { simpan(e.currentTarget).then(function () { UI.toast('Draf surat disimpan.', 'sukses'); l.tutup(); Router.muatUlang(); }, function () { }); };
    l.el.querySelector('[data-terbit]').onclick = function (e) {
      var b = e.currentTarget;
      simpan(b).then(function (r) { return UI.sibuk(b, T('surat.terbit', { id: r.id })); }).then(function (r) {
        l.tutup(); UI.toast('Surat ' + r.nomor + ' diterbitkan.', 'sukses');
        if (r.url) bukaUrl(r.url); else if (r.galatPdf) UI.toast('Nomor sudah terbit, tetapi PDF gagal: ' + r.galatPdf, 'peringatan', 9000);
        Router.muatUlang();
      }, function () { });
    };
    l.el.querySelector('[data-pratinjau]').onclick = function () {
      var v = ambil(), i2 = ins.filter(function (x) { return x.id === v.instansi_id; })[0] || {};
      UI.modal({ judul: 'Pratinjau surat (A4)', ukuran: 'lebar', isi: Komponen.surat({ status: 'DRAFT', tanggal: v.tanggal, perihal: v.perihal, lampiran: v.lampiran, kepada: i2.kepada || i2.nama, instansi: i2.nama, alamat: [i2.alamat, i2.kota].filter(Boolean).join(', '), isi: v.isi }), kaki: '<button class="tbl" data-tutup>Tutup</button>' });
    };
  }

  Router.daftar('cetak', {
    judul: 'Penomoran & Cetak', panel: true,
    muat: function () { return [['sertifikat.list', {}], ['master.list', { entitas: 'Kapal' }]]; },
    render: function (ctx) {
      var st = ctx.st, q = ctx.q;
      if (q.tab) st.tab = q.tab; if (q.id) st.pilih = q.id; st.kertas = st.kertas || 'F4';
      if (q.jatuh) st.jatuh = true;
      return Q('sertifikat.list', {}).then(function (lst) {
        if (ctx.basi()) return;
        var semua = lst.baris;
        if (st.pilih && !st.tab) { var x = semua.filter(function (s) { return s.id === st.pilih; })[0]; if (x) st.tab = x.status === 'DISETUJUI' ? 'siap' : (x.status === 'TERBIT' || x.status === 'DICABUT') ? 'terbit' : 'menunggu'; }
        st.tab = st.tab || (semua.some(function (s) { return s.status === 'DISETUJUI'; }) ? 'siap' : 'terbit');
        if (st.tab === 'surat') return renderSurat(ctx, semua);
        var hari = BS.hariIni(), batas = BS.tambahHari(hari, 30);
        var filter = { siap: function (s) { return s.status === 'DISETUJUI'; }, menunggu: function (s) { return s.status === 'MENUNGGU' || s.status === 'REVISI'; }, terbit: function (s) { return (s.status === 'TERBIT' || s.status === 'DICABUT') && (!st.jatuh || (s.status === 'TERBIT' && s.tanggal_berikut >= hari && s.tanggal_berikut <= batas)); } }[st.tab];
        var rows = semua.filter(filter), hit = { siap: semua.filter(function (s) { return s.status === 'DISETUJUI'; }).length, menunggu: semua.filter(function (s) { return s.status === 'MENUNGGU' || s.status === 'REVISI'; }).length, terbit: semua.filter(function (s) { return s.status === 'TERBIT' || s.status === 'DICABUT'; }).length };
        if (!st.pilih || !rows.some(function (r) { return r.id === st.pilih; })) st.pilih = (rows[0] || {}).id;
        var tab = '<div class="tab-pil kecil">' + TAB.map(function (t) { return '<button class="' + (st.tab === t[0] ? 'aktif' : '') + '" data-aksi="tab" data-t="' + t[0] + '">' + t[1] + (hit[t[0]] !== undefined ? ' <span class="redup">' + hit[t[0]] + '</span>' : '') + '</button>'; }).join('') + '</div>';
        var daftar = '<div class="kartu rapat" style="margin-bottom:18px"><div class="baris-flex" style="padding:14px 18px;border-bottom:1px solid var(--garis)"><div class="inp-ikon spasi" style="min-width:180px">' + ik('search') + '<input class="inp" data-aksi="cari" data-ev="input" placeholder="Saring nomor, kapal, nomor seri…" aria-label="Saring"></div>' + (st.tab === 'terbit' ? '<label class="saklar kecil"><input type="checkbox" data-aksi="jatuh"' + (st.jatuh ? ' checked' : '') + '><span class="jalur"></span><span class="kecil">Jatuh tempo ≤ 30 hari</span></label>' : '') + '</div><div style="max-height:300px;overflow:auto">' +
          Komponen.tabel({ kolom: [{ k: 'nomor', label: 'No. Sertifikat', kelas: 'utama', fmt: function (v, r) { return v ? '<b class="num">' + esc(v) + '</b>' : '<span class="redup">' + esc(r.jenis_kode) + ' — belum bernomor</span>'; } }, { k: 'kapal', label: 'Kapal', kelas: 'sekunder' }, { k: 'nomor_seri', label: 'Nomor Seri / Unit', kelas: 'sembunyi-hp', fmt: function (v, r) { return esc(r.level === 'SERI' ? v : r.jumlah_unit + ' unit'); } }, { k: 'tanggal_berikut', label: 'Berlaku s.d.', kelas: 'sembunyi-hp', fmt: function (v, r) { return r.tanggal_terbit ? U.tglP(v) : '-'; } }, { k: 'status', label: 'Status', kelas: 'status-sel', fmt: function (v, r) { return U.status('SERT', r.kedaluwarsa ? 'KEDALUWARSA' : v); } }], baris: rows, aksiBaris: 'pilih', pilih: st.pilih, kelas: 'rapat hp-kartu', kosongJudul: st.tab === 'siap' ? 'Belum ada sertifikat siap terbit' : 'Tidak ada data', kosongPesan: st.tab === 'siap' ? 'Sertifikat muncul di sini setelah disetujui Direktur/QC.' : '' }) + '</div></div>';
        if (!st.pilih) { ctx.el.innerHTML = Komponen.judul('Penomoran & Cetak', 'Terbitkan nomor sertifikat berurutan dan cetak dokumen resmi F4 ber-QR') + tab + daftar; ctx.panel.innerHTML = '<div class="kotak-panel redup kecil">' + ik('info', 'k') + ' Pilih sertifikat untuk melihat pratinjau dan tombol cetak.</div>'; pasangAksi(ctx, null, rows); return; }
        return Q('sertifikat.detail', { id: st.pilih }).then(function (d) {
          if (ctx.basi()) return;
          var s = d.s;
          ctx.el.innerHTML = Komponen.judul('Penomoran & Cetak', 'Terbitkan nomor sertifikat berurutan dan cetak dokumen resmi F4 ber-QR') + tab + daftar +
            '<div class="kartu" style="margin-bottom:16px"><div class="baris-flex"><span class="redup kecil">Ukuran kertas:</span><div class="segmen"><button class="' + (st.kertas === 'F4' ? 'aktif' : '') + '" data-aksi="kertas" data-k="F4">F4 / Folio 215 × 330 mm</button><button class="' + (st.kertas === 'A4' ? 'aktif' : '') + '" data-aksi="kertas" data-k="A4">A4 210 × 297 mm</button></div><span class="spasi"></span><span class="redup kecil">No. Sertifikat</span><span class="tbl-pil" style="font-size:14px;height:36px">' + esc(s.nomor || 'Diberikan saat terbit') + '</span></div></div>' +
            '<div class="kertas-wadah" id="area-kertas">' + Komponen.sertifikat(d, { kertas: st.kertas }) + '</div>';
          var siap = s.status === 'DISETUJUI', terbit = s.status === 'TERBIT', hp = (d.klien || {}).hp;
          var statusP = { DISETUJUI: ['setuju', 'Disetujui Direktur/QC', 'Dokumen sudah diverifikasi dan siap diberi nomor resmi serta dicetak.'], MENUNGGU: ['tunggu', 'Menunggu persetujuan QC', 'Cetak terkunci sampai Direktur/QC menyetujui draf ini.'], REVISI: ['telat', 'Perlu revisi', 'QC meminta teknisi memperbaiki data: ' + (s.catatan_qc || '')], TERBIT: ['setuju', 'Terbit ' + BS.tglPendek(s.tanggal_terbit), 'Berlaku sampai ' + d.fmt.berikut + '. Nomor terkunci dan tidak bisa diubah.'], DICABUT: ['telat', 'Dicabut', 'Sertifikat ini tidak berlaku lagi.'] }[s.status] || ['abu', s.status, ''];
          ctx.panel.innerHTML = '<div class="kotak-panel"><small class="redup">Status Persetujuan</small><div style="margin:10px 0"><span class="chip-info" style="box-shadow:none;background:#fff"><i class="titik t-' + statusP[0] + '"></i>' + esc(statusP[1]) + '</span></div><p class="kecil redup">' + esc(statusP[2]) + '</p></div>' +
            '<div style="display:grid;gap:10px;margin-top:16px">' +
            (siap ? '<button class="tbl besar" data-aksi="terbit">' + ik('printer') + 'Terbitkan &amp; Cetak PDF</button>' : '') +
            (terbit ? (s.file_url ? '<button class="tbl besar" data-aksi="bukaPdf">' + ik('printer') + 'Cetak / Ekspor PDF</button>' : '<button class="tbl besar" data-aksi="buatPdf">' + ik('file-text') + 'Buat PDF resmi</button>') : '') +
            (!siap && !terbit ? '<button class="tbl besar mati" disabled>' + ik('lock') + 'Cetak Terkunci (Menunggu Persetujuan)</button><p class="redup kecil" style="text-align:center">Tombol aktif setelah dokumen disetujui Direktur/QC.</p>' : '') +
            '<button class="tbl garis" data-aksi="cetakBrowser">' + ik('printer') + 'Cetak pratinjau dari browser</button>' +
            '<button class="tbl garis" data-aksi="surat">' + ik('file-text') + 'Buat Surat Permohonan (A4)</button>' +
            (terbit ? '<div class="baris-flex"><button class="tbl lembut kecil spasi" data-aksi="salinVerif">' + ik('qr', 'k') + 'Salin tautan verifikasi</button>' + (hp ? '<a class="tbl lembut kecil spasi" target="_blank" rel="noopener" href="https://wa.me/' + esc(String(hp).replace(/\D/g, '').replace(/^0/, '62')) + '?text=' + encodeURIComponent('Yth. ' + (d.klien.nama || '') + ', sertifikat ' + s.nomor + ' (' + (d.jenis.nama_en || d.jenis.nama) + ') untuk ' + d.kapal.nama + ' telah terbit dan berlaku sampai ' + d.fmt.berikut + '.' + (s.file_url ? '\nPDF: ' + s.file_url : '') + '\nVerifikasi: ' + d.verifikasi) + '">' + ik('chat', 'k') + 'Kirim via WA</a>' : '') + '</div>' + (Sesi.boleh(R.QC) ? '<button class="tbl-teks kecil" style="color:var(--telat);justify-self:start" data-aksi="cabut">' + ik('x-circle', 'k') + ' Cabut sertifikat</button>' : '') + (s.file_url ? '<button class="tbl-teks kecil" style="justify-self:start" data-aksi="buatPdf">' + ik('refresh', 'k') + ' Buat ulang PDF dari template</button>' : '') : '') +
            '</div><hr class="pemisah"><div class="panel-judul" style="margin-top:0"><h3 style="font-size:15px">Metadata Dokumen</h3></div><dl style="display:grid;grid-template-columns:1fr auto;gap:8px;margin:0" class="kecil"><dt class="redup">Job Order</dt><dd style="margin:0;text-align:right"><a href="#/job/' + esc(d.jo.id) + '">' + esc(d.jo.nomor || '-') + '</a></dd><dt class="redup">Jenis / Level</dt><dd style="margin:0;text-align:right">' + esc(d.jenis.kode) + ' · ' + (s.level === 'SERI' ? 'per nomor seri' : 'per kapal') + '</dd><dt class="redup">Disetujui</dt><dd style="margin:0;text-align:right">' + esc(s.disetujui_oleh || '-') + '</dd><dt class="redup">Jumlah cetak</dt><dd style="margin:0;text-align:right">' + (s.cetak_ke || 0) + ' kali</dd><dt class="redup">Format tanggal</dt><dd style="margin:0;text-align:right" class="mono">' + esc(d.fmt.polaTerbit) + '</dd></dl>' + (!d.adaTemplate ? '<div class="catatan peringatan" style="margin-top:14px">' + ik('alert') + '<span>Template sertifikat belum diatur. PDF resmi tidak bisa dibuat sampai Superadmin mengaturnya di Pengaturan Aplikasi → Template Dokumen.</span></div>' : '');
          pasangAksi(ctx, d, rows);
        });
      });
    }
  });

  function pasangAksi(ctx, d, rows) {
    var st = ctx.st, s = d && d.s;
    ctx.aksi({
      tab: function (b) { st.tab = b.getAttribute('data-t'); st.pilih = null; st.jatuh = false; U.gantiQ('cetak'); Router.tampilkan({ diam: true }); },
      pilih: function (tr) { st.pilih = tr.getAttribute('data-id'); U.gantiQ('cetak'); Router.tampilkan({ diam: true }); },
      cari: function (i) { var t = BS.normal(i.value); U.$$('tbody tr', ctx.el).forEach(function (tr) { tr.hidden = !!t && BS.normal(tr.textContent).indexOf(t) < 0; }); },
      jatuh: function (c) { st.jatuh = c.checked; U.gantiQ('cetak'); Router.tampilkan({ diam: true }); },
      kertas: function (b) { st.kertas = b.getAttribute('data-k'); Router.tampilkan({ diam: true }); },
      terbit: function (b) {
        var hari = BS.hariIni();
        var m = UI.modal({ judul: 'Terbitkan sertifikat', ukuran: 'sempit', isi: '<div class="form"><div class="isian"><label for="tgl-terbit">Tanggal terbit</label><input type="date" id="tgl-terbit" value="' + hari + '"></div><div class="kotak-panel kecil" id="info-terbit"></div><div class="catatan info">' + ik('info') + '<span>Nomor diberikan berurutan otomatis (' + esc(d.jenis.kode_sertifikat || '') + ') dan tidak bisa diubah setelah terbit. PDF F4 ber-QR dibuat dari template.</span></div></div>', kaki: '<button class="tbl hantu" data-tutup>Batal</button><button class="tbl" data-ya>' + ik('printer') + 'Terbitkan</button>' });
        var inp = m.el.querySelector('#tgl-terbit'), info = m.el.querySelector('#info-terbit');
        var upd = function () { var t = inp.value || hari; info.innerHTML = 'Tanggal terbit: <b>' + esc(BS.formatTanggal(t, d.fmt.polaTerbit)) + '</b><br>Berlaku sampai: <b style="color:var(--primer)">' + esc(BS.formatTanggal(BS.tambahTahunKurangSehari(t), d.fmt.polaTerbit)) + '</b> <span class="redup">(setahun kurang sehari)</span>'; };
        inp.oninput = upd; upd();
        m.el.querySelector('[data-ya]').onclick = function (e) {
          UI.sibuk(e.currentTarget, T('sertifikat.terbit', { id: s.id, tanggal_terbit: inp.value }, { batasMs: 180000 })).then(function (r) {
            m.tutup(); UI.toast('Sertifikat ' + r.nomor + ' terbit.', 'sukses');
            if (r.url) { bukaUrl(r.url); T('sertifikat.cetak', { id: s.id }).catch(function () { }); }
            else if (r.galatPdf) UI.toast('Nomor sudah terbit, tetapi PDF belum dibuat: ' + r.galatPdf + ' Gunakan "Cetak pratinjau dari browser" atau buat PDF setelah template diatur.', 'peringatan', 10000);
            st.tab = 'terbit'; st.pilih = s.id; Sesi.muatUlangBoot(); Router.tampilkan({ diam: true });
          }, function (er) { UI.galat(er); });
        };
      },
      bukaPdf: function () { bukaUrl(s.file_url); T('sertifikat.cetak', { id: s.id }).then(function () { Router.tampilkan({ diam: true }); }).catch(function () { }); },
      buatPdf: function (b) { UI.sibuk(b, T('sertifikat.pdf', { id: s.id }, { batasMs: 180000 })).then(function (r) { UI.toast('PDF resmi dibuat.', 'sukses'); bukaUrl(r.url); Router.tampilkan({ diam: true }); }, UI.galat); },
      cetakBrowser: function () { if (s && s.status === 'TERBIT') T('sertifikat.cetak', { id: s.id }).catch(function () { }); Ekspor.cetak(Komponen.sertifikat(d, { kertas: st.kertas }), { kertas: st.kertas, judul: s.nomor || 'Draf sertifikat', tanpaMargin: true }); },
      salinVerif: function () { U.salin(d.verifikasi); },
      cabut: function () { UI.masukan('Cabut ' + s.nomor + '?', { label: 'Alasan pencabutan', panjang: true, wajib: true, bahaya: true, labelTombol: 'Cabut sertifikat', pesan: 'Sertifikat yang dicabut tidak berlaku lagi dan halaman verifikasi QR akan menampilkan status DICABUT. Setelah itu sertifikat baru untuk alat yang sama boleh diterbitkan.' }).then(function (a) { if (a) T('sertifikat.cabut', { id: s.id, alasan: a }).then(function () { UI.toast('Sertifikat dicabut.', 'sukses'); Router.tampilkan({ diam: true }); }, UI.galat); }); },
      surat: function () { st.tab = 'surat'; Router.ke('cetak?tab=surat&baru=1' + (d && d.jo.id ? '&jo_id=' + d.jo.id : '')); }
    });
  }

  function renderSurat(ctx, sert) {
    var st = ctx.st, q = ctx.q;
    return Promise.all([Q('surat.list', {}), Q('master.list', { entitas: 'Instansi' }), Q('master.list', { entitas: 'Kapal' }), Q('job.list', {})]).then(function (h) {
      if (ctx.basi()) return;
      var data = { instansi: h[1].baris, kapal: h[2].baris, jo: h[3].baris }, rows = h[0].baris;
      var tab = '<div class="tab-pil kecil">' + TAB.map(function (t) { return '<button class="' + (st.tab === t[0] ? 'aktif' : '') + '" data-aksi="tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
      ctx.el.innerHTML = Komponen.judul('Penomoran & Cetak', 'Surat permohonan ke instansi berwenang dan surat keluar (A4)', '<button class="tbl" data-aksi="baru">' + ik('plus') + 'Buat Surat</button>') + tab + '<div class="kartu rapat">' + Komponen.tabel({ kolom: [{ k: 'nomor', label: 'Nomor', kelas: 'utama', fmt: function (v) { return v ? '<b class="num">' + esc(v) + '</b>' : '<span class="redup">Draf</span>'; } }, { k: 'perihal', label: 'Perihal', kelas: 'sekunder' }, { k: 'instansi', label: 'Tujuan', kelas: 'sembunyi-hp' }, { k: 'kapal', label: 'Kapal', kelas: 'sembunyi-hp' }, { k: 'tanggal', label: 'Tanggal', kelas: 'sembunyi-hp', fmt: function (v) { return U.tglP(v); } }, { k: 'status', label: 'Status', kelas: 'status-sel', fmt: function (v) { return v === 'TERBIT' ? '<span class="status"><i class="titik t-setuju"></i>Terbit</span>' : '<span class="status"><i class="titik t-draf"></i>Draf</span>'; } }], baris: rows, aksiBaris: 'bukaSurat', kelas: 'hp-kartu', kosongJudul: 'Belum ada surat', kosongPesan: 'Buat surat permohonan untuk Syahbandar/KSOP atau biro klasifikasi.' }) + '</div>';
      ctx.panel.innerHTML = '<div class="panel-judul"><h3>Penomoran Surat</h3></div><div class="kotak-panel kecil" style="line-height:1.7">Nomor surat diberikan otomatis saat diterbitkan:<br><b class="mono">SRT-PM</b> untuk surat permohonan, <b class="mono">SRT-KL</b> untuk surat keluar. Format dapat diatur Superadmin di Pengaturan Aplikasi → Penomoran.</div>';
      ctx.aksi({
        tab: function (b) { st.tab = b.getAttribute('data-t'); st.pilih = null; U.gantiQ('cetak'); Router.tampilkan({ diam: true }); },
        baru: function () { formSurat({}, data); },
        bukaSurat: function (tr) {
          var s = rows.filter(function (r) { return r.id === tr.getAttribute('data-id'); })[0];
          if (s.status === 'TERBIT') { if (s.file_url) bukaUrl(s.file_url); else Q('surat.detail', { id: s.id }).then(function (x) { var i2 = data.instansi.filter(function (y) { return y.id === s.instansi_id; })[0] || {}; UI.modal({ judul: s.nomor, ukuran: 'lebar', isi: Komponen.surat({ status: 'TERBIT', nomor: s.nomor, tanggal: s.tanggal, perihal: s.perihal, lampiran: s.lampiran, kepada: i2.kepada || i2.nama, instansi: i2.nama, alamat: [i2.alamat, i2.kota].filter(Boolean).join(', '), isi: s.isi }), kaki: '<button class="tbl" data-cetak-surat>' + ik('printer') + 'Cetak</button>' }).el.querySelector('[data-cetak-surat]').onclick = function () { Ekspor.cetak(Komponen.surat({ status: 'TERBIT', nomor: s.nomor, tanggal: s.tanggal, perihal: s.perihal, lampiran: s.lampiran, kepada: i2.kepada || i2.nama, instansi: i2.nama, alamat: [i2.alamat, i2.kota].filter(Boolean).join(', '), isi: s.isi }), { kertas: 'A4', tanpaMargin: true }); }; }); }
          else formSurat(Object.assign({}, s), data);
        }
      });
      if (q.baru) ctx.nanti(function () { U.gantiQ('cetak?tab=surat'); formSurat({ jo_id: q.jo_id || '' }, data); });
    });
  }
})(window);
