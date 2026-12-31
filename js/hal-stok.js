/* hal-stok.js — Stok Workshop: ringkasan stok & peringatan minimum, bahan masuk (dengan nota),
 * bahan terpakai otomatis dari inspeksi teknisi, kartu stok per bahan (ekspor Excel). */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  var TAB = [['ringkasan', 'Ringkasan'], ['masuk', 'Bahan Masuk'], ['terpakai', 'Bahan Terpakai'], ['kartu', 'Kartu Stok']];
  function bulanIni() { var h = BS.hariIni(); return { dari: h.slice(0, 8) + '01', sampai: h }; }

  function formMasuk(bahan, pilih, sisip) {
    return '<form class="form" data-form-masuk novalidate><div class="isian" data-kode="bahan_id"><label>Bahan<span class="wajib">*</span></label><select name="bahan_id"><option value="">— Pilih bahan —</option>' + bahan.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === pilih ? ' selected' : '') + '>' + esc(b.nama) + ' (' + esc(b.satuan || '') + ')</option>'; }).join('') + '</select></div>' +
      '<div class="grid2"><div class="isian" data-kode="jumlah"><label>Jumlah diterima<span class="wajib">*</span></label><input name="jumlah" inputmode="decimal" placeholder="0"></div><div class="isian" data-kode="harga_beli"><label>Harga beli / satuan</label><input name="harga_beli" inputmode="numeric" placeholder="Rp"></div></div>' +
      '<div class="isian" data-kode="supplier"><label>Supplier</label><input name="supplier"></div><div class="grid2"><div class="isian" data-kode="nomor_nota"><label>No. nota</label><input name="nomor_nota"></div><div class="isian" data-kode="tanggal"><label>Tanggal</label><input type="date" name="tanggal" value="' + BS.hariIni() + '"></div></div>' +
      '<div class="isian"><label>Nota / invoice supplier</label><div data-unggah="NOTA" data-nilai="[]"><div class="galeri" data-galeri></div><label class="zona-unggah">' + ik('cloud-upload') + '<span>Unggah nota supplier</span><small>PDF, JPG, atau PNG (maks. 5 MB)</small><input type="file" accept="image/*,application/pdf" hidden></label></div></div>' +
      '<button class="tbl besar" type="submit">' + ik('save') + 'Simpan Stok Masuk</button></form>';
  }
  function pasangMasuk(root, selesai) {
    Form.pasang(root);
    var f = root.querySelector('[data-form-masuk]');
    f.onsubmit = function (e) {
      e.preventDefault(); var d = {}; U.$$('[name]', f).forEach(function (x) { d[x.name] = x.value.trim(); });
      var nota = BS.json(f.querySelector('[data-unggah]').getAttribute('data-nilai'), []).filter(function (x) { return x.id; }); if (nota[0]) d.file_nota = nota[0];
      if (Form.sedangUnggah(f)) { UI.toast('Tunggu nota selesai diunggah.', 'peringatan'); return; }
      UI.sibuk(f.querySelector('[type=submit]'), T('stok.masuk', { data: d }, { sesudah: [['stok.ringkasan', {}]] })).then(function (r) { UI.toast('Stok masuk dicatat. Sisa sekarang ' + BS.ribuan(r.sisa) + '.', 'sukses'); Sesi.muatUlangBoot(); if (selesai) selesai(); Router.tampilkan({ diam: true }); }, function (er) { UI.galat(er, f); });
    };
  }

  Router.daftar('stok', {
    judul: 'Stok Workshop', panel: true,
    muat: function () { return [['stok.ringkasan', {}]]; },
    render: function (ctx) {
      var st = ctx.st, q = ctx.q, keu = Sesi.boleh(R.KEU), kantor = Sesi.boleh(R.KANTOR);
      st.tab = kantor ? (st.tab || 'ringkasan') : 'ringkasan'; st.rentang = st.rentang || bulanIni();
      return Q('stok.ringkasan', {}).then(function (sr) {
        if (ctx.basi()) return;
        var bahan = sr.baris, menipis = bahan.filter(function (b) { return b.status !== 'NORMAL'; });
        var pr;
        if (st.tab === 'masuk') pr = Q('stok.masukList', st.rentang);
        else if (st.tab === 'terpakai') pr = Q('stok.terpakaiList', st.rentang);
        else if (st.tab === 'kartu') { st.kartu = st.kartu || (bahan[0] || {}).id; pr = st.kartu ? Q('stok.kartu', { bahan_id: st.kartu, dari: st.rentang.dari, sampai: st.rentang.sampai }) : Promise.resolve(null); }
        return Promise.resolve(pr).then(function (x) {
          if (ctx.basi()) return;
          var html = Komponen.judul('Stok Workshop', esc(Sesi.boot.branding.NAMA_PERUSAHAAN) + ' — Suku Cadang LSA &amp; FFA');
          if (kantor) html += '<div class="tab-pil">' + TAB.map(function (t) { return '<button class="' + (st.tab === t[0] ? 'aktif' : '') + '" data-aksi="tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
          var rentang = '<div class="baris-flex"><label class="kecil redup" for="s-dari">Dari</label><input id="s-dari" class="inp kecil" type="date" style="width:auto" data-aksi="dari" value="' + st.rentang.dari + '"><label class="kecil redup" for="s-sampai">s.d.</label><input id="s-sampai" class="inp kecil" type="date" style="width:auto" data-aksi="sampai" value="' + st.rentang.sampai + '"></div>';
          if (st.tab === 'ringkasan') {
            html += '<div class="kartu"><div class="kartu-kepala"><h3>Ringkasan Bahan Workshop</h3><p>' + bahan.length + ' bahan aktif' + (sr.nilaiTotal !== null && sr.nilaiTotal !== undefined ? ' · nilai stok ' + U.uang(sr.nilaiTotal) : '') + '</p></div>' + Komponen.tabel({ kolom: [
              { k: 'nama', label: 'Nama Bahan', kelas: 'utama', fmt: function (v, r) { return esc(v) + (r.kode ? '<div class="redup kecil">' + esc(r.kode) + '</div>' : ''); } },
              { k: 'kategori', label: 'Kategori', kelas: 'sembunyi-hp' }, { k: 'satuan', label: 'Satuan', kelas: 'sembunyi-hp' },
              { k: 'sisa', label: 'Sisa Stok', kelas: 'sekunder', fmt: function (v, r) { return '<span class="baris-flex" style="flex-wrap:nowrap;gap:12px"><span class="progres ' + (r.status === 'NORMAL' ? '' : 'merah') + '" style="width:90px"><i style="width:' + Math.max(4, r.persen) + '%"></i></span><b class="num">' + BS.ribuan(v) + '</b></span>'; } },
              { k: 'stok_minimum', label: 'Minimum', num: true, kelas: 'sembunyi-hp' }
            ].concat(keu ? [{ k: 'harga_rata', label: 'Harga Rata²', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return v ? U.uang(v) : '-'; } }] : []).concat([{ k: 'status', label: 'Status', kelas: 'status-sel', fmt: function (v) { return U.pil('STOK', v); } }]), baris: bahan, kelas: 'hp-kartu', kosongJudul: 'Belum ada bahan', kosongPesan: 'Tambahkan bahan di Data Master → Bahan.', kosongTombol: kantor ? '<a class="tbl" href="#/master?tab=Bahan&baru=1">' + ik('plus') + 'Tambah bahan</a>' : '' }) + '</div>';
          } else if (st.tab === 'masuk') {
            html += '<div class="kartu"><div class="kartu-kepala"><h3>Bahan Masuk</h3>' + rentang + '</div>' + Komponen.tabel({ kolom: [{ k: 'tanggal', label: 'Tanggal', fmt: function (v) { return U.tglP(v); } }, { k: 'bahan', label: 'Bahan', kelas: 'utama' }, { k: 'jumlah', label: 'Jumlah', num: true, fmt: function (v, r) { return BS.ribuan(v) + ' ' + esc(r.satuan); } }, { k: 'harga_beli', label: 'Harga', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return v ? U.uang(v) : '-'; } }, { k: 'total', label: 'Total', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return v ? U.uang(v) : '-'; } }, { k: 'supplier', label: 'Supplier', kelas: 'sembunyi-hp' }, { k: 'nomor_nota', label: 'Nota', kelas: 'sembunyi-hp', fmt: function (v, r) { return r.file_nota && r.file_nota.url ? '<a href="' + esc(r.file_nota.lihat || r.file_nota.url) + '" target="_blank" rel="noopener">' + esc(v || 'Lihat') + '</a>' : esc(v || '-'); } }, { k: 'pencatat', label: 'Dicatat', kelas: 'sembunyi-hp' }], baris: x.baris, kelas: 'hp-kartu', kosongJudul: 'Tidak ada bahan masuk pada rentang ini' }) + '</div>';
          } else if (st.tab === 'terpakai') {
            html += '<div class="kartu"><div class="kartu-kepala"><h3>Bahan Terpakai</h3>' + rentang + '</div><p class="redup kecil" style="margin:-6px 0 12px">Tercatat otomatis dari data inspeksi teknisi. Koreksi dilakukan di lembar kerja Job Order (riwayat tetap tersimpan di Kartu Stok).</p>' + Komponen.tabel({ kolom: [{ k: 'tanggal', label: 'Tanggal', fmt: function (v) { return U.tglP(v); } }, { k: 'bahan', label: 'Bahan', kelas: 'utama' }, { k: 'jumlah', label: 'Jumlah', num: true, fmt: function (v, r) { return BS.ribuan(v) + ' ' + esc(r.satuan); } }, { k: 'jo_nomor', label: 'Job Order', fmt: function (v, r) { return '<a href="#/job/' + esc(r.jo_id) + '">' + esc(v) + '</a>'; } }, { k: 'kapal', label: 'Kapal', kelas: 'sembunyi-hp' }, { k: 'unit', label: 'Unit', kelas: 'sembunyi-hp' }, { k: 'teknisi', label: 'Teknisi', kelas: 'sembunyi-hp' }, { k: 'minus', label: '', kelas: 'sembunyi-hp', fmt: function (v, r) { return v === 'MENUNGGU' ? '<span class="pil p-kuning">Minus · menunggu QC</span>' : v === 'DISETUJUI' ? '<span class="pil p-abu" title="Disetujui ' + esc(r.minus_oleh) + '">Minus disetujui</span>' : ''; } }], baris: x.baris, kelas: 'hp-kartu', kosongJudul: 'Belum ada pemakaian pada rentang ini' }) + '</div>';
          } else {
            html += '<div class="kartu"><div class="kartu-kepala"><div class="baris-flex"><select class="inp" style="width:auto;min-width:220px" data-aksi="pilihKartu" aria-label="Bahan">' + bahan.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === st.kartu ? ' selected' : '') + '>' + esc(b.nama) + '</option>'; }).join('') + '</select>' + rentang + '</div>' + (x ? '<button class="tbl garis kecil" data-aksi="eksporKartu">' + ik('file-sheet', 'k') + 'Ekspor Excel</button>' : '') + '</div>' +
              (x ? '<div class="kpi-baris" style="margin-bottom:14px"><div class="kpi"><small>Saldo awal</small><b>' + BS.ribuan(x.saldoAwal) + '</b></div><div class="kpi"><small>Masuk</small><b class="hijau">+' + BS.ribuan(x.baris.reduce(function (n, r) { return n + r.masuk; }, 0)) + '</b></div><div class="kpi"><small>Keluar</small><b class="merah">−' + BS.ribuan(x.baris.reduce(function (n, r) { return n + r.keluar; }, 0)) + '</b></div><div class="kpi"><small>Saldo akhir</small><b>' + BS.ribuan(x.saldoAkhir) + ' ' + esc(x.bahan.satuan || '') + '</b></div></div>' + Komponen.tabel({ kolom: [{ k: 'tanggal', label: 'Tanggal', fmt: function (v) { return U.tglP(v); } }, { k: 'ket', label: 'Keterangan', kelas: 'utama' }, { k: 'masuk', label: 'Masuk', num: true, fmt: function (v) { return v ? '<span style="color:var(--setuju)">+' + BS.ribuan(v) + '</span>' : ''; } }, { k: 'keluar', label: 'Keluar', num: true, fmt: function (v) { return v ? '<span style="color:var(--telat)">−' + BS.ribuan(v) + '</span>' : ''; } }, { k: 'saldo', label: 'Saldo', num: true, fmt: function (v) { return '<b>' + BS.ribuan(v) + '</b>'; } }], baris: x.baris, kelas: 'rapat', kosongJudul: 'Tidak ada mutasi pada rentang ini' }) : U.kosong('Belum ada bahan', '')) + '</div>';
          }
          ctx.el.innerHTML = html;
          var p = '';
          if (keu) p += '<div class="kotak-panel"><div class="baris-flex" style="margin-bottom:12px"><h3>Catat Bahan Masuk</h3><span class="spasi"></span>' + ik('plus') + '</div>' + formMasuk(bahan, q.masuk || st.prefill) + '</div>';
          p += '<div class="panel-judul"><h3>Peringatan Stok Menipis</h3>' + (menipis.length ? '<span class="pil p-merah">' + menipis.length + ' item</span>' : '') + '</div>' + (menipis.length ? '<div style="display:grid;gap:10px">' + menipis.slice(0, 8).map(function (b) { return '<div class="kotak-panel baris-flex" style="background:#fff;border:1px solid var(--garis);padding:12px 14px"><div class="spasi"><b style="font-weight:500">' + esc(b.nama) + '</b><div class="kecil" style="color:var(--telat)">' + BS.ribuan(b.sisa) + ' / ' + BS.ribuan(b.stok_minimum) + ' ' + esc(b.satuan || '') + '</div></div>' + (keu ? '<button class="tbl-ikon kecil" data-aksi="prefill" data-id="' + esc(b.id) + '" aria-label="Catat masuk ' + esc(b.nama) + '">' + ik('plus', 'k') + '</button>' : '') + '</div>'; }).join('') + '</div>' : '<div class="kotak-panel redup kecil">' + ik('check-circle', 'k') + ' Semua stok di atas minimum.</div>');
          ctx.panel.innerHTML = p;
          if (keu) ctx.nanti(function () { pasangMasuk(ctx.panel); if (q.masuk) { U.gantiQ('stok'); if (window.innerWidth < 1200) { var l = UI.laci({ judul: 'Catat Bahan Masuk', isi: formMasuk(bahan, q.masuk) }); pasangMasuk(l.el, l.tutup); } else { var j = ctx.panel.querySelector('[name=jumlah]'); if (j) j.focus(); } } });
          ctx.aksi({
            tab: function (b) { st.tab = b.getAttribute('data-t'); Router.tampilkan({ diam: true }); },
            dari: function (i) { st.rentang = { dari: i.value, sampai: st.rentang.sampai }; Router.tampilkan({ diam: true }); },
            sampai: function (i) { st.rentang = { dari: st.rentang.dari, sampai: i.value }; Router.tampilkan({ diam: true }); },
            pilihKartu: function (s) { st.kartu = s.value; Router.tampilkan({ diam: true }); },
            prefill: function (b) { st.prefill = b.getAttribute('data-id'); if (window.innerWidth < 1200) { var l = UI.laci({ judul: 'Catat Bahan Masuk', isi: formMasuk(bahan, st.prefill) }); pasangMasuk(l.el, l.tutup); } else { ctx.panel.querySelector('[name=bahan_id]').value = st.prefill; ctx.panel.querySelector('[name=jumlah]').focus(); } },
            eksporKartu: function () { var kol = [{ kode: 'tanggal', label: 'Tanggal' }, { kode: 'ket', label: 'Keterangan' }, { kode: 'masuk', label: 'Masuk', tipe: 'angka' }, { kode: 'keluar', label: 'Keluar', tipe: 'angka' }, { kode: 'saldo', label: 'Saldo', tipe: 'angka' }]; Ekspor.unduh(Ekspor.xlsx('Kartu Stok ' + x.bahan.nama + ' (' + st.rentang.dari + ' s.d. ' + st.rentang.sampai + ')', kol, x.baris), 'Kartu Stok ' + x.bahan.nama.replace(/[^\w ]+/g, '') + '.xlsx'); }
          });
        });
      });
    }
  });
})(window);
