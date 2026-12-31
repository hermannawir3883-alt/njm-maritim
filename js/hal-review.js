/* hal-review.js — antrean Review & Approval Direktur/QC: setujui / minta revisi per draf sertifikat,
 * pratinjau draf ber-watermark, dan persetujuan pemakaian stok minus. */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  function nilaiTampil(k, v) {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return '-';
    if (k.tipe === 'ya_tidak') return v === 'Y' ? 'Ya' : 'Tidak';
    if (k.tipe === 'bulan_tahun') return BS.formatTanggal(v, (Sesi.boot.pola.DEFAULT || {}).produksi);
    if (k.tipe === 'tanggal') return U.tgl(v);
    if (k.tipe === 'dropdown') { var p = (k.pilihan || []).filter(function (x) { return x.nilai === v; })[0]; return p ? p.label : v; }
    if (Array.isArray(v)) return v.join(', ');
    return v;
  }
  function itemHtml(s, kel, pilih) {
    var u0 = s.unit[0] || {}, def = Sesi.form('inspeksi_' + s.jenis_kode) || { kolom: [] }, foto = [];
    s.unit.forEach(function (u) { (u.foto || []).forEach(function (f) { foto.push(f); }); });
    var detail = s.unit.map(function (u, i) {
      return '<div class="kotak-panel" style="margin-top:10px"><b class="kecil">' + (s.unit.length > 1 ? 'Unit ' + (i + 1) + (u.nomor_seri ? ' · SN ' + esc(u.nomor_seri) : '') : 'Data inspeksi') + '</b><div class="grid3 kecil" style="margin-top:8px;gap:8px 16px">' + def.kolom.filter(function (k) { return k.aktif && k.tipe !== 'unggah_file' && k.kode !== 'katalog_id'; }).map(function (k) { return '<div><div class="redup">' + esc(k.label) + '</div><b style="font-weight:500">' + esc(nilaiTampil(k, u[k.kode])) + '</b></div>'; }).join('') + '</div></div>';
    }).join('');
    return '<div class="kotak-panel" data-item="' + s.id + '" style="background:#fff;border:1px solid ' + (pilih ? 'var(--primer)' : 'var(--garis)') + ';margin-top:12px;cursor:pointer" data-aksi="pilih" data-id="' + s.id + '"><div class="baris-flex"><h3 style="font-size:16px">' + esc(s.jenis_kode) + ' — ' + (s.level === 'SERI' ? 'SN: ' + esc(s.nomor_seri) : esc(s.unit.length) + ' unit (per kapal)') + '</h3><span class="spasi"></span>' + U.pil('SERT', s.status) + '</div>' +
      '<div class="redup kecil" style="margin:6px 0 12px">Teknisi: <b style="color:var(--navy)">' + esc(u0.teknisi_nama || '-') + '</b> &nbsp; Produksi: <b style="color:var(--navy)">' + esc(u0.bulan_produksi ? BS.formatTanggal(u0.bulan_produksi, (Sesi.boot.pola.DEFAULT || {}).produksi) : '-') + '</b> &nbsp; Hasil: <span class="status"><i class="titik t-setuju"></i>' + esc(u0.hasil_label || '-') + '</span></div>' +
      (s.catatan_qc ? '<div class="catatan bahaya" style="margin-bottom:10px">' + ik('alert') + '<span>Catatan revisi sebelumnya: ' + esc(s.catatan_qc) + '</span></div>' : '') +
      (s.status !== 'DISETUJUI' ? '<div class="baris-flex"><button class="tbl hijau" data-aksi="setuju" data-id="' + s.id + '">' + ik('check-circle') + 'Setujui</button><button class="tbl garis-merah" data-aksi="revisi" data-id="' + s.id + '">' + ik('file-pen') + 'Minta Revisi</button><span class="spasi"></span><button class="tbl-teks kecil" data-aksi="rinci" data-id="' + s.id + '">Lihat rincian</button></div>' : '<div class="catatan sukses">' + ik('check') + '<span>Disetujui oleh ' + esc(s.disetujui_oleh || '') + '. Siap diterbitkan di menu Penomoran &amp; Cetak.</span></div>') +
      (foto.length ? '<div class="baris-flex" style="margin-top:12px"><span class="redup kecil">Foto inspeksi:</span>' + foto.slice(0, 6).map(function (f) { return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" style="width:46px;height:46px;border-radius:8px;overflow:hidden;display:block;background:var(--mist)"><img src="' + esc(f.url) + '" alt="' + esc(f.nama) + '" style="width:100%;height:100%;object-fit:cover" loading="lazy" onerror="this.remove()"></a>'; }).join('') + '</div>' : '') +
      '<div data-rinci="' + s.id + '" hidden>' + detail + '</div></div>';
  }

  Router.daftar('review', {
    judul: 'Review & Approval', panel: true,
    muat: function () { return [['review.antrean', {}], ['stok.minusList', {}]]; },
    render: function (ctx) {
      var st = ctx.st; if (ctx.q.tab) st.tab = ctx.q.tab; st.tab = st.tab || 'sertifikat'; st.terbuka = st.terbuka || {};
      return Promise.all([Q('review.antrean', {}), Q('stok.minusList', {})]).then(function (h) {
        if (ctx.basi()) return;
        var a = h[0], mn = h[1].baris, semua = [];
        a.kelompok.forEach(function (k) { k.sertifikat.forEach(function (s) { semua.push({ s: s, k: k }); }); });
        if (!st.pilih || !semua.some(function (x) { return x.s.id === st.pilih; })) st.pilih = (semua.filter(function (x) { return x.s.status === 'MENUNGGU'; })[0] || semua[0] || { s: {} }).s.id;
        var html = Komponen.judul('Review & Approval', 'Antrean verifikasi Direktur Operasional &amp; QC untuk inspeksi kapal yang selesai') + '<div class="baris-flex" style="margin:-6px 0 18px"><span class="chip-info"><i class="titik t-tunggu"></i>' + a.total + ' item menunggu</span></div>';
        html += '<div class="tab-pil kecil"><button class="' + (st.tab === 'sertifikat' ? 'aktif' : '') + '" data-aksi="tab" data-t="sertifikat">Draf Sertifikat <span class="redup">' + a.total + '</span></button><button class="' + (st.tab === 'minus' ? 'aktif' : '') + '" data-aksi="tab" data-t="minus">Stok Minus <span class="redup">' + mn.length + '</span></button></div>';
        if (st.tab === 'minus') {
          html += '<div class="kartu rapat">' + Komponen.tabel({ kolom: [{ k: 'id', label: '', lebar: '40px', fmt: function (v) { return '<input type="checkbox" data-cek-minus value="' + esc(v) + '" aria-label="Pilih">'; } }, { k: 'bahan', label: 'Bahan', kelas: 'utama' }, { k: 'jumlah', label: 'Dipakai', num: true, fmt: function (v, r) { return BS.ribuan(v) + ' ' + esc(r.satuan || ''); } }, { k: 'sisa', label: 'Sisa Stok', num: true, fmt: function (v) { return '<b style="color:var(--telat)">' + BS.ribuan(v) + '</b>'; } }, { k: 'jo_nomor', label: 'Job Order', fmt: function (v, r) { return '<a href="#/job/' + esc(r.jo_id) + '">' + esc(v) + '</a>'; } }, { k: 'teknisi', label: 'Teknisi' }, { k: 'tanggal', label: 'Tanggal', fmt: function (v) { return U.tglP(v); } }], baris: mn, kosongJudul: 'Tidak ada pemakaian stok minus', kosongPesan: 'Pemakaian bahan yang membuat stok di bawah nol akan muncul di sini.' }) + (mn.length ? '<div class="baris-flex" style="padding:16px 20px"><span class="redup kecil spasi">Setujui bila bahan memang sudah dipakai dan stok fisik akan dicatat masuk menyusul.</span><button class="tbl hantu" data-aksi="pilihSemuaMinus">Pilih semua</button><button class="tbl hijau" data-aksi="setujuMinus">' + ik('check') + 'Setujui terpilih</button></div>' : '') + '</div>';
        } else if (!a.kelompok.length) {
          html += '<div class="kartu">' + U.kosong('Antrean kosong', 'Semua inspeksi sudah diputuskan. Draf baru muncul setelah teknisi menekan Ajukan Review.') + '</div>';
        } else {
          a.kelompok.forEach(function (k, i) {
            var buka = st.terbuka[k.jo.id] !== undefined ? st.terbuka[k.jo.id] : i === 0, menunggu = k.sertifikat.filter(function (s) { return s.status === 'MENUNGGU'; });
            html += '<div class="kartu" style="margin-top:16px"><div class="baris-flex" data-aksi="lipat" data-jo="' + k.jo.id + '" style="cursor:pointer;gap:14px" role="button" tabindex="0" aria-expanded="' + buka + '"><span class="tbl-ikon">' + ik('ship') + '</span><div class="spasi"><h3>' + esc(k.jo.kapal) + ' — ' + esc(k.jo.nomor) + '</h3><p class="redup kecil">' + menunggu.length + ' item siap untuk persetujuan QC' + (k.tanpaSertifikat.length ? ' · ' + k.tanpaSertifikat.length + ' unit tidak layak terbit' : '') + '</p></div><span class="chip-info"><i class="titik ' + (menunggu.length ? 't-inspeksi' : 't-setuju') + '"></i>' + menunggu.length + ' item siap</span>' + ik(buka ? 'chevron-up' : 'chevron-down') + '</div>' +
              (buka ? '<div>' + k.sertifikat.map(function (s) { return itemHtml(s, k, s.id === st.pilih); }).join('') +
                (k.tanpaSertifikat.length ? '<div class="catatan peringatan" style="margin-top:12px">' + ik('info') + '<span>Tidak diterbitkan sertifikat (hasil bukan "Lulus"): ' + k.tanpaSertifikat.map(function (u) { return esc(u.jenis_kode + (u.nomor_seri ? ' ' + u.nomor_seri : '')); }).join(', ') + '.</span></div>' : '') +
                '<div class="baris-flex" style="margin-top:14px"><a class="tbl hantu kecil" href="#/job/' + k.jo.id + '">' + ik('external', 'k') + 'Buka lembar kerja</a><span class="spasi"></span>' + (menunggu.length > 1 ? '<button class="tbl hijau" data-aksi="setujuSemua" data-jo="' + k.jo.id + '">' + ik('check-circle') + 'Setujui semua (' + menunggu.length + ')</button>' : '') + (!k.sertifikat.length ? '<button class="tbl" data-aksi="selesaiJo" data-jo="' + k.jo.id + '">' + ik('check') + 'Konfirmasi hasil (tanpa sertifikat)</button>' : '') + '</div></div>' : '') + '</div>';
          });
        }
        ctx.el.innerHTML = html;
        var dipilih = semua.filter(function (x) { return x.s.id === st.pilih; })[0];
        ctx.panel.innerHTML = '<div class="kotak-panel"><div class="baris-flex" style="margin-bottom:12px"><h3>Pratinjau Draf Sertifikat</h3><span class="spasi"></span>' + ik('file-text') + '</div>' + (dipilih ? Komponen.miniSertifikat(dipilih.s, dipilih.k.jo.kapal, dipilih.k.jo.nomor, dipilih.s.unit[0]) + (Sesi.boleh(R.KANTOR) ? '<button class="tbl lembut kecil" style="width:100%;margin-top:10px" data-aksi="pratinjauPenuh" data-id="' + dipilih.s.id + '">' + ik('eye', 'k') + 'Pratinjau ukuran F4</button>' : '') : '<div class="redup kecil">Pilih item untuk melihat pratinjau.</div>') + '</div>' +
          '<div class="kotak-panel" style="background:#fff;border:1px solid var(--garis)"><h3 style="margin-bottom:10px">Catatan Revisi</h3><div class="isian"><textarea id="catatan-qc" rows="4" placeholder="Tulis catatan QC atau instruksi revisi untuk teknisi…" aria-label="Catatan revisi"></textarea></div><button class="tbl" style="width:100%;margin-top:10px" data-aksi="simpanCatatan"' + (dipilih && dipilih.s.status === 'MENUNGGU' ? '' : ' disabled') + '>Kirim Catatan Revisi</button><p class="redup kecil" style="margin-top:8px">Catatan dikirim ke teknisi dan item kembali berstatus Revisi.</p></div>';
        function putus(ids, keputusan, catatan, btn) {
          return UI.sibuk(btn, T('review.putus', { ids: ids, keputusan: keputusan, catatan: catatan }, { sesudah: [['review.antrean', {}]] })).then(function (r) {
            UI.toast(keputusan === 'SETUJU' ? r.jumlah + ' draf disetujui. Siap diterbitkan.' : 'Catatan revisi dikirim ke teknisi.', 'sukses');
            Sesi.muatUlangBoot(); Router.tampilkan({ diam: true });
          }, UI.galat);
        }
        ctx.aksi({
          tab: function (b) { st.tab = b.getAttribute('data-t'); U.gantiQ('review'); Router.tampilkan({ diam: true }); },
          lipat: function (b) { var id = b.getAttribute('data-jo'), skr = b.getAttribute('aria-expanded') === 'true'; st.terbuka[id] = !skr; Router.tampilkan({ diam: true }); },
          pilih: function (el, e) { if (e.target.closest('button, a')) return; st.pilih = el.getAttribute('data-id'); Router.tampilkan({ diam: true }); },
          rinci: function (b) { var r = ctx.el.querySelector('[data-rinci="' + b.getAttribute('data-id') + '"]'); r.hidden = !r.hidden; b.textContent = r.hidden ? 'Lihat rincian' : 'Sembunyikan rincian'; },
          setuju: function (b) { putus([b.getAttribute('data-id')], 'SETUJU', '', b); },
          revisi: function (b) { UI.masukan('Minta revisi', { label: 'Catatan untuk teknisi', panjang: true, wajib: true, placeholder: 'Mis. foto segel HRU belum ada, ulangi uji tekanan…', labelTombol: 'Kirim Revisi', bahaya: true }).then(function (c) { if (c) putus([b.getAttribute('data-id')], 'REVISI', c, b); }); },
          setujuSemua: function (b) { var k = a.kelompok.filter(function (x) { return x.jo.id === b.getAttribute('data-jo'); })[0], ids = k.sertifikat.filter(function (s) { return s.status === 'MENUNGGU'; }).map(function (s) { return s.id; }); UI.konfirmasi('Setujui ' + ids.length + ' draf sertifikat?', 'Semua item ' + esc(k.jo.nomor) + ' akan disetujui dan siap diterbitkan.', { label: 'Setujui semua' }).then(function (ya) { if (ya) putus(ids, 'SETUJU', '', b); }); },
          selesaiJo: function (b) { UI.sibuk(b, T('review.selesaiJo', { jo_id: b.getAttribute('data-jo') })).then(function () { UI.toast('Hasil inspeksi dikonfirmasi.', 'sukses'); Router.tampilkan({ diam: true }); }, UI.galat); },
          simpanCatatan: function (b) { var c = (document.getElementById('catatan-qc') || {}).value || ''; if (!c.trim()) { UI.toast('Tulis catatan revisi dahulu.', 'peringatan'); return; } putus([st.pilih], 'REVISI', c.trim(), b); },
          pratinjauPenuh: function (b) { Q('sertifikat.detail', { id: b.getAttribute('data-id') }).then(function (d) { UI.modal({ judul: 'Pratinjau draf (F4)', ukuran: 'lebar', isi: Komponen.sertifikat(d, { kertas: 'F4' }), kaki: '<button class="tbl" data-tutup>Tutup</button>' }); }, UI.galat); },
          pilihSemuaMinus: function () { var c = U.$$('[data-cek-minus]', ctx.el), semua = c.every(function (x) { return x.checked; }); c.forEach(function (x) { x.checked = !semua; }); },
          setujuMinus: function (b) { var ids = U.$$('[data-cek-minus]:checked', ctx.el).map(function (c) { return c.value; }); if (!ids.length) { UI.toast('Centang pemakaian yang disetujui.', 'peringatan'); return; } UI.sibuk(b, T('stok.minusSetujui', { ids: ids })).then(function (r) { UI.toast(r.jumlah + ' pemakaian minus disetujui.', 'sukses'); Sesi.muatUlangBoot(); Router.tampilkan({ diam: true }); }, UI.galat); }
        });
      });
    }
  });
})(window);
