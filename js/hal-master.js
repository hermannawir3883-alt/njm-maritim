/* hal-master.js — Data Master: klien, kapal, instansi, katalog alat per jenis, bahan workshop.
 * Edit cepat di panel kanan (desktop) atau laci (tablet/HP). Kolom formulir mengikuti Pengaturan Form. */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  var TAB = [['Klien', 'Klien', 'klien'], ['Kapal', 'Kapal', 'kapal'], ['Instansi', 'Instansi', 'instansi'], ['Katalog', 'Katalog Alat', ''], ['Bahan', 'Bahan', 'bahan']];
  function entitas(st) { return st.tab === 'Katalog' ? 'Katalog_' + st.sub : st.tab; }
  function formKode(st) { return st.tab === 'Katalog' ? 'katalog_' + st.sub : (TAB.filter(function (t) { return t[0] === st.tab; })[0] || [])[2]; }
  function aktifP(v) { return v === 'N' ? '<span class="status"><i class="titik t-abu"></i>Nonaktif</span>' : '<span class="status"><i class="titik t-setuju"></i>Aktif</span>'; }
  function kolom(st) {
    var j = Sesi.jenis(st.sub) || {};
    switch (st.tab) {
      case 'Klien': return [{ k: 'nama', label: 'Nama Perusahaan', kelas: 'utama' }, { k: 'kota', label: 'Kota', kelas: 'sekunder' }, { k: 'pic', label: 'PIC', kelas: 'sembunyi-hp' }, { k: 'hp', label: 'HP / WA', kelas: 'sembunyi-hp' }, { k: 'aktif', label: 'Status', kelas: 'status-sel', fmt: aktifP }];
      case 'Kapal': return [{ k: 'nama', label: 'Nama Kapal', kelas: 'utama' }, { k: 'imo', label: 'IMO', kelas: 'sekunder num' }, { k: 'gt', label: 'GT', num: true, kelas: 'sembunyi-hp' }, { k: 'bendera', label: 'Bendera', kelas: 'sembunyi-hp' }, { k: 'klien_nama', label: 'Klien', kelas: 'sembunyi-hp' }, { k: 'aktif', label: 'Status', kelas: 'status-sel', fmt: aktifP }];
      case 'Instansi': return [{ k: 'nama', label: 'Nama Instansi', kelas: 'utama' }, { k: 'jenis', label: 'Jenis', kelas: 'sekunder' }, { k: 'kota', label: 'Kota', kelas: 'sembunyi-hp' }, { k: 'kepada', label: 'Kepada Yth.', kelas: 'sembunyi-hp' }, { k: 'aktif', label: 'Status', kelas: 'status-sel', fmt: aktifP }];
      case 'Bahan': return [{ k: 'kode', label: 'Kode', kelas: 'sembunyi-hp' }, { k: 'nama', label: 'Nama Bahan', kelas: 'utama' }, { k: 'kategori', label: 'Kategori', kelas: 'sekunder' }, { k: 'stok', label: 'Stok', num: true, kelas: 'sembunyi-hp', fmt: function (v, r) { return BS.ribuan(v) + ' ' + esc(r.satuan || ''); } }, { k: 'stok_minimum', label: 'Minimum', num: true, kelas: 'sembunyi-hp' }, { k: 'status_stok', label: 'Status', kelas: 'status-sel', fmt: function (v) { return U.pil('STOK', v); } }];
      default: return [{ k: 'kode', label: 'Kode', kelas: 'utama mono' }, { k: 'nama', label: 'Nama Alat', kelas: 'sekunder' }, { k: 'merk', label: 'Merk / Model', kelas: 'sembunyi-hp', fmt: function (v, r) { return esc([v, r.model].filter(Boolean).join(' / ') || '-'); } }, { k: 'harga_dasar', label: 'Harga Dasar', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return v ? U.uang(v) : '-'; } }, { k: 'id', label: 'Level Sertifikat', kelas: 'sembunyi-hp', fmt: function () { return '<span class="pil p-biru">' + (j.level_terbit === 'SERI' ? 'Per Nomor Seri' : 'Per Kapal') + '</span>'; } }, { k: 'aktif', label: 'Status', kelas: 'status-sel', fmt: aktifP }];
    }
  }

  Router.daftar('master', {
    judul: 'Data Master', panel: true,
    muat: function (q) { var st = w.HST.master || {}, tab = (q && q.tab) || st.tab || 'Klien'; return [['master.list', { entitas: tab === 'Katalog' ? 'Katalog_' + (st.sub || 'ILR') : tab, semua: true }]]; },
    render: function (ctx) {
      var st = ctx.st, q = ctx.q, bisa = Sesi.boleh(R.KANTOR);
      if (q.tab) st.tab = q.tab; st.tab = st.tab || 'Klien';
      st.sub = st.sub || ((Sesi.jenis().filter(function (j) { return j.aktif; })[0] || {}).kode || 'ILR');
      if (q.id) st.pilih = q.id;
      if (q.baru && bisa) { st.pilih = '__baru'; }
      var ent = entitas(st), fk = formKode(st), def = Sesi.form(fk);
      var perlu = [Q('master.list', { entitas: ent, semua: true })];
      if (st.tab === 'Kapal') perlu.push(Q('master.list', { entitas: 'Klien' }));
      return Promise.all(perlu).then(function (h) {
        if (ctx.basi()) return;
        var data = h[0].baris, klien = h[1] ? h[1].baris : [], qq = BS.normal(st.cari || '');
        var tampil = data.filter(function (r) { return (st.filter === 'semua' || r.aktif !== 'N') && (!qq || BS.normal(Object.keys(r).map(function (k) { return typeof r[k] === 'object' ? '' : r[k]; }).join(' ')).indexOf(qq) >= 0); });
        var labelTab = (TAB.filter(function (t) { return t[0] === st.tab; })[0] || [])[1];
        var html = Komponen.judul('Data Master', '', '<span class="redup kecil">' + esc(Sesi.boot.branding.NAMA_PERUSAHAAN) + '</span>');
        html += '<div class="tab-pil" role="tablist">' + TAB.map(function (t) { return '<button role="tab" aria-selected="' + (st.tab === t[0]) + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '" data-aksi="tab" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
        if (st.tab === 'Katalog') html += '<div class="tab-pil kecil">' + Sesi.jenis().filter(function (j) { return j.aktif; }).map(function (j) { return '<button class="' + (st.sub === j.kode ? 'aktif' : '') + '" data-aksi="sub" data-sub="' + j.kode + '">' + esc(j.kode) + '</button>'; }).join('') + '</div>';
        html += '<div class="kartu"><div class="baris-flex" style="margin-bottom:16px"><div class="inp-ikon spasi" style="min-width:200px">' + ik('search') + '<input class="inp" data-aksi="cari" data-ev="input" placeholder="Saring ' + esc(labelTab.toLowerCase()) + '…" value="' + esc(st.cari || '') + '" aria-label="Saring"></div><select class="inp" style="width:auto" data-aksi="filter" aria-label="Status"><option value="aktif">Aktif</option><option value="semua"' + (st.filter === 'semua' ? ' selected' : '') + '>Semua</option></select>' + (bisa ? '<button class="tbl" data-aksi="baru">' + ik('plus') + 'Tambah ' + esc(st.tab === 'Katalog' ? 'Alat' : labelTab) + '</button>' : '') + '</div>' +
          Komponen.tabel({ kolom: kolom(st), baris: tampil, aksiBaris: 'pilih', pilih: st.pilih, kelas: 'hp-kartu', kosongJudul: 'Belum ada data ' + labelTab.toLowerCase(), kosongPesan: bisa ? 'Klik "Tambah" untuk menambahkan data pertama.' : '' }) + '<div class="redup kecil" style="margin-top:12px">' + tampil.length + ' dari ' + data.length + ' data</div></div>';
        ctx.el.innerHTML = html;
        var pilihan = st.pilih === '__baru' ? {} : data.filter(function (r) { return r.id === st.pilih; })[0];
        var formHtml = function (r) {
          var j = Sesi.jenis(st.sub) || {};
          return '<div class="kotak-panel"><div style="margin-bottom:14px"><small style="color:var(--primer);font-weight:600;letter-spacing:.04em">' + (r.id ? 'EDIT CEPAT' : 'TAMBAH BARU') + '</small><div class="baris-flex"><h3 style="font-size:18px">' + esc(r.id ? (r.kode || r.nama) : labelTab) + '</h3>' + (st.tab === 'Katalog' ? '<span class="pil p-biru">' + (j.level_terbit === 'SERI' ? 'Per Nomor Seri' : 'Per Kapal') + '</span>' : '') + '</div></div><form data-aksi="simpan" data-form-master novalidate>' + Form.render(def, r, { awalan: 'm', data: { klien: klien }, mati: !bisa }) +
            (bisa ? '<div class="baris-flex" style="margin-top:18px"><button class="tbl" type="submit">' + ik('save') + 'Simpan</button><button class="tbl hantu" type="button" data-aksi="tutup">Batal</button>' + (r.id ? '<span class="spasi"></span><button class="tbl-teks" type="button" data-aksi="status" data-aktif="' + (r.aktif === 'N' ? 'Y' : 'N') + '">' + (r.aktif === 'N' ? 'Aktifkan' : 'Nonaktifkan') + '</button>' : '') + '</div>' : '') + '</form></div>' +
            (r.id && st.tab === 'Kapal' ? '<div class="baris-flex" style="margin-top:14px"><a class="tbl lembut kecil" href="#/arsip?kapal_id=' + r.id + '">' + ik('badge-check', 'k') + 'Sertifikat kapal ini</a>' + (bisa ? '<a class="tbl lembut kecil" href="#/job?baru=1&kapal_id=' + r.id + '">' + ik('plus', 'k') + 'Job Order</a>' : '') + '</div>' : '');
        };
        var lebar = window.innerWidth >= 1200;
        if (pilihan && lebar) ctx.panel.innerHTML = formHtml(pilihan);
        else ctx.panel.innerHTML = '<div class="panel-judul"><h3>' + esc(labelTab) + '</h3></div><div class="kpi-baris"><div class="kpi"><small>Total data</small><b>' + data.length + '</b></div><div class="kpi"><small>Aktif</small><b>' + data.filter(function (r) { return r.aktif !== 'N'; }).length + '</b></div></div><div class="kotak-panel kecil redup" style="margin-top:14px;line-height:1.6">' + ik('info', 'k') + ' Pilih baris untuk melihat atau mengubah data. Kolom formulir dapat diatur Superadmin di menu Pengaturan Form.</div>';
        var bukaLaci = function (r) { var l = UI.laci({ judul: r.id ? 'Ubah ' + labelTab : 'Tambah ' + labelTab, isi: formHtml(r) }); pasangForm(l.el, r, l); };
        var pasangForm = function (root, r, laci) {
          Form.pasang(root);
          var f = root.querySelector('[data-form-master]'); if (!f) return;
          f.onsubmit = function (e) {
            e.preventDefault(); var nilai = Form.ambil(f, def); if (!Form.validasi(f, def, nilai)) return;
            UI.sibuk(f.querySelector('[type=submit]'), T('master.simpan', { entitas: ent, id: r.id, data: nilai }, { sesudah: [['master.list', { entitas: ent, semua: true }]] })).then(function (res) {
              UI.toast((r.id ? 'Perubahan disimpan.' : labelTab + ' ditambahkan.'), 'sukses'); st.pilih = res.id; if (laci) laci.tutup();
              if (ent === 'Kapal' || ent === 'Klien') Data.prefetch([['master.list', { entitas: ent }]], true);
              Router.ke('master?tab=' + st.tab + '&id=' + res.id);
            }, function (er) { UI.galat(er, f); });
          };
          root.addEventListener('click', function (e) {
            var t = e.target.closest('[data-aksi]'); if (!t) return;
            if (t.getAttribute('data-aksi') === 'tutup') { if (laci) laci.tutup(); else { st.pilih = null; Router.ke('master?tab=' + st.tab); } }
            if (t.getAttribute('data-aksi') === 'status') { var ak = t.getAttribute('data-aktif') === 'Y'; UI.konfirmasi(ak ? 'Aktifkan data?' : 'Nonaktifkan data?', ak ? 'Data akan muncul lagi di pilihan formulir.' : 'Data tidak dihapus, hanya disembunyikan dari pilihan formulir. Riwayat tetap utuh.', { label: ak ? 'Aktifkan' : 'Nonaktifkan', bahaya: !ak }).then(function (ya) { if (!ya) return; T('master.status', { entitas: ent, id: r.id, aktif: ak }).then(function () { UI.toast('Status diperbarui.', 'sukses'); if (laci) laci.tutup(); Router.muatUlang(); }, UI.galat); }); }
          });
        };
        if (pilihan && lebar) ctx.nanti(function () { pasangForm(ctx.panel, pilihan, null); });
        if (pilihan && !lebar && (q.baru || q.id || st.bukaLaci)) ctx.nanti(function () { st.bukaLaci = false; bukaLaci(pilihan); });
        ctx.aksi({
          tab: function (b) { st.tab = b.getAttribute('data-tab'); st.pilih = null; st.cari = ''; Router.ke('master?tab=' + st.tab); },
          sub: function (b) { U.gantiQ('master?tab=' + st.tab); st.sub = b.getAttribute('data-sub'); st.pilih = null; Router.tampilkan({ diam: true }); },
          cari: function (i) { st.cari = i.value; var qq2 = BS.normal(i.value); U.$$('tbody tr', ctx.el).forEach(function (tr) { tr.hidden = !!qq2 && BS.normal(tr.textContent).indexOf(qq2) < 0; }); },
          filter: function (s) { st.filter = s.value; Router.tampilkan({ diam: true }); },
          baru: function () { U.gantiQ('master?tab=' + st.tab); st.pilih = '__baru'; if (window.innerWidth >= 1200) Router.tampilkan({ diam: true }); else bukaLaci({}); },
          pilih: function (tr) { U.gantiQ('master?tab=' + st.tab); st.pilih = tr.getAttribute('data-id'); if (window.innerWidth >= 1200) Router.tampilkan({ diam: true }); else bukaLaci(data.filter(function (r) { return r.id === st.pilih; })[0] || {}); }
        });
      });
    }
  });
})(window);
