import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  PackageCheck,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { formatRupiah, useSimad } from '../../context/SimadContext';
import { useAuth } from '../../context/AuthContext';
import { usePortalOrders } from '../../context/PortalOrderContext';
import { PembelianItem, TransaksiItem } from '../../types/simad';
import { getDesaCode, resolveDesaCodeFromMaster } from '../../utils/invoiceCode';
import { getTodayIso } from '../../utils/dateHelper';
import { calculateSaldoBankSummary } from '../../utils/saldoBank';

interface TransaksiViewsProps {
  mode: 'transaksi' | 'pembelian' | 'piutang' | 'penerimaan';
}

export const TransaksiViews: React.FC<TransaksiViewsProps> = ({ mode }) => {
  const {
    desaList,
    produkList,
    vendorList,
    bankList,
    transaksiList,
    pembelianList,
    piutangList,
    mutasiList,
    cancelSale,
    verifyPiutangPayment,
    createPurchase,
    receivePurchase,
    markPurchasePaid,
  } = useSimad();
  const { currentProfile } = useAuth();
  const { syncCancelFromTransaksi, syncPaymentFromPiutang } = usePortalOrders();

  const activeBanks = useMemo(
    () => bankList.filter((b) => b.status === 'aktif'),
    [bankList]
  );
  const activeVendors = useMemo(
    () => vendorList.filter((v) => v.status === 'aktif'),
    [vendorList]
  );
  const poVendorOptions = activeVendors.length > 0 ? activeVendors : vendorList;
  const physicalProducts = useMemo(
    () => produkList.filter((p) => p.jenis !== 'layanan'),
    [produkList]
  );

  // Transaksi list filter & view modal
  const [txFilter, setTxFilter] = useState<string>('semua');
  const [txDesaFilter, setTxDesaFilter] = useState<'semua' | number>('semua');
  const [txSearch, setTxSearch] = useState<string>('');
  const [viewTx, setViewTx] = useState<TransaksiItem | null>(null);

  // Piutang filter
  const [piutangDesaFilter, setPiutangDesaFilter] = useState<'semua' | number>('semua');
  const [piutangSearch, setPiutangSearch] = useState<string>('');

  // Pembelian PO form
  const [showNewPo, setShowNewPo] = useState(false);
  const [poVendorId, setPoVendorId] = useState<number>(poVendorOptions[0]?.id ?? 1);
  const [poProdukId, setPoProdukId] = useState<number>(physicalProducts[0]?.id ?? produkList[0]?.id ?? 1);
  const [poQty, setPoQty] = useState<number>(5);
  const [poDraftItems, setPoDraftItems] = useState<
    { produk_id: number; nama_produk: string; qty: number; harga: number }[]
  >([]);
  const [poPaid, setPoPaid] = useState<'lunas' | 'belum_lunas'>('lunas');
  const [poBankId, setPoBankId] = useState<number>(activeBanks[0]?.id ?? bankList[0]?.id ?? 1);
  const [poNote, setPoNote] = useState<string>('');
  const [poNotice, setPoNotice] = useState<string | null>(null);

  // Piutang verification state (admin checks & verifies payments submitted by desa)
  const [inspectPiutangId, setInspectPiutangId] = useState<number | null>(null);
  const [verifyNote, setVerifyNote] = useState<string>('');
  const [piutangNotice, setPiutangNotice] = useState<string | null>(null);
  const [piutangError, setPiutangError] = useState<string | null>(null);

  // Penerimaan Barang (QC & Surat Jalan) state
  const [receiveFilter, setReceiveFilter] = useState<'semua' | 'menunggu' | 'sebagian' | 'diterima'>('semua');
  const [receiveSearch, setReceiveSearch] = useState<string>('');
  const [receivingPoId, setReceivingPoId] = useState<number | null>(null);
  const [receiveSuratJalan, setReceiveSuratJalan] = useState<string>('');
  const [receiveTanggal, setReceiveTanggal] = useState<string>(() => getTodayIso());
  const [receivePetugas, setReceivePetugas] = useState<string>(
    () => currentProfile?.namaLengkap ?? 'Admin Gudang'
  );
  const [receiveCatatan, setReceiveCatatan] = useState<string>('');
  const [receiveItemQtys, setReceiveItemQtys] = useState<
    Record<number, { good: number; damaged: number }>
  >({});
  const [expandedReceiveHistoryId, setExpandedReceiveHistoryId] = useState<number | null>(null);
  const [receiveNotice, setReceiveNotice] = useState<string | null>(null);
  const [receiveError, setReceiveError] = useState<string | null>(null);

  const getDesaName = (id: number) => desaList.find((d) => d.id === id)?.nama_desa ?? '-';
  const getVendorName = (id: number) => vendorList.find((v) => v.id === id)?.nama_vendor ?? '-';
  const getBankName = (id: number) => bankList.find((b) => b.id === id)?.nama_bank ?? 'Rekening SIMAD';

  if (mode === 'transaksi') {
    const filtered = transaksiList.filter((t) => {
      if (txFilter !== 'semua' && t.status_pembayaran !== txFilter) return false;
      if (typeof txDesaFilter === 'number' && t.desa_id !== txDesaFilter) return false;
      const q = txSearch.trim().toLowerCase();
      const kodeDesa = resolveDesaCodeFromMaster(t.desa_id, getDesaName(t.desa_id), desaList, t.kode_desa);
      if (
        q &&
        !t.nomor_invoice.toLowerCase().includes(q) &&
        !kodeDesa.toLowerCase().includes(q) &&
        !getDesaName(t.desa_id).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Penjualan Produk</h1>
            <p className="text-sm text-slate-600 mt-1">
              Riwayat invoice penjualan per desa dengan kode invoice unik masing-masing desa
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between print:hidden">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <select
              value={String(txDesaFilter)}
              onChange={(e) => setTxDesaFilter(e.target.value === 'semua' ? 'semua' : Number(e.target.value))}
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 sm:w-56"
              aria-label="Filter transaksi berdasarkan desa"
            >
              <option value="semua">Semua Desa ({transaksiList.length})</option>
              {desaList.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {getDesaCode(d.nama_desa, d.id)} · {d.nama_desa}
                </option>
              ))}
            </select>
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Cari kode invoice, kode desa, atau nama desa..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
            {[
              { id: 'semua', label: 'Semua' },
              { id: 'lunas', label: 'Lunas' },
              { id: 'dp', label: 'DP' },
              { id: 'belum_bayar', label: 'Tempo' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTxFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  txFilter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {viewTx && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">Detail {viewTx.nomor_invoice}</h2>
                <p className="text-xs text-slate-500">
                  {getDesaName(viewTx.desa_id)} · {viewTx.tanggal} · Metode:{' '}
                  <span className="capitalize">{viewTx.metode_pembayaran.replace('_', ' / ')}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak
                </button>
                <button
                  type="button"
                  onClick={() => setViewTx(null)}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Tutup
                </button>
              </div>
            </div>
            <div className="table-wrap">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2">Item</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Harga</th>
                    <th className="py-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewTx.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 font-medium text-slate-900">{it.nama_item}</td>
                      <td className="py-2 text-right font-mono-tabular">{it.qty}</td>
                      <td className="py-2 text-right font-mono-tabular">{formatRupiah(it.harga)}</td>
                      <td className="py-2 text-right font-mono-tabular font-semibold">
                        {formatRupiah(it.qty * it.harga)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-400">Total Tagihan:</span>{' '}
                <strong className="font-mono-tabular text-slate-900">{formatRupiah(viewTx.total_amount)}</strong>
              </div>
              <div>
                <span className="text-slate-400">Terbayar:</span>{' '}
                <strong className="font-mono-tabular text-emerald-700">{formatRupiah(viewTx.dp_amount)}</strong>
              </div>
              <div>
                <span className="text-slate-400">Sisa Piutang:</span>{' '}
                <strong className="font-mono-tabular text-rose-700">{formatRupiah(viewTx.sisa_amount)}</strong>
              </div>
            </div>
            {viewTx.catatan && (
              <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                <span className="font-semibold text-slate-800">Catatan:</span> {viewTx.catatan}
              </p>
            )}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:hidden">
          <div className="table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Invoice</th>
                  <th className="py-3 px-4 whitespace-nowrap">Desa</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Total</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Sisa</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                      Tidak ada transaksi penjualan yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {t.nomor_invoice}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{getDesaName(t.desa_id)}</div>
                        <div className="font-mono text-[11px] font-semibold text-blue-700">
                          {resolveDesaCodeFromMaster(t.desa_id, getDesaName(t.desa_id), desaList, t.kode_desa)}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">{t.tanggal}</td>
                      <td className="py-3 px-4 text-right font-mono-tabular whitespace-nowrap">
                        {formatRupiah(t.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                        {formatRupiah(t.sisa_amount)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                        {t.status_transaksi === 'dibatalkan' ? (
                          <span className="text-slate-400">Dibatalkan</span>
                        ) : t.status_pembayaran === 'lunas' ? (
                          <span className="text-emerald-700">Lunas</span>
                        ) : t.status_pembayaran === 'dp' ? (
                          <span className="text-amber-700">Cicilan / DP (Belum Lunas)</span>
                        ) : (
                          <span className="text-rose-700">Tempo</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setViewTx(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                        {t.status_transaksi !== 'dibatalkan' && (
                          <button
                            type="button"
                            onClick={() => {
                              cancelSale(t.id);
                              syncCancelFromTransaksi(t.id, t.nomor_invoice);
                              if (viewTx?.id === t.id) setViewTx(null);
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-md"
                          >
                            Batalkan
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'pembelian') {
    const handleAddPoItem = () => {
      const prod = produkList.find((p) => p.id === poProdukId);
      if (!prod || poQty <= 0) return;
      setPoDraftItems((prev) => {
        const existing = prev.find((i) => i.produk_id === prod.id);
        if (existing) {
          return prev.map((i) => (i.produk_id === prod.id ? { ...i, qty: i.qty + poQty } : i));
        }
        return [
          ...prev,
          { produk_id: prod.id, nama_produk: prod.nama_produk, qty: poQty, harga: prod.harga_grosir },
        ];
      });
    };

    const validPoBankId =
      activeBanks.find((b) => b.id === poBankId)?.id ??
      activeBanks[0]?.id ??
      bankList[0]?.id ??
      1;

    const handleCreatePo = (e: React.FormEvent) => {
      e.preventDefault();
      let finalItems = poDraftItems;
      if (finalItems.length === 0) {
        const prod = produkList.find((p) => p.id === poProdukId);
        if (!prod) return;
        finalItems = [{ produk_id: prod.id, nama_produk: prod.nama_produk, qty: poQty, harga: prod.harga_grosir }];
      }
      const createdPo = createPurchase({
        vendor_id: poVendorId,
        status_pembayaran: poPaid,
        catatan: poNote.trim() || `Pengadaan ${finalItems.map((i) => i.nama_produk).join(', ')}`,
        bank_id: poPaid === 'lunas' ? validPoBankId : undefined,
        items: finalItems,
      });
      setPoNotice(
        `PO ${createdPo.nomor_po} sebesar ${formatRupiah(createdPo.total_amount)} berhasil disimpan (${
          poPaid === 'lunas'
            ? `Lunas — Saldo Saat Ini otomatis berkurang ${formatRupiah(createdPo.total_amount)}`
            : 'Belum Lunas (Hutang PO) — saldo berkurang saat pelunasan'
        }).`
      );
      setShowNewPo(false);
      setPoDraftItems([]);
      setPoNote('');
      setPoQty(5);
      setPoPaid('lunas');
    };

    const draftTotal = poDraftItems.reduce((s, it) => s + it.qty * it.harga, 0);
    const singleSelectedProd = produkList.find((p) => p.id === poProdukId);
    const previewPoTotal =
      poDraftItems.length > 0
        ? draftTotal
        : Math.max(1, poQty) * (singleSelectedProd?.harga_grosir ?? 0);
    const {
      totalPemasukan: totalMasuk,
      totalPengeluaran: totalKeluar,
      totalSaldoBank: saldoSaatIni,
    } = calculateSaldoBankSummary(bankList, mutasiList);
    const saldoSetelahPo = poPaid === 'lunas' ? saldoSaatIni - previewPoTotal : saldoSaatIni;
    const totalPoLunas = pembelianList
      .filter((p) => p.status_pembayaran === 'lunas')
      .reduce((s, p) => s + p.total_amount, 0);
    const totalPoHutang = pembelianList
      .filter((p) => p.status_pembayaran === 'belum_lunas')
      .reduce((s, p) => s + p.total_amount, 0);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Pembelian Produk (PO Vendor)</h1>
            <p className="text-sm text-slate-600 mt-1">Kelola pesanan pembelian stok barang dari vendor/supplier</p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewPo((v) => !v)}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            {showNewPo ? 'Tutup Form PO' : '+ Buat Purchase Order'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Saldo Saat Ini</div>
            <div
              className={`text-xl font-bold mt-1 font-mono-tabular ${
                saldoSaatIni < 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {formatRupiah(saldoSaatIni)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-mono-tabular">
              Masuk {formatRupiah(totalMasuk)} · Keluar {formatRupiah(totalKeluar)}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Pengeluaran PO Lunas</div>
            <div className="text-xl font-bold text-rose-700 mt-1 font-mono-tabular">
              {totalPoLunas > 0 ? `-${formatRupiah(totalPoLunas)}` : formatRupiah(0)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Otomatis memotong Saldo Saat Ini</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Tagihan PO Belum Lunas</div>
            <div className="text-xl font-bold text-amber-700 mt-1 font-mono-tabular">
              {formatRupiah(totalPoHutang)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Menunggu pelunasan ke vendor</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Total Purchase Order</div>
            <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
              {pembelianList.length} PO
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {pembelianList.filter((p) => p.status_penerimaan !== 'diterima').length} menunggu diterima
            </div>
          </div>
        </div>

        {poNotice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
              <span>{poNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setPoNotice(null)}
              className="text-emerald-700 hover:text-emerald-900"
              aria-label="Tutup notifikasi PO"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {showNewPo && (
          <form onSubmit={handleCreatePo} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Buat Purchase Order Baru</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Vendor Aktif</label>
                <select
                  value={poVendorId}
                  onChange={(e) => setPoVendorId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {poVendorOptions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nama_vendor}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Produk</label>
                <select
                  value={poProdukId}
                  onChange={(e) => setPoProdukId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {physicalProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama_produk} ({formatRupiah(p.harga_grosir)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Jumlah (Qty)</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    value={poQty}
                    onChange={(e) => setPoQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleAddPoItem}
                    className="px-3 py-2 text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 whitespace-nowrap"
                  >
                    + Item
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status Pembayaran</label>
                <select
                  value={poPaid}
                  onChange={(e) => setPoPaid(e.target.value as 'lunas' | 'belum_lunas')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="lunas">Lunas (Potong Kas Langsung)</option>
                  <option value="belum_lunas">Belum Lunas (Hutang PO)</option>
                </select>
              </div>
              {poPaid === 'lunas' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Rekening Pembayaran PO</label>
                  <select
                    value={validPoBankId}
                    onChange={(e) => setPoBankId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(activeBanks.length > 0 ? activeBanks : bankList).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nama_bank} ({b.nomor_rekening})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className={poPaid === 'lunas' ? 'sm:col-span-2' : 'sm:col-span-2 lg:col-span-4'}>
                <label className="block text-xs font-medium text-slate-600 mb-1">Catatan PO (Opsional)</label>
                <input
                  type="text"
                  value={poNote}
                  onChange={(e) => setPoNote(e.target.value)}
                  placeholder="Contoh: Restock gudang akhir bulan"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {poPaid === 'lunas' && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-rose-50/70 border border-rose-200 rounded-lg px-3.5 py-2.5 text-xs text-slate-700">
                <span className="font-semibold text-rose-800">Dampak Saldo Saat Ini:</span>
                <span className="font-mono-tabular">
                  Saldo: <strong>{formatRupiah(saldoSaatIni)}</strong>
                </span>
                <span className="font-mono-tabular text-rose-700 font-semibold">
                  − {formatRupiah(previewPoTotal)}
                </span>
                <span className="font-mono-tabular">
                  → Sisa:{' '}
                  <strong className={saldoSetelahPo < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                    {formatRupiah(saldoSetelahPo)}
                  </strong>
                </span>
              </div>
            )}

            {poDraftItems.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Daftar Barang dalam PO ({poDraftItems.length} item)</span>
                  <span className="font-mono-tabular text-slate-900">Estimasi: {formatRupiah(draftTotal)}</span>
                </div>
                <div className="divide-y divide-slate-200 bg-white rounded-lg border border-slate-200">
                  {poDraftItems.map((it) => (
                    <div key={it.produk_id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <span className="font-medium text-slate-900">
                        {it.nama_produk} · <span className="font-mono-tabular">{it.qty} unit</span>
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular font-semibold">{formatRupiah(it.qty * it.harga)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setPoDraftItems((prev) => prev.filter((x) => x.produk_id !== it.produk_id))
                          }
                          className="text-rose-600 hover:text-rose-800"
                          aria-label="Hapus item PO"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Simpan PO
              </button>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Nomor PO</th>
                  <th className="py-3 px-4 whitespace-nowrap">Vendor</th>
                  <th className="py-3 px-4 whitespace-nowrap">Item</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Total</th>
                  <th className="py-3 px-4 whitespace-nowrap">Pembayaran</th>
                  <th className="py-3 px-4 whitespace-nowrap">Penerimaan</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pembelianList.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center text-sm text-slate-400">
                      Belum ada Purchase Order ke vendor. Klik &ldquo;+ Buat Purchase Order&rdquo; atau pesan langsung dari halaman Vendor.
                    </td>
                  </tr>
                ) : (
                  pembelianList.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {po.nomor_po}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {getVendorName(po.vendor_id)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {po.items.map((i) => `${i.nama_produk} (${i.qty})`).join(', ')}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                      {po.tanggal_po}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular whitespace-nowrap">
                      {formatRupiah(po.total_amount)}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span className={po.status_pembayaran === 'lunas' ? 'text-emerald-700' : 'text-amber-700'}>
                        {po.status_pembayaran === 'lunas' ? 'Lunas' : 'Belum Lunas'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          po.status_penerimaan === 'diterima'
                            ? 'text-emerald-700'
                            : po.status_penerimaan === 'sebagian'
                              ? 'text-amber-700'
                              : 'text-blue-700'
                        }
                      >
                        {po.status_penerimaan === 'diterima'
                          ? 'Sudah Diterima'
                          : po.status_penerimaan === 'sebagian'
                            ? 'Diterima Sebagian'
                            : 'Menunggu Penerimaan'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {po.status_pembayaran === 'belum_lunas' ? (
                        <button
                          type="button"
                          onClick={() => {
                            markPurchasePaid(po.id, validPoBankId);
                            setPoNotice(
                              `Pelunasan ${po.nomor_po} dicatat — Saldo Saat Ini otomatis berkurang ${formatRupiah(po.total_amount)}.`
                            );
                          }}
                          className="px-3 py-1 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700"
                        >
                          Tandai Lunas
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Terbayar</span>
                      )}
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'piutang') {
    const activeTarget = piutangList.find((p) => p.id === inspectPiutangId) ?? null;
    const filteredPiutang = piutangList.filter((p) => {
      if (typeof piutangDesaFilter === 'number' && p.desa_id !== piutangDesaFilter) return false;
      const q = piutangSearch.trim().toLowerCase();
      const kodeDesa = resolveDesaCodeFromMaster(p.desa_id, getDesaName(p.desa_id), desaList);
      if (
        q &&
        !p.nomor_invoice.toLowerCase().includes(q) &&
        !kodeDesa.toLowerCase().includes(q) &&
        !getDesaName(p.desa_id).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const totalPiutangAktif = piutangList
      .filter((p) => p.status === 'belum_lunas')
      .reduce((s, p) => s + p.sisa_piutang, 0);
    const perluVerifikasiDesa = piutangList.filter(
      (p) => p.konfirmasi_bayar?.status === 'menunggu_verifikasi'
    ).length;
    const menungguBayarDesa = piutangList.filter(
      (p) => p.status === 'belum_lunas' && p.konfirmasi_bayar?.status !== 'menunggu_verifikasi'
    ).length;
    const jumlahLunas = piutangList.filter((p) => p.status === 'lunas').length;

    const handleVerify = (hasil: 'disetujui' | 'ditolak') => {
      if (!activeTarget) return;
      setPiutangError(null);
      const actorName = currentProfile?.namaLengkap ?? 'Administrator';
      const res = verifyPiutangPayment(
        activeTarget.id,
        hasil,
        actorName,
        verifyNote
      );
      if (!res.ok) {
        setPiutangError(res.error ?? 'Gagal memverifikasi pembayaran desa.');
        return;
      }
      if (hasil === 'disetujui' && res.payAmt && res.payAmt > 0) {
        syncPaymentFromPiutang(
          activeTarget.transaksi_id,
          activeTarget.nomor_invoice,
          res.payAmt,
          res.newSisa ?? 0,
          actorName,
          verifyNote.trim() || undefined
        );
      }
      setPiutangNotice(
        hasil === 'disetujui'
          ? (res.newSisa ?? 0) === 0
            ? `Pelunasan desa untuk invoice ${activeTarget.nomor_invoice} sebesar ${formatRupiah(
                res.payAmt ?? 0
              )} disetujui — Tagihan LUNAS & tercatat ke mutasi kas.`
            : `Verifikasi sementara cicilan desa untuk invoice ${activeTarget.nomor_invoice} sebesar ${formatRupiah(
                res.payAmt ?? 0
              )} dicatat ke mutasi kas. Sisa hutang: ${formatRupiah(res.newSisa ?? 0)} (Belum Lunas).`
          : `Bukti pembayaran desa untuk invoice ${activeTarget.nomor_invoice} ditolak. Desa dapat mengirim bukti ulang.`
      );
      setVerifyNote('');
      setInspectPiutangId(null);
    };

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hutang Piutang Desa</h1>
          <p className="text-sm text-slate-600 mt-1">
            Pembayaran tagihan dilakukan oleh pengguna desa melalui Portal Desa; pengelola website bertugas memeriksa mutasi dan memverifikasi bukti transfer desa.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Total Sisa Piutang Desa</div>
            <div className="text-xl font-bold font-mono-tabular text-rose-700 mt-1">
              {formatRupiah(totalPiutangAktif)}
            </div>
          </div>
          <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4">
            <div className="text-xs font-medium text-amber-800">Perlu Verifikasi Bukti Desa</div>
            <div className="text-xl font-bold font-mono-tabular text-amber-700 mt-1">
              {perluVerifikasiDesa} Pengajuan
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Menunggu Bayar Pengguna Desa</div>
            <div className="text-xl font-bold font-mono-tabular text-slate-900 mt-1">
              {menungguBayarDesa} Tagihan
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Tagihan Lunas</div>
            <div className="text-xl font-bold font-mono-tabular text-emerald-700 mt-1">
              {jumlahLunas} Invoice
            </div>
          </div>
        </div>

        {piutangNotice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{piutangNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setPiutangNotice(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {piutangError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm">
            {piutangError}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <select
            value={String(piutangDesaFilter)}
            onChange={(e) =>
              setPiutangDesaFilter(e.target.value === 'semua' ? 'semua' : Number(e.target.value))
            }
            className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 sm:w-56"
            aria-label="Filter piutang berdasarkan desa"
          >
            <option value="semua">Semua Desa ({piutangList.length})</option>
            {desaList.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {getDesaCode(d.nama_desa, d.id)} · {d.nama_desa}
              </option>
            ))}
          </select>
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={piutangSearch}
              onChange={(e) => setPiutangSearch(e.target.value)}
              placeholder="Cari invoice, kode desa, atau nama desa..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {activeTarget && (
          <div className="bg-white border border-blue-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Verifikasi Pembayaran Desa · {activeTarget.nomor_invoice} ({getDesaName(activeTarget.desa_id)})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sisa tagihan: <strong className="font-mono-tabular text-rose-700">{formatRupiah(activeTarget.sisa_piutang)}</strong> · Jatuh tempo {activeTarget.tanggal_jatuh_tempo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectPiutangId(null);
                  setVerifyNote('');
                }}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>

            {activeTarget.konfirmasi_bayar?.status === 'menunggu_verifikasi' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div>
                      <span className="text-slate-500 block">Nominal Transfer Desa</span>
                      <span className="text-base font-bold font-mono-tabular text-blue-700">
                        {formatRupiah(activeTarget.konfirmasi_bayar.nominal)}
                      </span>
                      <span className="block text-[11px] text-slate-600 mt-0.5">
                        Sisa setelah verifikasi:{' '}
                        <strong className="font-mono-tabular text-slate-900">
                          {formatRupiah(
                            Math.max(0, activeTarget.sisa_piutang - activeTarget.konfirmasi_bayar.nominal)
                          )}
                        </strong>
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Masuk ke Rekening SIMAD</span>
                      <span className="font-semibold text-slate-900">
                        {getBankName(activeTarget.konfirmasi_bayar.bank_tujuan_id)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Bank &amp; Rekening Pengirim Desa</span>
                      <span className="font-semibold text-slate-900">
                        {activeTarget.konfirmasi_bayar.pengirim_bank} · {activeTarget.konfirmasi_bayar.pengirim_atas_nama}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Referensi &amp; Pengaju</span>
                      <span className="font-mono text-slate-800">
                        {activeTarget.konfirmasi_bayar.referensi_transfer || '-'} ({activeTarget.konfirmasi_bayar.oleh_user})
                      </span>
                    </div>
                    {activeTarget.konfirmasi_bayar.catatan && (
                      <div className="sm:col-span-2">
                        <span className="text-slate-500 block">Catatan Desa</span>
                        <span className="text-slate-800">{activeTarget.konfirmasi_bayar.catatan}</span>
                      </div>
                    )}
                  </div>

                  {activeTarget.konfirmasi_bayar.bukti_data_url && (
                    <div className="rounded-xl border border-slate-200 p-3 bg-white">
                      <div className="text-xs font-semibold text-slate-700 mb-2">
                        Lampiran Bukti Transfer ({activeTarget.konfirmasi_bayar.bukti_file_name || 'gambar'})
                      </div>
                      <img
                        src={activeTarget.konfirmasi_bayar.bukti_data_url}
                        alt="Bukti transfer desa"
                        className="max-h-64 rounded-lg border border-slate-200 object-contain"
                      />
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div className="text-xs font-bold text-slate-900">Keputusan Verifikasi Akunting / Admin</div>
                  <div
                    className={`rounded-lg border px-3 py-2 text-[11px] font-medium ${
                      activeTarget.konfirmasi_bayar.nominal < activeTarget.sisa_piutang
                        ? 'border-blue-200 bg-blue-50 text-blue-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {activeTarget.konfirmasi_bayar.nominal < activeTarget.sisa_piutang
                      ? `Pembayaran sebagian: verifikasi akan mencatat cicilan masuk ke kas, sementara sisa hutang ${formatRupiah(
                          Math.max(0, activeTarget.sisa_piutang - activeTarget.konfirmasi_bayar.nominal)
                        )} tetap berstatus Belum Lunas.`
                      : 'Pembayaran penuh sesuai sisa tagihan: verifikasi akan mencatat pemasukan kas dan melunasi invoice ini.'}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Catatan Verifikasi / Alasan Penolakan (Opsional)
                    </label>
                    <textarea
                      rows={2}
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Contoh: Mutasi Bank BRI sudah cocok / Nominal tidak sesuai mutasi..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerify('disetujui')}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      {activeTarget.konfirmasi_bayar.nominal < activeTarget.sisa_piutang
                        ? 'Verifikasi Sementara (Catat Cicilan — Belum Lunas)'
                        : 'Verifikasi Pelunasan — Tandai Lunas & Catat Kas'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerify('ditolak')}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border border-rose-300 bg-white text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="w-4 h-4" />
                      Tolak Bukti Transfer Desa
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                Belum ada pengajuan transfer baru yang menunggu verifikasi pada tagihan ini. Pembayaran hanya dapat dikirim oleh pengguna desa melalui halaman <strong>Transfer Pembayaran</strong>.
              </div>
            )}

            {activeTarget.riwayat_bayar && activeTarget.riwayat_bayar.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-xs font-bold text-slate-800">Riwayat Verifikasi Pembayaran Desa</div>
                <div className="space-y-1.5">
                  {activeTarget.riwayat_bayar.map((rb) => (
                    <div
                      key={rb.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{formatRupiah(rb.nominal)}</span> ·{' '}
                        <span className="text-slate-600">{rb.pengirim_bank} ({rb.pengirim_atas_nama})</span>
                        {rb.catatan_admin && (
                          <span className="text-slate-500"> · {rb.catatan_admin}</span>
                        )}
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                          rb.status === 'disetujui'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {rb.status === 'disetujui' ? `Disetujui (${rb.diverifikasi_oleh ?? 'Admin'})` : 'Ditolak'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Invoice</th>
                  <th className="py-3 px-4 whitespace-nowrap">Desa</th>
                  <th className="py-3 px-4 whitespace-nowrap">Jatuh Tempo</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Piutang Awal</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Sisa Tagihan</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status Pembayaran Desa</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Tindakan Pengelola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredPiutang.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                      Tidak ada data piutang yang sesuai filter desa atau invoice.
                    </td>
                  </tr>
                ) : (
                  filteredPiutang.map((p) => {
                    const pendingVerif = p.konfirmasi_bayar?.status === 'menunggu_verifikasi';
                    const rejectedSubmission = p.konfirmasi_bayar?.status === 'ditolak';
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {p.nomor_invoice}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-medium text-slate-900">{getDesaName(p.desa_id)}</div>
                          <div className="font-mono text-[11px] font-semibold text-blue-700">
                            {resolveDesaCodeFromMaster(p.desa_id, getDesaName(p.desa_id), desaList)}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                          {p.tanggal_jatuh_tempo}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular whitespace-nowrap">
                          {formatRupiah(p.jumlah_awal)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-rose-700 whitespace-nowrap">
                          {formatRupiah(p.sisa_piutang)}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                          {p.status === 'lunas' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Lunas (Terverifikasi)
                            </span>
                          ) : pendingVerif ? (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 bg-amber-100 text-amber-800 font-semibold">
                                <Clock className="w-3 h-3" />
                                Perlu Verifikasi ({formatRupiah(p.konfirmasi_bayar!.nominal)})
                              </span>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Dari {p.konfirmasi_bayar!.pengirim_atas_nama}
                              </div>
                            </div>
                          ) : rejectedSubmission ? (
                            <span className="inline-flex items-center gap-1 text-rose-700">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Bukti Ditolak · Menunggu Ulang Desa
                            </span>
                          ) : p.status === 'belum_lunas' &&
                            (p.sisa_piutang < p.jumlah_awal ||
                              (p.riwayat_bayar?.some((rb) => rb.status === 'disetujui') ?? false)) ? (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 bg-blue-100 text-blue-800 font-semibold">
                                <ShieldCheck className="w-3 h-3" />
                                Terverifikasi Sementara (Belum Lunas)
                              </span>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Terbayar {formatRupiah(Math.max(0, p.jumlah_awal - p.sisa_piutang))} · Menunggu cicilan berikutnya
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              Menunggu Pembayaran Desa
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {pendingVerif ? (
                            <button
                              type="button"
                              onClick={() => {
                                setInspectPiutangId(p.id);
                                setVerifyNote('');
                              }}
                              className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                            >
                              Periksa &amp; Verifikasi
                            </button>
                          ) : p.riwayat_bayar && p.riwayat_bayar.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setInspectPiutangId(p.id)}
                              className="px-3 py-1.5 text-xs font-medium border border-slate-200 bg-white text-slate-700 rounded-lg hover:bg-slate-50"
                            >
                              Riwayat ({p.riwayat_bayar.length})
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Menunggu Desa</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // mode === 'penerimaan'
  const filteredReceiving = pembelianList.filter((po) => {
    if (receiveFilter !== 'semua' && po.status_penerimaan !== receiveFilter) return false;
    const q = receiveSearch.trim().toLowerCase();
    if (
      q &&
      !po.nomor_po.toLowerCase().includes(q) &&
      !getVendorName(po.vendor_id).toLowerCase().includes(q) &&
      !po.items.some((it) => it.nama_produk.toLowerCase().includes(q))
    ) {
      return false;
    }
    return true;
  });

  const activeReceivingPo = pembelianList.find((p) => p.id === receivingPoId) ?? null;

  const openReceiveQcForm = (po: PembelianItem) => {
    setReceivingPoId(po.id);
    setReceiveError(null);
    setReceiveSuratJalan(
      `SJ-${po.nomor_po}-${String((po.riwayat_penerimaan?.length ?? 0) + 1).padStart(2, '0')}`
    );
    setReceiveTanggal(getTodayIso());
    setReceivePetugas(currentProfile?.namaLengkap ?? 'Admin Gudang');
    setReceiveCatatan('');
    const defaults: Record<number, { good: number; damaged: number }> = {};
    po.items.forEach((it) => {
      const processed = (it.qty_diterima ?? 0) + (it.qty_rusak ?? 0);
      const sisa = Math.max(0, it.qty - processed);
      defaults[it.produk_id] = { good: sisa, damaged: 0 };
    });
    setReceiveItemQtys(defaults);
  };

  const handleConfirmReceiveQc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReceivingPo) return;
    setReceiveError(null);

    const itemsPayload = activeReceivingPo.items.map((it) => ({
      produk_id: it.produk_id,
      qty_diterima: receiveItemQtys[it.produk_id]?.good ?? 0,
      qty_rusak: receiveItemQtys[it.produk_id]?.damaged ?? 0,
    }));

    const res = receivePurchase(activeReceivingPo.id, {
      nomor_surat_jalan: receiveSuratJalan,
      tanggal: receiveTanggal,
      petugas: receivePetugas,
      catatan: receiveCatatan,
      items: itemsPayload,
    });

    if (!res.ok) {
      setReceiveError(res.error ?? 'Gagal mencatat penerimaan barang vendor.');
      return;
    }

    const totalGood = itemsPayload.reduce((s, x) => s + x.qty_diterima, 0);
    const totalDamaged = itemsPayload.reduce((s, x) => s + x.qty_rusak, 0);
    setReceiveNotice(
      `Penerimaan ${activeReceivingPo.nomor_po} (${receiveSuratJalan}) tercatat: +${totalGood} unit masuk stok gudang${
        totalDamaged > 0 ? `, ${totalDamaged} unit rusak/retur tidak masuk stok` : ''
      }.`
    );
    setReceivingPoId(null);
    setExpandedReceiveHistoryId(activeReceivingPo.id);
  };

  const countMenunggu = pembelianList.filter((p) => p.status_penerimaan === 'menunggu').length;
  const countSebagian = pembelianList.filter((p) => p.status_penerimaan === 'sebagian').length;
  const countDiterima = pembelianList.filter((p) => p.status_penerimaan === 'diterima').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Penerimaan Barang Vendor (QC Gudang)</h1>
        <p className="text-sm text-slate-600 mt-1">
          Pemeriksaan kualitas (QC), pencatatan surat jalan vendor, penerimaan bertahap, serta pembaruan stok barang baik ke gudang.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total PO Vendor</div>
          <div className="text-xl font-bold font-mono-tabular text-slate-900 mt-1">{pembelianList.length} PO</div>
        </div>
        <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4">
          <div className="text-xs font-medium text-amber-800">Menunggu Pengiriman</div>
          <div className="text-xl font-bold font-mono-tabular text-amber-700 mt-1">{countMenunggu} PO</div>
        </div>
        <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-4">
          <div className="text-xs font-medium text-blue-800">Diterima Sebagian</div>
          <div className="text-xl font-bold font-mono-tabular text-blue-700 mt-1">{countSebagian} PO</div>
        </div>
        <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4">
          <div className="text-xs font-medium text-emerald-800">Selesai Diterima</div>
          <div className="text-xl font-bold font-mono-tabular text-emerald-700 mt-1">{countDiterima} PO</div>
        </div>
      </div>

      {receiveNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-4 h-4 shrink-0" />
            <span>{receiveNotice}</span>
          </div>
          <button type="button" onClick={() => setReceiveNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'semua', label: 'Semua' },
              { id: 'menunggu', label: 'Menunggu' },
              { id: 'sebagian', label: 'Sebagian' },
              { id: 'diterima', label: 'Selesai' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setReceiveFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                receiveFilter === tab.id
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={receiveSearch}
            onChange={(e) => setReceiveSearch(e.target.value)}
            placeholder="Cari No. PO, vendor, atau nama barang..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      {activeReceivingPo && (
        <form onSubmit={handleConfirmReceiveQc} className="bg-white border border-blue-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-blue-600" />
                Pemeriksaan &amp; Penerimaan Barang QC · {activeReceivingPo.nomor_po}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Vendor: <strong className="text-slate-800">{getVendorName(activeReceivingPo.vendor_id)}</strong> · Tanggal PO: {activeReceivingPo.tanggal_po}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReceivingPoId(null)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Batal
            </button>
          </div>

          {receiveError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
              {receiveError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">No. Surat Jalan Vendor</label>
              <input
                type="text"
                required
                value={receiveSuratJalan}
                onChange={(e) => setReceiveSuratJalan(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal Terima</label>
              <input
                type="date"
                required
                value={receiveTanggal}
                onChange={(e) => setReceiveTanggal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Petugas Penerima / QC</label>
              <input
                type="text"
                required
                value={receivePetugas}
                onChange={(e) => setReceivePetugas(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Catatan QC / Kondisi Kemasan</label>
              <input
                type="text"
                value={receiveCatatan}
                onChange={(e) => setReceiveCatatan(e.target.value)}
                placeholder="Contoh: Segel lengkap, kondisi baik"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="table-wrap border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-3">Produk</th>
                  <th className="py-2.5 px-3 text-center">Dipesan</th>
                  <th className="py-2.5 px-3 text-center">Sudah Diproses</th>
                  <th className="py-2.5 px-3 text-center">Sisa Menunggu</th>
                  <th className="py-2.5 px-3 text-center">Diterima Baik (+Stok)</th>
                  <th className="py-2.5 px-3 text-center">Rusak / Retur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeReceivingPo.items.map((it) => {
                  const prevGood = it.qty_diterima ?? 0;
                  const prevDamaged = it.qty_rusak ?? 0;
                  const sisa = Math.max(0, it.qty - prevGood - prevDamaged);
                  const row = receiveItemQtys[it.produk_id] ?? { good: 0, damaged: 0 };
                  return (
                    <tr key={it.produk_id}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{it.nama_produk}</td>
                      <td className="py-2.5 px-3 text-center font-mono-tabular">{it.qty}</td>
                      <td className="py-2.5 px-3 text-center font-mono-tabular text-slate-600">
                        {prevGood} baik{prevDamaged > 0 ? ` · ${prevDamaged} rusak` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono-tabular font-bold text-blue-700">{sisa}</td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={sisa}
                          disabled={sisa === 0}
                          value={row.good}
                          onChange={(e) => {
                            const nextGood = Math.min(sisa, Math.max(0, Number(e.target.value) || 0));
                            const nextDamaged = Math.min(row.damaged, Math.max(0, sisa - nextGood));
                            setReceiveItemQtys((prev) => ({
                              ...prev,
                              [it.produk_id]: { good: nextGood, damaged: nextDamaged },
                            }));
                          }}
                          className="w-20 px-2 py-1 text-center font-mono-tabular border border-slate-300 rounded-md"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, sisa - row.good)}
                          disabled={sisa === 0}
                          value={row.damaged}
                          onChange={(e) => {
                            const maxDamaged = Math.max(0, sisa - row.good);
                            const nextDamaged = Math.min(maxDamaged, Math.max(0, Number(e.target.value) || 0));
                            setReceiveItemQtys((prev) => ({
                              ...prev,
                              [it.produk_id]: { ...row, damaged: nextDamaged },
                            }));
                          }}
                          className="w-20 px-2 py-1 text-center font-mono-tabular border border-slate-300 rounded-md"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              Hanya unit berstatus <strong>Diterima Baik</strong> yang akan ditambahkan ke stok tersedia gudang. Unit <strong>Rusak / Retur</strong> dicatat terpisah untuk klaim vendor.
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
            >
              <Check className="w-4 h-4" />
              Simpan Berita Acara Penerimaan
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="table-wrap">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Nomor PO</th>
                <th className="py-3 px-4 whitespace-nowrap">Vendor</th>
                <th className="py-3 px-4 whitespace-nowrap">Progres Item &amp; QC</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredReceiving.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-sm text-slate-500">
                    Tidak ada data Purchase Order yang sesuai filter penerimaan.
                  </td>
                </tr>
              ) : (
                filteredReceiving.map((po) => {
                  const history = po.riwayat_penerimaan ?? [];
                  const isHistOpen = expandedReceiveHistoryId === po.id;
                  return (
                    <React.Fragment key={po.id}>
                      <tr className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          <div>{po.nomor_po}</div>
                          <div className="text-[11px] font-normal text-slate-400">{po.tanggal_po}</div>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {getVendorName(po.vendor_id)}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          <div className="space-y-1">
                            {po.items.map((it) => {
                              const good = it.qty_diterima ?? (po.status_penerimaan === 'diterima' ? it.qty : 0);
                              const damaged = it.qty_rusak ?? 0;
                              return (
                                <div key={it.produk_id} className="flex flex-wrap items-center gap-2">
                                  <span className="font-medium text-slate-900">{it.nama_produk}</span>
                                  <span className="font-mono-tabular text-slate-500">
                                    ({good}/{it.qty} baik{damaged > 0 ? `, ${damaged} rusak` : ''})
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                              po.status_penerimaan === 'diterima'
                                ? 'bg-emerald-100 text-emerald-700'
                                : po.status_penerimaan === 'sebagian'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {po.status_penerimaan === 'diterima'
                              ? 'Diterima & Masuk Stok'
                              : po.status_penerimaan === 'sebagian'
                                ? 'Diterima Sebagian'
                                : 'Menunggu Pengiriman'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          {history.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedReceiveHistoryId(isHistOpen ? null : po.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 bg-white text-slate-700 rounded-lg hover:bg-slate-50"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Surat Jalan ({history.length})
                            </button>
                          )}
                          {po.status_penerimaan !== 'diterima' ? (
                            <button
                              type="button"
                              onClick={() => openReceiveQcForm(po)}
                              className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                            >
                              {po.status_penerimaan === 'sebagian' ? 'Lanjutkan Terima (QC)' : 'Proses Penerimaan (QC)'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Selesai</span>
                          )}
                        </td>
                      </tr>
                      {isHistOpen && history.length > 0 && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={5} className="px-5 py-3">
                            <div className="text-xs font-bold text-slate-700 mb-2">
                              Riwayat Surat Jalan &amp; QC ({po.nomor_po})
                            </div>
                            <div className="space-y-2">
                              {history.map((log) => (
                                <div
                                  key={log.id}
                                  className="rounded-lg border border-slate-200 bg-white p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                >
                                  <div>
                                    <div className="font-mono font-bold text-slate-900">
                                      {log.nomor_surat_jalan} · {log.tanggal}
                                    </div>
                                    <div className="text-slate-600 mt-0.5">
                                      Petugas QC: <strong>{log.petugas}</strong> · {log.catatan}
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    {log.items.map((li) => (
                                      <span
                                        key={li.produk_id}
                                        className="rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-700 font-mono-tabular"
                                      >
                                        {li.nama_produk}: +{li.qty_diterima} baik
                                        {li.qty_rusak > 0 ? ` / ${li.qty_rusak} rusak` : ''}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
