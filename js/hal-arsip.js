/* hal-arsip.js — Arsip Sertifikat Tervalidasi: unggah berkas kantor (PDF/DOCX/XLSX/scan) beserta
 * metadata, terkunci setelah diunggah; pencarian gabungan dengan sertifikat yang terbit dari sistem. */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  function ikonBerkas(m) { return /pdf/.test(m) ? 'file-text' : /sheet|excel/.test(m) ? 'file-sheet' : /image/.test(m) ? 'image' : 'file'; }
  function ukuran(n) { n = +n || 0; return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n > 1024 ? Math.round(n / 1024) + ' KB' : n ? n + ' B' : ''; }

  function formUnggah(kapal, kapalId) {
    var jenis = Sesi.jenis().filter(function (j) { return j.aktif; }), berkas = null;
    var l = UI.laci({ judul: 'Unggah Sertifikat Tervalidasi', isi: '<div class="form" data-form-arsip>' +
      '<label class="zona-unggah besar" data-zona>' + ik('cloud-upload', 'b') + '<span>Seret berkas ke sini atau klik untuk memilih</span><small>PDF, DOCX, XLSX, JPG/PNG hasil scan · maks. 15 MB</small><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,image/*" hidden></label><div data-berkas-info></div>' +
      '<div class="isian" data-kode="nomor_sertifikat"><label>Nomor sertifikat<span class="wajib">*</span></label><input name="nomor_sertifikat" placeholder="Mis. 001/CERT-ILR/XII/2025"></div>' +
      '<div class="isian" data-kode="kapal_id"><label>Kapal<span class="wajib">*</span></label><select name="kapal_id"><option value="">— Pilih kapal —</option>' + kapal.map(function (k) { return '<option value="' + esc(k.id) + '"' + (k.id === kapalId ? ' selected' : '') + '>' + esc(k.nama + (k.imo ? ' · IMO ' + k.imo : '')) + '</option>'; }).join('') + '</select></div>' +
      '<div class="grid2"><div class="isian" data-kode="jenis_kode"><label>Jenis alat<span class="wajib">*</span></label><select name="jenis_kode"><option value="">— Pilih —</option>' + jenis.map(function (j) { return '<option value="' + j.kode + '" data-level="' + j.level_terbit + '">' + esc(j.kode + ' — ' + j.nama) + '</option>'; }).join('') + '</select></div>' +
      '<div class="isian" data-kode="tanggal_sertifikat"><label>Tanggal sertifikat<span class="wajib">*</span></label><input type="date" name="tanggal_sertifikat"></div></div>' +
      '<div class="isian" data-kode="nomor_seri" data-seri hidden><label>Nomor seri alat<span class="wajib">*</span></label><input name="nomor_seri"><span class="bantu">Wajib untuk ILR & HRU (sertifikat per nomor seri).</span></div>' +
      '<div class="isian" data-kode="catatan"><label>Catatan</label><textarea name="catatan" rows="2"></textarea></div>' +
      '<div class="catatan info">' + ik('lock') + '<span>Setelah diunggah, berkas dan datanya terkunci (tidak dapat diubah) dan hanya bisa dicari serta diunduh ulang.</span></div></div>',
      kaki: '<button class="tbl hantu" data-tutup>Batal</button><button class="tbl" data-unggah>' + ik('upload') + 'Unggah &amp; Arsipkan</button>' });
    var root = l.el, zona = root.querySelector('[data-zona]'), inp = zona.querySelector('input');
    var pilih = function (f) { if (!f) return; berkas = f; root.querySelector('[data-berkas-info]').innerHTML = '<div class="berkas-item">' + ik(ikonBerkas(f.type)) + '<span class="spasi">' + esc(f.name) + '</span><span class="redup">' + ukuran(f.size) + '</span></div>'; var n = root.querySelector('[name=nomor_sertifikat]'); if (!n.value) n.value = f.name.replace(/\.[^.]+$/, '').replace(/_/g, '/'); };
    inp.onchange = function () { pilih(inp.files[0]); };
    ['dragover', 'dragenter'].forEach(function (e) { zona.addEventListener(e, function (ev) { ev.preventDefault(); zona.classList.add('seret'); }); });
    ['dragleave', 'drop'].forEach(function (e) { zona.addEventListener(e, function (ev) { ev.preventDefault(); zona.classList.remove('seret'); }); });
    zona.addEventListener('drop', function (ev) { pilih(ev.dataTransfer.files[0]); });
    root.querySelector('[name=jenis_kode]').onchange = function (e) { var o = e.target.selectedOptions[0]; root.querySelector('[data-seri]').hidden = !(o && o.getAttribute('data-level') === 'SERI'); };
    root.querySelector('[data-unggah]').onclick = function (e) {
      var d = {}, g = {}; U.$$('[name]', root).forEach(function (x) { d[x.name] = x.value.trim(); });
      ['nomor_sertifikat', 'kapal_id', 'jenis_kode', 'tanggal_sertifikat'].forEach(function (k) { if (!d[k]) g[k] = 'Wajib diisi.'; });
      if (!root.querySelector('[data-seri]').hidden && !d.nomor_seri) g.nomor_seri = 'Wajib untuk jenis ini.';
      if (!berkas) { UI.toast('Pilih berkas sertifikat terlebih dahulu.', 'peringatan'); return; }
      if (Object.keys(g).length) { Komponen.tandaiGalat(root, g); return; }
      var b = e.currentTarget;
      UI.sibuk(b, Unggah.kirim(berkas, 'ARSIP').then(function (info) { d.file = info; return T('arsip.simpan', { data: d }); })).then(function () { l.tutup(); UI.toast('Sertifikat diarsipkan dan dikunci.', 'sukses'); Router.muatUlang(); }, function (er) { UI.galat(er, root); });
    };
  }

  Router.daftar('arsip', {
    judul: 'Arsip Sertifikat', panel: true,
    muat: function () { return [['arsip.list', {}], ['master.list', { entitas: 'Kapal' }]]; },
    render: function (ctx) {
      var st = ctx.st, q = ctx.q; if (q.kapal_id) st.kapal = q.kapal_id; st.sumber = st.sumber || '';
      return Promise.all([Q('arsip.list', {}), Q('master.list', { entitas: 'Kapal' })]).then(function (h) {
        if (ctx.basi()) return;
        var semua = h[0].baris, kapal = h[1].baris;
        var rows = semua.filter(function (r) { return (!st.sumber || r.sumber === st.sumber) && (!st.jenis || r.jenis_kode === st.jenis) && (!st.kapal || r.kapal_id === st.kapal); });
        ctx.el.innerHTML = Komponen.judul('Arsip Sertifikat Tervalidasi', 'Berkas sertifikat resmi yang sudah tervalidasi sebagai arsip kantor', '<button class="tbl" data-aksi="unggah">' + ik('upload') + 'Unggah Sertifikat</button>') +
          '<label class="zona-unggah besar" data-aksi="unggah" style="margin-bottom:20px">' + ik('cloud-upload', 'b') + '<span>Seret &amp; lepas atau klik untuk mengunggah sertifikat tervalidasi</span><small>PDF, DOCX, XLSX, atau gambar hasil scan · metadata wajib diisi · berkas dikunci setelah unggah</small></label>' +
          '<div class="tab-pil kecil">' + [['', 'Semua'], ['UNGGAH', 'Unggahan Kantor'], ['SISTEM', 'Terbit dari Sistem']].map(function (t) { return '<button class="' + (st.sumber === t[0] ? 'aktif' : '') + '" data-aksi="sumber" data-s="' + t[0] + '">' + t[1] + ' <span class="redup">' + semua.filter(function (r) { return !t[0] || r.sumber === t[0]; }).length + '</span></button>'; }).join('') + '</div>' +
          '<div class="kartu rapat"><div class="baris-flex" style="padding:14px 18px;border-bottom:1px solid var(--garis)"><div class="inp-ikon spasi" style="min-width:180px">' + ik('search') + '<input class="inp" data-aksi="cari" data-ev="input" placeholder="Cari nomor sertifikat, kapal, nomor seri, tanggal…" aria-label="Cari"></div><select class="inp" style="width:auto" data-aksi="jenis" aria-label="Jenis"><option value="">Semua jenis</option>' + Sesi.jenis().map(function (j) { return '<option value="' + j.kode + '"' + (st.jenis === j.kode ? ' selected' : '') + '>' + j.kode + '</option>'; }).join('') + '</select><select class="inp" style="width:auto;max-width:200px" data-aksi="kapal" aria-label="Kapal"><option value="">Semua kapal</option>' + kapal.map(function (k) { return '<option value="' + esc(k.id) + '"' + (st.kapal === k.id ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select></div>' +
          Komponen.tabel({ kolom: [
            { k: 'nomor_sertifikat', label: 'No. Sertifikat', kelas: 'utama', fmt: function (v, r) { return '<span class="baris-flex" style="flex-wrap:nowrap">' + ik(ikonBerkas(r.jenis_berkas)) + '<b class="num">' + esc(v || '-') + '</b></span>'; } },
            { k: 'kapal', label: 'Kapal', kelas: 'sekunder' }, { k: 'jenis_kode', label: 'Jenis', kelas: 'sembunyi-hp' }, { k: 'nomor_seri', label: 'Nomor Seri', kelas: 'sembunyi-hp' },
            { k: 'tanggal_sertifikat', label: 'Tanggal', kelas: 'sembunyi-hp', fmt: function (v) { return U.tglP(v); } },
            { k: 'sumber', label: 'Sumber', kelas: 'sembunyi-hp', fmt: function (v, r) { return v === 'SISTEM' ? (r.status_validasi === 'DICABUT' ? '<span class="pil p-merah">Dicabut</span>' : '<span class="pil p-biru">Sistem</span>') : '<span class="pil p-hijau">' + ik('lock', 'k') + 'Terkunci</span>'; } },
            { k: 'id', label: '', kelas: 'aksi', fmt: function (v, r) { return r.file_url || r.file_id ? '<button class="tbl-ikon kecil" data-aksi="unduh" data-id="' + esc(v) + '" aria-label="Unduh">' + ik('download', 'k') + '</button>' : '<span class="redup kecil">belum ada PDF</span>'; } }
          ], baris: rows, kelas: 'hp-kartu', kosongJudul: 'Belum ada arsip', kosongPesan: 'Unggah sertifikat tervalidasi pertama Anda.' }) + '</div>';
        var hari = BS.hariIni();
        ctx.panel.innerHTML = '<div class="panel-judul"><h3>Ringkasan Arsip</h3></div><div class="kpi-baris"><div class="kpi"><small>Unggahan kantor</small><b>' + semua.filter(function (r) { return r.sumber === 'UNGGAH'; }).length + '</b></div><div class="kpi"><small>Terbit sistem</small><b>' + semua.filter(function (r) { return r.sumber === 'SISTEM'; }).length + '</b></div></div><div class="panel-judul"><h3>Unggahan Terbaru</h3></div><div class="daftar-orang">' + semua.filter(function (r) { return r.sumber === 'UNGGAH'; }).slice(0, 5).map(function (r) { return '<div class="orang"><span class="tbl-ikon kecil">' + ik(ikonBerkas(r.jenis_berkas), 'k') + '</span><span class="info"><b>' + esc(r.nomor_sertifikat) + '</b><small>' + esc(r.kapal + ' · ' + (r.pengunggah || '')) + '</small></span></div>'; }).join('') + '</div><div class="kotak-panel kecil redup" style="margin-top:14px;line-height:1.6">' + ik('lock', 'k') + ' Arsip bersifat permanen untuk menjaga keaslian dokumen. Bila salah unggah, unggah ulang dengan catatan koreksi.</div>';
        ctx.aksi({
          unggah: function (el, e) { e.preventDefault(); formUnggah(kapal, st.kapal); },
          sumber: function (b) { st.sumber = b.getAttribute('data-s'); Router.tampilkan({ diam: true }); },
          jenis: function (s) { st.jenis = s.value; Router.tampilkan({ diam: true }); },
          kapal: function (s) { st.kapal = s.value; U.gantiQ('arsip'); Router.tampilkan({ diam: true }); },
          cari: function (i) { var t = BS.normal(i.value); U.$$('tbody tr', ctx.el).forEach(function (tr) { tr.hidden = !!t && BS.normal(tr.textContent).indexOf(t) < 0; }); },
          unduh: function (b) {
            var r = semua.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
            if (r.file_url && !/^data:/.test(r.file_url)) { w.open(r.file_url.replace(/thumbnail\?id=([^&]+).*/, 'file/d/$1/view'), '_blank', 'noopener'); return; }
            UI.sibuk(b, API.panggil('berkas.ambil', { id: r.file_id })).then(function (f) { Ekspor.unduhB64(f.data, f.nama, f.mime); }, UI.galat);
          }
        });
        if (q.unggah) ctx.nanti(function () { U.gantiQ('arsip'); formUnggah(kapal, st.kapal); });
      });
    }
  });
})(window);
