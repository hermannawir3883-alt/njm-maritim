/* hal-keuangan.js — Penawaran & Keuangan: penawaran dengan kalkulator HPP & margin (termasuk biaya
 * bahan), konversi Penawaran → Job Order → Invoice, status pembayaran, margin per pekerjaan. */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  function hitung(d, bahan) {
    var hr = {}; (bahan || []).forEach(function (b) { hr[b.id] = b.harga_rata || 0; });
    var item = (d.item || []).filter(function (x) { return x.deskripsi || BS.angka(x.qty); }), sub = 0, hppI = 0, bb = 0;
    item.forEach(function (x) { sub += BS.angka(x.qty) * BS.angka(x.harga); hppI += BS.angka(x.qty) * BS.angka(x.hpp); });
    (d.bahan_estimasi || []).forEach(function (b) { bb += BS.angka(b.jumlah) * (hr[b.bahan_id] || 0); });
    var lain = BS.angka(d.biaya_lain), disk = Math.min(BS.angka(d.diskon), sub), dasar = sub - disk, ppn = Math.round(dasar * BS.angka(d.ppn_persen) / 100), hpp = Math.round(hppI + bb + lain);
    return { subtotal: sub, hpp: hpp, bahan: Math.round(bb), dasar: dasar, ppn: ppn, total: dasar + ppn, laba: dasar - hpp, margin: dasar > 0 ? (dasar - hpp) / dasar * 100 : 0 };
  }
  function barisItem(x, jenis) { x = x || {}; return '<tr data-item><td><input class="inp kecil" data-f="deskripsi" value="' + esc(x.deskripsi || '') + '" placeholder="Mis. Servis tahunan ILR 25P" aria-label="Deskripsi"></td><td><select class="inp kecil" data-f="jenis_kode" aria-label="Jenis"><option value="">—</option>' + jenis.map(function (j) { return '<option' + (x.jenis_kode === j.kode ? ' selected' : '') + '>' + j.kode + '</option>'; }).join('') + '</select></td><td><input class="inp kecil" data-f="qty" inputmode="decimal" value="' + esc(x.qty || 1) + '" style="width:64px" aria-label="Qty"></td><td><input class="inp kecil" data-f="satuan" value="' + esc(x.satuan || 'Unit') + '" style="width:70px" aria-label="Satuan"></td><td><input class="inp kecil" data-f="harga" inputmode="numeric" value="' + esc(x.harga || '') + '" style="width:120px" aria-label="Harga jual"></td><td><input class="inp kecil" data-f="hpp" inputmode="numeric" value="' + esc(x.hpp || '') + '" style="width:110px" aria-label="HPP"></td><td><button class="tbl-ikon kecil" data-hapus-baris aria-label="Hapus">' + ik('x', 'k') + '</button></td></tr>'; }
  function barisBahan(b, bahan) { b = b || {}; return '<div class="bahan-baris" data-best><select class="inp kecil" data-f="bahan_id" aria-label="Bahan"><option value="">— Bahan —</option>' + bahan.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === b.bahan_id ? ' selected' : '') + '>' + esc(x.nama) + ' (' + U.uang(x.harga_rata || 0) + '/' + esc(x.satuan || '') + ')</option>'; }).join('') + '</select><input class="inp kecil" data-f="jumlah" inputmode="decimal" value="' + esc(b.jumlah || '') + '" placeholder="Qty" aria-label="Jumlah"><button class="tbl-ikon kecil" data-hapus-best aria-label="Hapus">' + ik('x', 'k') + '</button></div>'; }

  function editor(ctx, data, p) {
    p = p || {}; var jenis = Sesi.jenis().filter(function (j) { return j.aktif; }), kapal = data.kapal, bahan = data.bahan, ppnB = Sesi.boot.branding.PPN_PERSEN || '11';
    var html = '<div class="grid2" style="grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);align-items:start" data-editor><div class="kartu"><div class="kartu-kepala"><div><h3>' + (p.id ? 'Ubah Penawaran' : 'Buat Penawaran') + '</h3><p class="mono">' + esc(p.nomor || 'Nomor diberikan otomatis') + '</p></div><span class="pil p-biru">' + (p.status ? U.labelStatus('KEU', p.status) : 'Draf') + '</span></div>' +
      '<div class="form dua"><div class="isian" data-kode="kapal_id"><label>Kapal / Klien<span class="wajib">*</span></label><select data-f="kapal_id"><option value="">— Pilih kapal —</option>' + kapal.map(function (k) { return '<option value="' + esc(k.id) + '"' + (k.id === p.kapal_id ? ' selected' : '') + '>' + esc(k.nama + ' — ' + (k.klien_nama || '')) + '</option>'; }).join('') + '</select></div><div class="isian" data-kode="tanggal"><label>Tanggal<span class="wajib">*</span></label><input type="date" data-f="tanggal" value="' + esc(p.tanggal || BS.hariIni()) + '"></div></div>' +
      '<div class="isian" style="margin-top:16px"><label>Lingkup pekerjaan</label><div class="tabel-wadah"><table class="tabel rapat" data-items><thead><tr><th>Deskripsi</th><th>Jenis</th><th>Qty</th><th>Satuan</th><th>Harga Jual</th><th>HPP / unit</th><th></th></tr></thead><tbody>' + ((p.item && p.item.length ? p.item : [{}]).map(function (x) { return barisItem(x, jenis); }).join('')) + '</tbody></table></div><button class="tbl lembut kecil" style="justify-self:start" data-tambah-item>' + ik('plus', 'k') + 'Tambah item</button></div>' +
      '<div class="isian" style="margin-top:16px"><label>Estimasi bahan dari stok workshop</label><div data-best-wadah>' + (p.bahan_estimasi || []).map(function (b) { return barisBahan(b, bahan); }).join('') + '</div><button class="tbl lembut kecil" style="justify-self:start" data-tambah-best>' + ik('plus', 'k') + 'Tambah bahan</button><span class="bantu">Biaya bahan dihitung dari harga beli rata-rata dan masuk ke HPP.</span></div>' +
      '<div class="form dua" style="margin-top:16px"><div class="isian"><label>Biaya lain (transport, dll.)</label><input data-f="biaya_lain" inputmode="numeric" value="' + esc(p.biaya_lain || '') + '"></div><div class="isian"><label>Diskon (Rp)</label><input data-f="diskon" inputmode="numeric" value="' + esc(p.diskon || '') + '"></div><div class="isian"><label>PPN (%)</label><input data-f="ppn_persen" inputmode="decimal" value="' + esc(p.ppn_persen !== undefined && p.ppn_persen !== '' ? p.ppn_persen : ppnB) + '"></div><div class="isian penuh"><label>Catatan / syarat</label><textarea data-f="catatan" rows="2">' + esc(p.catatan || 'Harga berlaku 30 hari. Pembayaran 30 hari setelah invoice.') + '</textarea></div></div>' +
      '<div class="baris-flex" style="margin-top:20px;justify-content:flex-end"><button class="tbl hantu" data-batal-edit>Batal</button><button class="tbl lembut" data-simpan-pn="DRAF">' + ik('save') + 'Simpan Draf</button><button class="tbl" data-simpan-pn="TERKIRIM">' + ik('send') + 'Terbitkan Penawaran</button></div></div>' +
      '<div class="kartu" data-kalkulator><div class="kartu-kepala"><h3>Kalkulator Margin</h3>' + ik('calculator') + '</div><div data-hasil-kalk></div></div></div>';
    ctx.el.querySelector('[data-wadah-editor]').innerHTML = html;
    var root = ctx.el.querySelector('[data-editor]');
    var ambil = function () {
      var d = { kapal_id: root.querySelector('[data-f=kapal_id]').value, tanggal: root.querySelector('[data-f=tanggal]').value, biaya_lain: root.querySelector('[data-f=biaya_lain]').value, diskon: root.querySelector('[data-f=diskon]').value, ppn_persen: root.querySelector('[data-f=ppn_persen]').value, catatan: root.querySelector('[data-f=catatan]').value };
      d.item = U.$$('[data-item]', root).map(function (tr) { var o = {}; U.$$('[data-f]', tr).forEach(function (e) { o[e.getAttribute('data-f')] = e.value.trim(); }); return o; }).filter(function (x) { return x.deskripsi; });
      d.bahan_estimasi = U.$$('[data-best]', root).map(function (r) { return { bahan_id: r.querySelector('[data-f=bahan_id]').value, jumlah: r.querySelector('[data-f=jumlah]').value }; }).filter(function (b) { return b.bahan_id; });
      return d;
    };
    var kalk = function () {
      var h = hitung(ambil(), bahan), warna = h.margin >= 20 ? 'var(--setuju)' : h.margin >= 10 ? 'var(--tunggu)' : 'var(--telat)';
      root.querySelector('[data-hasil-kalk]').innerHTML = '<dl style="display:grid;grid-template-columns:1fr auto;gap:12px 14px;margin:0"><dt>Biaya (HPP) + Bengkel</dt><dd style="margin:0" class="num">' + U.uang(h.hpp) + '</dd><dt class="redup kecil" style="padding-left:12px">termasuk bahan</dt><dd style="margin:0" class="num redup kecil">' + U.uang(h.bahan) + '</dd><dt>Harga Jual (setelah diskon)</dt><dd style="margin:0" class="num">' + U.uang(h.dasar) + '</dd><dt>Estimasi Laba</dt><dd style="margin:0" class="num">' + U.uang(h.laba) + '</dd><dt>PPN</dt><dd style="margin:0" class="num">' + U.uang(h.ppn) + '</dd><dt><b>Total Penawaran</b></dt><dd style="margin:0" class="num"><b>' + U.uang(h.total) + '</b></dd></dl><div class="kpi" style="margin-top:16px;display:flex;align-items:center;gap:12px"><span><small>Margin Bersih %</small><small>Dihitung otomatis</small></span><b style="margin-left:auto;font-size:30px;color:' + warna + '">' + BS.persen(h.margin) + '</b></div>';
    };
    root.addEventListener('input', U.debounce(kalk, 120)); root.addEventListener('change', kalk);
    root.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-tambah-item]')) { root.querySelector('[data-items] tbody').insertAdjacentHTML('beforeend', barisItem({}, jenis)); }
      if (t.closest('[data-hapus-baris]')) { t.closest('tr').remove(); kalk(); }
      if (t.closest('[data-tambah-best]')) { root.querySelector('[data-best-wadah]').insertAdjacentHTML('beforeend', barisBahan({}, bahan)); }
      if (t.closest('[data-hapus-best]')) { t.closest('[data-best]').remove(); kalk(); }
      if (t.closest('[data-batal-edit]')) { ctx.st.edit = null; U.gantiQ('keuangan'); Router.tampilkan({ diam: true }); }
      var sp = t.closest('[data-simpan-pn]');
      if (sp) {
        var d = ambil(); d.status = sp.getAttribute('data-simpan-pn'); var g = {};
        if (!d.kapal_id) g.kapal_id = 'Pilih kapal.'; if (!d.item.length) UI.toast('Tambahkan minimal satu item pekerjaan.', 'peringatan');
        if (Object.keys(g).length) { Komponen.tandaiGalat(root, g); return; } if (!d.item.length) return;
        UI.sibuk(sp, T('penawaran.simpan', { id: p.id, data: d }).then(function (r) { if (p.id && d.status === 'TERKIRIM' && p.status === 'DRAF') return T('keu.status', { id: r.id, status: 'TERKIRIM' }).then(function () { return r; }); return r; })).then(function (r) { UI.toast('Penawaran ' + r.nomor + ' disimpan.', 'sukses'); ctx.st.edit = null; ctx.st.pilih = r.id; U.gantiQ('keuangan'); Router.tampilkan({ diam: true }); }, function (er) { UI.galat(er, root); });
      }
    });
    kalk();
    try { root.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { }
  }

  function detail(r, ctx, data) {
    var keu = Sesi.boleh(R.KEU), pn = r.jenis === 'PENAWARAN', hp = (r.klien_detail || {}).hp;
    var isi = '<div class="baris-flex" style="margin-bottom:12px">' + U.pil('KEU', r.status) + '<span class="redup kecil">' + U.tgl(r.tanggal) + (r.jatuh_tempo ? ' · jatuh tempo ' + U.tgl(r.jatuh_tempo) : '') + '</span>' + (r.jo_nomor ? '<a class="tbl-pil" href="#/job/' + esc(r.jo_id) + '">' + ik('clipboard', 'k') + esc(r.jo_nomor) + '</a>' : '') + '</div><div class="redup">Kepada</div><b>' + esc(r.klien) + '</b><div class="redup kecil">' + esc(r.kapal) + '</div>' +
      '<div class="tabel-wadah" style="margin-top:14px"><table class="tabel rapat"><thead><tr><th>Deskripsi</th><th class="num">Qty</th><th class="num">Harga</th><th class="num">Jumlah</th></tr></thead><tbody>' + r.item.map(function (x) { return '<tr><td>' + esc(x.deskripsi) + '</td><td class="num">' + BS.ribuan(x.qty) + ' ' + esc(x.satuan) + '</td><td class="num">' + U.uang(x.harga) + '</td><td class="num">' + U.uang(x.qty * x.harga) + '</td></tr>'; }).join('') + '</tbody><tfoot><tr><td colspan="3" class="num">Subtotal</td><td class="num">' + U.uang(r.subtotal) + '</td></tr>' + (r.diskon ? '<tr><td colspan="3" class="num">Diskon</td><td class="num">−' + U.uang(r.diskon) + '</td></tr>' : '') + '<tr><td colspan="3" class="num">PPN ' + BS.ribuan(r.ppn_persen) + '%</td><td class="num">' + U.uang(r.ppn) + '</td></tr><tr><td colspan="3" class="num">TOTAL</td><td class="num" style="color:var(--primer)">' + U.uang(r.total) + '</td></tr></tfoot></table></div><p class="redup kecil" style="margin-top:8px">Terbilang: ' + esc(r.terbilang) + '</p>' +
      (Sesi.boot.lihatMargin ? '<div class="kpi" style="margin-top:12px;display:flex;gap:16px;flex-wrap:wrap"><span><small>HPP</small><b style="font-size:16px">' + U.uang(r.hpp_total) + '</b></span><span><small>Margin</small><b style="font-size:16px;color:var(--setuju)">' + BS.persen(r.margin_persen) + '</b></span></div>' : '');
    var tombol = '<button class="tbl hantu" data-tutup>Tutup</button>';
    if (keu && pn && !r.jo_id && r.status !== 'DITOLAK') tombol += '<button class="tbl garis" data-ubah>' + ik('edit') + 'Ubah</button>';
    if (keu && pn && r.status === 'TERKIRIM') tombol += '<button class="tbl garis-merah" data-status="DITOLAK">Ditolak</button>';
    if (keu && pn && !r.jo_id && r.status !== 'DITOLAK') tombol += '<button class="tbl hijau" data-kejob>' + ik('clipboard') + 'Diterima → Buat Job Order</button>';
    if (keu && !pn && r.status === 'BELUM_LUNAS') tombol += '<button class="tbl hijau" data-lunas>' + ik('check-circle') + 'Tandai Lunas</button>';
    if (keu && !pn && r.status === 'LUNAS') tombol += '<button class="tbl garis" data-status="BELUM_LUNAS">Batalkan pelunasan</button>';
    tombol += '<button class="tbl lembut" data-pdf>' + ik('printer') + 'PDF</button>' + (hp ? '<a class="tbl lembut" target="_blank" rel="noopener" href="https://wa.me/' + esc(String(hp).replace(/\D/g, '').replace(/^0/, '62')) + '?text=' + encodeURIComponent('Yth. ' + r.klien + ', berikut ' + (pn ? 'penawaran' : 'invoice') + ' ' + r.nomor + ' untuk ' + r.kapal + ' sebesar ' + U.uang(r.total) + '.' + (r.file_url ? '\n' + r.file_url : '')) + '">' + ik('chat') + 'WA</a>' : '');
    var m = UI.modal({ judul: (pn ? 'Penawaran ' : 'Invoice ') + r.nomor, ukuran: 'lebar', isi: isi, kaki: tombol });
    var el = m.el, ganti = function (status, tgl) { return T('keu.status', { id: r.id, status: status, tanggal: tgl }).then(function () { m.tutup(); UI.toast('Status diperbarui.', 'sukses'); Router.tampilkan({ diam: true }); }, UI.galat); };
    U.$$('[data-status]', el).forEach(function (b) { b.onclick = function () { ganti(b.getAttribute('data-status')); }; });
    var ub = el.querySelector('[data-ubah]'); if (ub) ub.onclick = function () { m.tutup(); ctx.st.edit = r; Router.tampilkan({ diam: true }); };
    var lu = el.querySelector('[data-lunas]'); if (lu) lu.onclick = function () { UI.masukan('Tanggal pelunasan', { label: 'Dibayar pada', tipe: 'date', nilai: BS.hariIni(), wajib: true, labelTombol: 'Tandai Lunas' }).then(function (t) { if (t) ganti('LUNAS', t); }); };
    var kj = el.querySelector('[data-kejob]'); if (kj) kj.onclick = function () {
      m.tutup();
      var tek = Sesi.boot.teknisi, l = UI.laci({ judul: 'Buat Job Order dari ' + r.nomor, isi: '<div class="form"><div class="catatan info">' + ik('info') + '<span>Jenis alat diambil dari item penawaran: <b>' + esc(Array.from(new Set(r.item.map(function (x) { return x.jenis_kode; }).filter(Boolean))).join(', ') || '-') + '</b>. Penawaran ditandai Diterima.</span></div><div class="isian" data-kode="teknisi"><label>Teknisi ditugaskan<span class="wajib">*</span></label><div class="pilihan-ganda" data-ganda>' + tek.map(function (t) { return '<label class="cek-pil"><input type="checkbox" value="' + esc(t.id) + '"><span>' + esc(t.nama) + '</span></label>'; }).join('') + '</div></div><div class="isian" data-kode="jadwal"><label>Jadwal inspeksi<span class="wajib">*</span></label><input type="date" name="jadwal" value="' + BS.tambahHari(BS.hariIni(), 1) + '"></div><div class="isian"><label>Lokasi pekerjaan</label><input name="lokasi" value="' + esc(Sesi.boot.branding.CABANG ? 'Workshop ' + Sesi.boot.branding.CABANG : '') + '"></div></div>', kaki: '<button class="tbl hantu" data-tutup>Batal</button><button class="tbl" data-ok>' + ik('clipboard') + 'Buat Job Order</button>' });
      l.el.querySelector('[data-ok]').onclick = function (e) {
        var d = { teknisi: U.$$('[data-ganda] input:checked', l.el).map(function (c) { return c.value; }), jadwal: l.el.querySelector('[name=jadwal]').value, lokasi: l.el.querySelector('[name=lokasi]').value };
        UI.sibuk(e.currentTarget, T('penawaran.keJob', { id: r.id, data: d })).then(function (x) { l.tutup(); UI.toast('Job Order ' + x.nomor + ' dibuat.', 'sukses'); Router.ke('job/' + x.id); }, function (er) { UI.galat(er, l.el); });
      };
    };
    el.querySelector('[data-pdf]').onclick = function (e) {
      UI.sibuk(e.currentTarget, T('keu.pdf', { id: r.id }, { batasMs: 180000 })).then(function (x) { if (x.url) w.open(x.url, '_blank', 'noopener'); else UI.toast('PDF dibuat di mode demo hanya sebagai pratinjau.', 'info'); }, UI.galat);
    };
  }

  Router.daftar('keuangan', {
    judul: 'Penawaran & Keuangan', panel: true, judulHp: 'Keuangan',
    muat: function () { return [['keu.list', { jenis: 'PENAWARAN' }], ['keu.ringkasan', {}]]; },
    render: function (ctx) {
      var st = ctx.st, q = ctx.q, keu = Sesi.boleh(R.KEU); if (q.tab) st.tab = q.tab; st.tab = st.tab || 'penawaran';
      if (q.baru && keu && !st.edit) st.edit = {};
      var perlu = [Q('keu.ringkasan', {}), st.tab === 'margin' ? Q('keu.margin', {}) : Q('keu.list', { jenis: st.tab === 'invoice' ? 'INVOICE' : 'PENAWARAN' })];
      if (st.edit) perlu.push(Q('master.list', { entitas: 'Kapal' }), Q('master.list', { entitas: 'Bahan' }));
      return Promise.all(perlu).then(function (h) {
        if (ctx.basi()) return;
        var rk = h[0], rows = h[1].baris, bln = BS.formatTanggal(rk.periode + '-01', '[Bulan_ID] [TAHUN]');
        var html = Komponen.judul('Penawaran & Keuangan', esc(Sesi.boot.branding.NAMA_PERUSAHAAN) + ' — Komersial &amp; Penagihan LSA/FFA') + '<div style="margin:-6px 0 18px"><span class="chip-info"><i class="titik t-setuju"></i>Periode keuangan: ' + esc(bln) + '</span></div>';
        html += '<div class="kartu" style="margin-bottom:20px"><div class="langkah"><div class="l ' + (st.tab === 'penawaran' ? 'aktif' : 'selesai') + '"><span class="n">' + (st.tab === 'penawaran' ? '1' : ik('check', 'k')) + '</span><span><b style="color:var(--primer)">Penawaran</b><small>Biaya &amp; Margin</small></span></div><span class="garis-l"></span><div class="l"><span class="n">2</span><span><b>Job Order</b><small>Eksekusi LSA / FFA</small></span></div><span class="garis-l"></span><div class="l ' + (st.tab === 'invoice' ? 'aktif' : '') + '"><span class="n">3</span><span><b>Invoice</b><small>Penagihan &amp; Pelunasan</small></span></div></div></div>';
        html += '<div class="tab-pil">' + [['penawaran', 'Penawaran'], ['invoice', 'Invoice'], ['margin', 'Margin per Pekerjaan']].filter(function (t) { return t[0] !== 'margin' || Sesi.boot.lihatMargin; }).map(function (t) { return '<button class="' + (st.tab === t[0] ? 'aktif' : '') + '" data-aksi="tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + (keu && st.tab === 'penawaran' && !st.edit ? '<span class="spasi"></span><button class="tbl" data-aksi="baru">' + ik('plus') + 'Buat Penawaran</button>' : '') + '</div><div data-wadah-editor></div>';
        if (st.tab === 'margin') {
          var tP = rows.reduce(function (n, r) { return n + r.pendapatan; }, 0), tH = rows.reduce(function (n, r) { return n + r.hpp; }, 0);
          html += '<div class="kartu rapat">' + Komponen.tabel({ kolom: [{ k: 'nomor', label: 'Invoice', kelas: 'utama' }, { k: 'jo_nomor', label: 'Job Order', kelas: 'sembunyi-hp', fmt: function (v, r) { return v ? '<a href="#/job/' + esc(r.jo_id) + '">' + esc(v) + '</a>' : '-'; } }, { k: 'kapal', label: 'Kapal', kelas: 'sekunder' }, { k: 'pendapatan', label: 'Pendapatan', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return U.uang(v); } }, { k: 'hpp_jasa', label: 'HPP Jasa', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return U.uang(v); } }, { k: 'biaya_bahan', label: 'Biaya Bahan', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return U.uang(v); } }, { k: 'laba', label: 'Laba', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return '<b style="color:' + (v >= 0 ? 'var(--setuju)' : 'var(--telat)') + '">' + U.uang(v) + '</b>'; } }, { k: 'margin_persen', label: 'Margin', num: true, kelas: 'status-sel', fmt: function (v) { return '<span class="pil ' + (v >= 20 ? 'p-hijau' : v >= 10 ? 'p-kuning' : 'p-merah') + '">' + BS.persen(v) + '</span>'; } }], baris: rows, kelas: 'hp-kartu', kosongJudul: 'Belum ada invoice', kosongPesan: 'Margin dihitung dari invoice dikurangi HPP jasa dan biaya bahan aktual per Job Order.', kaki: rows.length ? '<tfoot><tr><td colspan="3">Total</td><td class="num">' + U.uang(tP) + '</td><td colspan="2"></td><td class="num">' + U.uang(tP - tH) + '</td><td class="num">' + BS.persen(tP ? (tP - tH) / tP * 100 : 0) + '</td></tr></tfoot>' : '' }) + '</div>';
        } else {
          var inv = st.tab === 'invoice';
          html += '<div class="kartu' + (st.edit ? '" style="margin-top:20px' : '') + '"><div class="kartu-kepala"><h2>' + (inv ? 'Daftar Invoice' : 'Daftar Penawaran') + '</h2><div class="inp-ikon" style="min-width:200px">' + ik('search') + '<input class="inp" data-aksi="cari" data-ev="input" placeholder="Cari nomor, kapal…" aria-label="Cari"></div></div>' + Komponen.tabel({ kolom: [
            { k: 'nomor', label: inv ? 'No. Invoice' : 'No. Penawaran', kelas: 'utama nowrap' },
            { k: 'kapal', label: 'Kapal / Klien', kelas: 'sekunder', fmt: function (v, r) { return esc(v) + '<div class="redup kecil">' + esc(r.klien) + '</div>'; } },
            inv ? { k: 'jo_nomor', label: 'Job Order', kelas: 'sembunyi-hp', fmt: function (v) { return esc(v || '-'); } } : { k: 'tanggal', label: 'Tanggal', kelas: 'sembunyi-hp', fmt: function (v) { return U.tglP(v); } },
            { k: 'total', label: inv ? 'Total Tagihan' : 'Total', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return U.uang(v); } }
          ].concat(!inv && Sesi.boot.lihatMargin ? [{ k: 'margin_persen', label: 'Margin', num: true, kelas: 'sembunyi-hp', fmt: function (v) { return BS.persen(v); } }] : []).concat(inv ? [{ k: 'jatuh_tempo', label: 'Jatuh Tempo', kelas: 'sembunyi-hp', fmt: function (v, r) { return '<span style="color:' + (r.terlambat ? 'var(--telat)' : 'inherit') + '">' + U.tglP(v) + '</span>'; } }] : []).concat([
            { k: 'status', label: inv ? 'Status Pembayaran' : 'Status', kelas: 'status-sel', fmt: function (v) { return U.pil('KEU', v); } },
            { k: 'id', label: 'Aksi', kelas: 'aksi sembunyi-hp', fmt: function (v) { return '<button class="tbl-ikon kecil" style="background:none" data-aksi="lihat" data-id="' + esc(v) + '" aria-label="Lihat">' + ik('eye', 'k') + '</button>'; } }
          ]), baris: rows, aksiBaris: 'lihat', kelas: 'hp-kartu', kosongJudul: inv ? 'Belum ada invoice' : 'Belum ada penawaran', kosongPesan: inv ? 'Invoice dibuat dari Job Order atau penawaran yang diterima.' : 'Buat penawaran pertama dengan kalkulator margin.' }) + '</div>';
        }
        ctx.el.innerHTML = html;
        ctx.panel.innerHTML = '<div class="panel-judul"><h3>Ringkasan Keuangan</h3><span class="pil p-biru">Terotorisasi</span></div><div style="display:grid;gap:14px"><div class="kpi">' + ik('wallet', 'pojok') + '<small>Total Piutang</small><b>' + U.uang(rk.piutang) + '</b><span class="oranye">' + rk.piutangJumlah + ' invoice menunggu pelunasan' + (rk.terlambat ? ' · ' + rk.terlambat + ' terlambat' : '') + '</span></div>' + (Sesi.boot.lihatMargin ? '<div class="kpi">' + ik('trending', 'pojok') + '<small>Margin Bulanan %</small><b class="hijau">' + BS.persen(rk.margin) + '</b><span class="kecil redup">' + (rk.marginSelisih >= 0 ? '+' : '') + BS.persen(rk.marginSelisih) + ' vs bulan lalu</span></div>' : '') + '<div class="kpi">' + ik('check-circle', 'pojok') + '<small>Invoice Lunas (' + esc(bln) + ')</small><b>' + rk.lunasJumlah + ' Invoice</b><span class="kecil redup">' + U.uang(rk.lunasTotal) + ' terkumpul</span></div><div class="kpi"><small>Penawaran terbuka</small><b>' + rk.penawaranTerbuka + '</b><span class="kecil redup">' + rk.penawaranDiterima + ' diterima</span></div></div><div class="panel-judul"><h3>Aksi Cepat</h3></div><button class="tbl" style="width:100%" data-aksi="ekspor">' + ik('download') + 'Ekspor Buku Invoice Bulanan</button>';
        ctx.aksi({
          tab: function (b) { st.tab = b.getAttribute('data-t'); st.edit = null; U.gantiQ('keuangan'); Router.tampilkan({ diam: true }); },
          baru: function () { st.edit = {}; Router.tampilkan({ diam: true }); },
          cari: function (i) { var t = BS.normal(i.value); U.$$('tbody tr', ctx.el).forEach(function (tr) { tr.hidden = !!t && BS.normal(tr.textContent).indexOf(t) < 0; }); },
          lihat: function (el, e) { e.stopPropagation(); Q('keu.detail', { id: el.getAttribute('data-id') }, { paksa: true }).then(function (r) { detail(r, ctx); }, UI.galat); },
          ekspor: function (b) { UI.sibuk(b, Q('keu.list', { jenis: 'INVOICE', dari: rk.periode + '-01', sampai: rk.periode + '-31' }, { paksa: true })).then(function (x) { var kol = [{ kode: 'nomor', label: 'No. Invoice' }, { kode: 'tanggal', label: 'Tanggal' }, { kode: 'klien', label: 'Klien' }, { kode: 'kapal', label: 'Kapal' }, { kode: 'jo_nomor', label: 'Job Order' }, { kode: 'subtotal', label: 'Subtotal', tipe: 'angka' }, { kode: 'ppn', label: 'PPN', tipe: 'angka' }, { kode: 'total', label: 'Total', tipe: 'angka' }, { kode: 'status', label: 'Status' }, { kode: 'dibayar_pada', label: 'Dibayar' }]; Ekspor.unduh(Ekspor.xlsx('Buku Invoice ' + bln, kol, x.baris), 'Buku Invoice ' + bln + '.xlsx'); }, UI.galat); }
        });
        if (st.edit) ctx.nanti(function () { U.gantiQ('keuangan'); editor(ctx, { kapal: h[2].baris, bahan: h[3].baris }, st.edit); });
        if (q.id) ctx.nanti(function () { U.gantiQ('keuangan'); Q('keu.detail', { id: q.id }).then(function (r) { detail(r, ctx); }); });
      });
    }
  });
})(window);
