import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  BankItem,
  BiayaItem,
  DesaItem,
  JadwalKunjunganItem,
  KategoriItem,
  LayananItem,
  MaintenanceChecklist,
  MutasiKasItem,
  PembelianItem,
  PenerimaanLogItem,
  PeralatanItem,
  PengaturanPembayaran,
  PiutangItem,
  PiutangPengajuanBayar,
  ProdukItem,
  PromoBannerItem,
  StockOpnameLog,
  TransaksiItem,
  VendorItem,
  WebsiteDesaItem,
  WebsiteMaintenanceItem,
} from '../types/simad';
import {
  INITIAL_BANK,
  INITIAL_BIAYA,
  INITIAL_DESA,
  INITIAL_KATEGORI,
  INITIAL_LAYANAN,
  INITIAL_PERALATAN,
  INITIAL_PRODUK,
  INITIAL_PROMO,
  INITIAL_VENDOR,
  INITIAL_WEBSITE_DESA,
} from '../data/simadSeed';
import { generateDesaInvoiceCode } from '../utils/invoiceCode';
import { getCurrentYear, getOffsetDateIso, getTodayIso } from '../utils/dateHelper';
import { SIMAD_STATE_STORAGE_KEY } from '../utils/cacheManager';
import { resolveValidBankId } from '../utils/saldoBank';

export interface SimadState {
  desaList: DesaItem[];
  kategoriList: KategoriItem[];
  produkList: ProdukItem[];
  vendorList: VendorItem[];
  layananList: LayananItem[];
  transaksiList: TransaksiItem[];
  pembelianList: PembelianItem[];
  piutangList: PiutangItem[];
  bankList: BankItem[];
  mutasiList: MutasiKasItem[];
  peralatanList: PeralatanItem[];
  biayaList: BiayaItem[];
  websiteDesaList: WebsiteDesaItem[];
  maintenanceList: WebsiteMaintenanceItem[];
  jadwalList: JadwalKunjunganItem[];
  promoList: PromoBannerItem[];
  opnameLogs: StockOpnameLog[];
  /** Pengaturan pembayaran portal (rekening admin utama & persentase DP) */
  pengaturanPembayaran: PengaturanPembayaran;
}

const DEFAULT_STATE: SimadState = {
  desaList: INITIAL_DESA,
  kategoriList: INITIAL_KATEGORI,
  produkList: INITIAL_PRODUK,
  vendorList: INITIAL_VENDOR,
  layananList: INITIAL_LAYANAN,
  transaksiList: [],
  pembelianList: [],
  piutangList: [],
  bankList: INITIAL_BANK,
  mutasiList: [],
  peralatanList: INITIAL_PERALATAN,
  biayaList: INITIAL_BIAYA,
  websiteDesaList: INITIAL_WEBSITE_DESA,
  maintenanceList: [],
  jadwalList: [],
  promoList: INITIAL_PROMO,
  opnameLogs: [],
  pengaturanPembayaran: { rekeningUtamaId: null, dpPersenDefault: 30 },
};

const STORAGE_KEY = SIMAD_STATE_STORAGE_KEY;

interface SimadContextValue extends SimadState {
  storageWarning: string | null;
  clearStorageWarning: () => void;
  setPengaturanPembayaran: (next: Partial<PengaturanPembayaran>) => void;
  createSale: (payload: {
    desa_id: number;
    metode_pembayaran: 'tunai' | 'dp_pelunasan' | 'tempo';
    dp_amount: number;
    jatuh_tempo: string | null;
    catatan: string;
    bank_id: number;
    items: { produk_id: number; nama_item: string; qty: number; harga: number }[];
    /** Nominal yang sudah tercatat ke mutasiList sebelum konversi POS agar tidak double-counting */
    skipMutasiAmount?: number;
  }) => TransaksiItem;
  cancelSale: (id: number) => void;
  payPiutang: (
    piutangId: number,
    amount: number,
    bankId: number,
    meta?: {
      pengirim_bank?: string;
      pengirim_atas_nama?: string;
      referensi_transfer?: string;
      catatan?: string;
      admin_name?: string;
    }
  ) => void;
  submitPiutangPaymentByDesa: (
    piutangId: number,
    payload: {
      nominal: number;
      bank_tujuan_id: number;
      pengirim_bank: string;
      pengirim_atas_nama: string;
      referensi_transfer?: string;
      catatan?: string;
      bukti_data_url?: string;
      bukti_file_name?: string;
      oleh_user: string;
    }
  ) => { ok: boolean; error?: string };
  verifyPiutangPayment: (
    piutangId: number,
    hasil: 'disetujui' | 'ditolak',
    adminName: string,
    catatanAdmin?: string
  ) => { ok: boolean; error?: string; payAmt?: number; newSisa?: number };
  createPurchase: (payload: {
    vendor_id: number;
    status_pembayaran: 'lunas' | 'belum_lunas';
    catatan: string;
    bank_id?: number;
    items: { produk_id: number; nama_produk: string; qty: number; harga: number }[];
  }) => PembelianItem;
  receivePurchase: (
    pembelianId: number,
    payload?: {
      nomor_surat_jalan?: string;
      tanggal?: string;
      petugas?: string;
      catatan?: string;
      items?: { produk_id: number; qty_diterima: number; qty_rusak?: number }[];
    }
  ) => { ok: boolean; error?: string };
  markPurchasePaid: (pembelianId: number, bankId?: number) => void;
  addBank: (bank: Omit<BankItem, 'id'>) => void;
  toggleBankStatus: (id: number) => void;
  addMutasi: (mutasi: Omit<MutasiKasItem, 'id'>) => void;
  addProduk: (produk: Omit<ProdukItem, 'id'>) => void;
  updateProdukStok: (id: number, stok: number) => void;
  updateProduk: (id: number, patch: Partial<Omit<ProdukItem, 'id'>>) => void;
  toggleProdukStatus: (id: number) => void;
  addKategori: (kat: Omit<KategoriItem, 'id'>) => void;
  toggleKategoriStatus: (id: number) => void;
  recordStockOpname: (produkId: number, stokFisik: number, catatan: string) => void;
  addVendor: (vendor: Omit<VendorItem, 'id'>) => void;
  toggleVendorStatus: (id: number) => void;
  addLayanan: (layanan: Omit<LayananItem, 'id'>) => void;
  toggleLayananStatus: (id: number) => void;
  addDesa: (desa: Omit<DesaItem, 'id'>) => void;
  updateDesa: (id: number, patch: Partial<Omit<DesaItem, 'id'>>) => void;
  updateDesaCoords: (id: number, lat: number, lng: number) => void;
  addPeralatan: (item: Omit<PeralatanItem, 'id'>) => void;
  updatePeralatan: (id: number, patch: Partial<Omit<PeralatanItem, 'id'>>) => void;
  addBiaya: (item: Omit<BiayaItem, 'id'>) => void;
  toggleBiayaStatus: (id: number) => void;
  addWebsiteDesa: (item: Omit<WebsiteDesaItem, 'id'>) => void;
  updateWebsiteDesa: (id: number, patch: Partial<Omit<WebsiteDesaItem, 'id'>>) => void;
  addMaintenance: (item: Omit<WebsiteMaintenanceItem, 'id' | 'checklist' | 'status'>) => void;
  toggleMaintenanceCheck: (maintenanceId: number, key: keyof MaintenanceChecklist) => void;
  verifyMaintenance: (maintenanceId: number) => void;
  addJadwal: (item: Omit<JadwalKunjunganItem, 'id'>) => void;
  updateJadwalStatus: (id: number, status: JadwalKunjunganItem['status']) => void;
  addPromo: (promo: Omit<PromoBannerItem, 'id'>) => void;
  togglePromoStatus: (id: number) => void;
  deletePromo: (id: number) => void;
  resetAllData: () => void;
  restoreSnapshot: (snapshot: SimadState) => void;
}

const SimadContext = createContext<SimadContextValue | null>(null);

const LEGACY_BANK_SALDO_BY_CODE: Record<string, number> = {
  'BRI-01': 65000000,
  'JTG-01': 42500000,
  'BCA-01': 28000000,
  'KAS-01': 6500000,
};

export const SimadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SimadState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SimadState>;
        const hydratedBanks = Array.isArray(parsed.bankList)
          ? parsed.bankList.map((b) =>
              LEGACY_BANK_SALDO_BY_CODE[b.kode_bank] === b.saldo_awal
                ? { ...b, saldo_awal: 0 }
                : b
            )
          : DEFAULT_STATE.bankList;
        return { ...DEFAULT_STATE, ...parsed, bankList: hydratedBanks };
      }
    } catch {
      // ignore storage failure
    }
    return DEFAULT_STATE;
  });

  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const clearStorageWarning = () => setStorageWarning(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setStorageWarning(null);
    } catch {
      setStorageWarning(
        'Kapasitas penyimpanan browser penuh — perubahan terbaru data SIMAD mungkin belum tersimpan permanen.'
      );
    }
  }, [state]);

  /** Perbarui pengaturan pembayaran portal (rekening admin utama & DP default) */
  const setPengaturanPembayaran = (next: Partial<PengaturanPembayaran>) =>
    setState((s) => ({ ...s, pengaturanPembayaran: { ...s.pengaturanPembayaran, ...next } }));

  const createSale: SimadContextValue['createSale'] = (payload) => {
    const total = payload.items.reduce((acc, it) => acc + it.qty * it.harga, 0);
    const paid =
      payload.metode_pembayaran === 'tunai'
        ? total
        : payload.metode_pembayaran === 'tempo'
          ? 0
          : Math.min(total, Math.max(0, payload.dp_amount));
    const sisa = Math.max(0, total - paid);
    const nextId = Math.max(0, ...state.transaksiList.map((t) => t.id)) + 1;
    const desaObj = state.desaList.find((d) => d.id === payload.desa_id);
    const { invoiceCode: invNo, kodeDesa } = generateDesaInvoiceCode(
      state.transaksiList.map((t) => t.nomor_invoice),
      payload.desa_id,
      desaObj?.nama_desa ?? 'Desa'
    );
    const today = getTodayIso();
    const defaultDue = getOffsetDateIso(14);

    const newTx: TransaksiItem = {
      id: nextId,
      nomor_invoice: invNo,
      kode_desa: kodeDesa,
      desa_id: payload.desa_id,
      tanggal: today,
      metode_pembayaran: payload.metode_pembayaran,
      total_amount: total,
      dp_amount: paid,
      sisa_amount: sisa,
      jatuh_tempo: sisa > 0 ? payload.jatuh_tempo || defaultDue : null,
      status_transaksi: sisa === 0 ? 'selesai' : 'diproses',
      status_pembayaran: sisa === 0 ? 'lunas' : paid > 0 ? 'dp' : 'belum_bayar',
      catatan: payload.catatan,
      items: payload.items,
    };

    setState((s) => {
      const updatedProduk = s.produkList.map((p) => {
        if (p.jenis === 'layanan') return p;
        const qtyBought = payload.items
          .filter((i) => i.produk_id === p.id)
          .reduce((sum, i) => sum + i.qty, 0);
        if (qtyBought <= 0) return p;
        return { ...p, stok_tersedia: Math.max(0, p.stok_tersedia - qtyBought) };
      });

      const desaName = s.desaList.find((d) => d.id === payload.desa_id)?.nama_desa ?? 'Desa';
      const mutasiPaid = Math.max(0, paid - Math.max(0, payload.skipMutasiAmount ?? 0));
      const updatedMutasi =
        mutasiPaid > 0
          ? [
              {
                id: Math.max(0, ...s.mutasiList.map((m) => m.id)) + 1,
                bank_id: resolveValidBankId(s.bankList, payload.bank_id),
                tanggal: today,
                jenis: 'pemasukan' as const,
                nominal: mutasiPaid,
                keterangan: `Pembayaran ${invNo} (${desaName})`,
                referensi: invNo,
              },
              ...s.mutasiList,
            ]
          : s.mutasiList;

      const updatedPiutang =
        sisa > 0
          ? [
              {
                id: Math.max(0, ...s.piutangList.map((p) => p.id)) + 1,
                transaksi_id: nextId,
                nomor_invoice: invNo,
                desa_id: payload.desa_id,
                jumlah_awal: sisa,
                sisa_piutang: sisa,
                tanggal_jatuh_tempo: payload.jatuh_tempo || defaultDue,
                status: 'belum_lunas' as const,
              },
              ...s.piutangList,
            ]
          : s.piutangList;

      return {
        ...s,
        produkList: updatedProduk,
        transaksiList: [newTx, ...s.transaksiList],
        mutasiList: updatedMutasi,
        piutangList: updatedPiutang,
      };
    });

    return newTx;
  };

  const cancelSale = (id: number) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((s) => {
      const target = s.transaksiList.find((t) => t.id === id);
      if (!target || target.status_transaksi === 'dibatalkan') return s;

      // Kembalikan stok barang fisik yang sebelumnya terpotong
      const restoredProduk = s.produkList.map((p) => {
        if (p.jenis === 'layanan') return p;
        const qtyReturned = target.items
          .filter((it) => it.produk_id === p.id)
          .reduce((sum, it) => sum + it.qty, 0);
        if (qtyReturned <= 0) return p;
        return { ...p, stok_tersedia: p.stok_tersedia + qtyReturned };
      });

      // Nol-kan sisa piutang terkait transaksi yang dibatalkan agar KPI tetap akurat
      const updatedPiutang = s.piutangList.map((p) =>
        p.transaksi_id === id ? { ...p, sisa_piutang: 0, status: 'lunas' as const } : p
      );

      // Jika sudah ada dana masuk (tunai/DP), catat mutasi pengembalian dana (refund)
      let updatedMutasi = s.mutasiList;
      if (target.dp_amount > 0) {
        const origMutasi = s.mutasiList.find(
          (m) => m.referensi === target.nomor_invoice && m.jenis === 'pemasukan'
        );
        const refundBank =
          (origMutasi ? s.bankList.find((b) => b.id === origMutasi.bank_id) : undefined) ??
          s.bankList.find((b) => b.status === 'aktif') ??
          s.bankList[0];
        if (refundBank) {
          const desaName = s.desaList.find((d) => d.id === target.desa_id)?.nama_desa ?? 'Desa';
          updatedMutasi = [
            {
              id: Math.max(0, ...s.mutasiList.map((m) => m.id)) + 1,
              bank_id: refundBank.id,
              tanggal: today,
              jenis: 'pengeluaran',
              nominal: target.dp_amount,
              keterangan: `Refund pembatalan ${target.nomor_invoice} (${desaName})`,
              referensi: target.nomor_invoice,
            },
            ...s.mutasiList,
          ];
        }
      }

      return {
        ...s,
        produkList: restoredProduk,
        piutangList: updatedPiutang,
        mutasiList: updatedMutasi,
        transaksiList: s.transaksiList.map((t) =>
          t.id === id ? { ...t, status_transaksi: 'dibatalkan', sisa_amount: 0 } : t
        ),
      };
    });
  };

  const payPiutang: SimadContextValue['payPiutang'] = (piutangId, amount, bankId, meta) => {
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    setState((s) => {
      const target = s.piutangList.find((p) => p.id === piutangId);
      if (!target || amount <= 0) return s;
      const payAmt = Math.min(amount, target.sisa_piutang);
      if (payAmt <= 0) return s;
      const newSisa = target.sisa_piutang - payAmt;
      const desaName = s.desaList.find((d) => d.id === target.desa_id)?.nama_desa ?? 'Desa';

      const logEntry: PiutangPengajuanBayar | null = meta
        ? {
            id: Date.now(),
            tanggal_iso: nowIso,
            nominal: payAmt,
            bank_tujuan_id: bankId,
            pengirim_bank: meta.pengirim_bank?.trim() || 'Transfer Bank',
            pengirim_atas_nama: meta.pengirim_atas_nama?.trim() || desaName,
            referensi_transfer: meta.referensi_transfer?.trim() || target.nomor_invoice,
            catatan: meta.catatan?.trim() || undefined,
            oleh_user: meta.pengirim_atas_nama?.trim() || desaName,
            status: 'disetujui',
            diverifikasi_oleh: meta.admin_name || 'Administrator',
            diverifikasi_iso: nowIso,
            catatan_admin:
              newSisa === 0
                ? 'Pelunasan tagihan terverifikasi lunas.'
                : `Verifikasi sementara cicilan (${formatRupiah(payAmt)}). Sisa: ${formatRupiah(newSisa)}.`,
          }
        : null;

      return {
        ...s,
        piutangList: s.piutangList.map((p) =>
          p.id === piutangId
            ? {
                ...p,
                sisa_piutang: newSisa,
                status: newSisa === 0 ? 'lunas' : 'belum_lunas',
                ...(logEntry ? { riwayat_bayar: [logEntry, ...(p.riwayat_bayar ?? [])] } : {}),
              }
            : p
        ),
        transaksiList: s.transaksiList.map((t) =>
          t.id === target.transaksi_id
            ? {
                ...t,
                dp_amount: t.dp_amount + payAmt,
                sisa_amount: Math.max(0, t.sisa_amount - payAmt),
                status_pembayaran: newSisa === 0 ? 'lunas' : 'dp',
                status_transaksi: newSisa === 0 ? 'selesai' : t.status_transaksi,
              }
            : t
        ),
        mutasiList: [
          {
            id: Math.max(0, ...s.mutasiList.map((m) => m.id)) + 1,
            bank_id: resolveValidBankId(s.bankList, bankId),
            tanggal: today,
            jenis: 'pemasukan',
            nominal: payAmt,
            keterangan: `${newSisa === 0 ? 'Pelunasan' : 'Cicilan'} piutang ${target.nomor_invoice} (${desaName})`,
            referensi: meta?.referensi_transfer?.trim() || target.nomor_invoice,
          },
          ...s.mutasiList,
        ],
      };
    });
  };

  const submitPiutangPaymentByDesa: SimadContextValue['submitPiutangPaymentByDesa'] = (
    piutangId,
    payload
  ) => {
    const target = state.piutangList.find((p) => p.id === piutangId);
    if (!target || target.status === 'lunas' || target.sisa_piutang <= 0) {
      return { ok: false, error: 'Tagihan piutang tidak ditemukan atau sudah lunas.' };
    }
    if (target.konfirmasi_bayar?.status === 'menunggu_verifikasi') {
      return { ok: false, error: 'Pembayaran sebelumnya masih menunggu verifikasi Admin.' };
    }
    const nominal = Math.min(target.sisa_piutang, Math.max(0, Math.round(payload.nominal)));
    if (nominal <= 0) {
      return { ok: false, error: 'Nominal pembayaran harus lebih dari Rp 0.' };
    }
    if (!payload.pengirim_bank.trim()) {
      return { ok: false, error: 'Bank pengirim desa wajib dipilih.' };
    }
    if (!payload.pengirim_atas_nama.trim()) {
      return { ok: false, error: 'Nama pemilik rekening pengirim wajib diisi.' };
    }
    if (!payload.referensi_transfer?.trim()) {
      return { ok: false, error: 'Nomor referensi / jam transfer wajib diisi.' };
    }
    if (!payload.bukti_data_url) {
      return { ok: false, error: 'Lampiran foto/screenshot bukti transfer wajib diunggah.' };
    }

    const pengajuan: PiutangPengajuanBayar = {
      id: Date.now(),
      tanggal_iso: new Date().toISOString(),
      nominal,
      bank_tujuan_id: payload.bank_tujuan_id,
      pengirim_bank: payload.pengirim_bank.trim(),
      pengirim_atas_nama: payload.pengirim_atas_nama.trim(),
      referensi_transfer: payload.referensi_transfer.trim(),
      catatan: payload.catatan?.trim() || undefined,
      bukti_data_url: payload.bukti_data_url,
      bukti_file_name: payload.bukti_file_name || undefined,
      oleh_user: payload.oleh_user,
      status: 'menunggu_verifikasi',
    };

    setState((s) => ({
      ...s,
      piutangList: s.piutangList.map((p) =>
        p.id === piutangId ? { ...p, konfirmasi_bayar: pengajuan } : p
      ),
    }));
    return { ok: true };
  };

  const verifyPiutangPayment: SimadContextValue['verifyPiutangPayment'] = (
    piutangId,
    hasil,
    adminName,
    catatanAdmin
  ) => {
    const target = state.piutangList.find((p) => p.id === piutangId);
    const pending = target?.konfirmasi_bayar;
    if (!target || !pending || pending.status !== 'menunggu_verifikasi') {
      return { ok: false, error: 'Tidak ada pengajuan pembayaran desa yang menunggu verifikasi.' };
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);

    if (hasil === 'ditolak') {
      const rejectedEntry: PiutangPengajuanBayar = {
        ...pending,
        status: 'ditolak',
        diverifikasi_oleh: adminName,
        diverifikasi_iso: nowIso,
        catatan_admin: catatanAdmin?.trim() || 'Bukti atau nominal transfer belum sesuai mutasi rekening.',
      };
      setState((s) => ({
        ...s,
        piutangList: s.piutangList.map((p) =>
          p.id === piutangId
            ? {
                ...p,
                konfirmasi_bayar: rejectedEntry,
                riwayat_bayar: [rejectedEntry, ...(p.riwayat_bayar ?? [])],
              }
            : p
        ),
      }));
      return { ok: true, payAmt: 0, newSisa: target.sisa_piutang };
    }

    const payAmt = Math.min(pending.nominal, target.sisa_piutang);
    const newSisa = Math.max(0, target.sisa_piutang - payAmt);
    const approvedEntry: PiutangPengajuanBayar = {
      ...pending,
      nominal: payAmt,
      status: 'disetujui',
      diverifikasi_oleh: adminName,
      diverifikasi_iso: nowIso,
      catatan_admin:
        catatanAdmin?.trim() ||
        (newSisa === 0
          ? 'Pelunasan piutang desa terverifikasi lunas masuk kas.'
          : `Verifikasi sementara cicilan ${formatRupiah(payAmt)} — sisa hutang ${formatRupiah(newSisa)}.`),
    };

    setState((s) => {
      const desaName = s.desaList.find((d) => d.id === target.desa_id)?.nama_desa ?? 'Desa';
      return {
        ...s,
        piutangList: s.piutangList.map((p) =>
          p.id === piutangId
            ? {
                ...p,
                sisa_piutang: newSisa,
                status: newSisa === 0 ? 'lunas' : 'belum_lunas',
                konfirmasi_bayar: undefined,
                riwayat_bayar: [approvedEntry, ...(p.riwayat_bayar ?? [])],
              }
            : p
        ),
        transaksiList: s.transaksiList.map((t) =>
          t.id === target.transaksi_id
            ? {
                ...t,
                dp_amount: t.dp_amount + payAmt,
                sisa_amount: Math.max(0, t.sisa_amount - payAmt),
                status_pembayaran: newSisa === 0 ? 'lunas' : 'dp',
                status_transaksi: newSisa === 0 ? 'selesai' : t.status_transaksi,
              }
            : t
        ),
        mutasiList: [
          {
            id: Math.max(0, ...s.mutasiList.map((m) => m.id)) + 1,
            bank_id: resolveValidBankId(s.bankList, pending.bank_tujuan_id),
            tanggal: today,
            jenis: 'pemasukan',
            nominal: payAmt,
            keterangan: `${newSisa === 0 ? 'Pelunasan' : 'Verifikasi sementara cicilan'} piutang desa ${target.nomor_invoice} (${desaName} · ${adminName})`,
            referensi: pending.referensi_transfer || target.nomor_invoice,
          },
          ...s.mutasiList,
        ],
      };
    });
    return { ok: true, payAmt, newSisa };
  };

  const createPurchase: SimadContextValue['createPurchase'] = (payload) => {
    const today = getTodayIso();
    const total = payload.items.reduce((sum, it) => sum + it.qty * it.harga, 0);
    const nextId = Math.max(0, ...state.pembelianList.map((p) => p.id)) + 1;
    const poNo = `PO-${getCurrentYear()}-${String(nextId).padStart(3, '0')}`;
    const newPo: PembelianItem = {
      id: nextId,
      nomor_po: poNo,
      vendor_id: payload.vendor_id,
      tanggal_po: today,
      total_amount: total,
      status_pembayaran: payload.status_pembayaran,
      status_penerimaan: 'menunggu',
      catatan: payload.catatan,
      items: payload.items.map((it) => ({ ...it, qty_diterima: 0, qty_rusak: 0 })),
      riwayat_penerimaan: [],
    };

    setState((s) => {
      const payBank =
        (payload.bank_id ? s.bankList.find((b) => b.id === payload.bank_id) : undefined) ??
        s.bankList.find((b) => b.status === 'aktif') ??
        s.bankList[0];
      const vendorName = s.vendorList.find((v) => v.id === payload.vendor_id)?.nama_vendor ?? 'Vendor';

      return {
        ...s,
        pembelianList: [newPo, ...s.pembelianList],
        mutasiList:
          payload.status_pembayaran === 'lunas' && payBank && total > 0
            ? [
                {
                  id: Math.max(0, ...s.mutasiList.map((m) => m.id)) + 1,
                  bank_id: payBank.id,
                  tanggal: today,
                  jenis: 'pengeluaran',
                  nominal: total,
                  keterangan: `Pembelian lunas ${poNo} (${vendorName})`,
                  referensi: poNo,
                },
                ...s.mutasiList,
              ]
            : s.mutasiList,
      };
    });

    return newPo;
  };

  const receivePurchase: SimadContextValue['receivePurchase'] = (pembelianId, payload) => {
    const poCurrent = state.pembelianList.find((p) => p.id === pembelianId);
    if (!poCurrent || poCurrent.status_penerimaan === 'diterima') {
      return { ok: false, error: 'PO tidak ditemukan atau seluruh barang sudah selesai diterima.' };
    }

    const today = payload?.tanggal?.trim() || getTodayIso();
    const suratJalan =
      payload?.nomor_surat_jalan?.trim() || `SJ-${poCurrent.nomor_po}-${(poCurrent.riwayat_penerimaan?.length ?? 0) + 1}`;
    const petugas = payload?.petugas?.trim() || 'Admin Gudang';
    const catatan = payload?.catatan?.trim() || 'Penerimaan barang vendor lolos pemeriksaan QC gudang.';

    // Hitung delta penerimaan tiap item
    const deltas = poCurrent.items.map((item) => {
      const alreadyProcessed = (item.qty_diterima ?? 0) + (item.qty_rusak ?? 0);
      const remaining = Math.max(0, item.qty - alreadyProcessed);
      const inputRow = payload?.items?.find((x) => x.produk_id === item.produk_id);
      const good = payload?.items
        ? Math.min(remaining, Math.max(0, Math.round(inputRow?.qty_diterima ?? 0)))
        : remaining;
      const maxDamaged = Math.max(0, remaining - good);
      const damaged = payload?.items
        ? Math.min(maxDamaged, Math.max(0, Math.round(inputRow?.qty_rusak ?? 0)))
        : 0;
      return {
        produk_id: item.produk_id,
        nama_produk: item.nama_produk,
        qty_diterima: good,
        qty_rusak: damaged,
      };
    });

    const totalDelta = deltas.reduce((sum, d) => sum + d.qty_diterima + d.qty_rusak, 0);
    if (totalDelta <= 0) {
      return {
        ok: false,
        error: 'Masukkan minimal 1 unit barang diterima baik atau rusak/retur untuk diproses.',
      };
    }

    setState((s) => {
      const po = s.pembelianList.find((p) => p.id === pembelianId);
      if (!po || po.status_penerimaan === 'diterima') return s;

      const updatedProduk = s.produkList.map((prod) => {
        const qtyGoodAdded = deltas
          .filter((d) => d.produk_id === prod.id)
          .reduce((sum, d) => sum + d.qty_diterima, 0);
        if (qtyGoodAdded <= 0) return prod;
        return { ...prod, stok_tersedia: prod.stok_tersedia + qtyGoodAdded };
      });

      const updatedItems = po.items.map((item) => {
        const delta = deltas.find((d) => d.produk_id === item.produk_id);
        if (!delta) return item;
        return {
          ...item,
          qty_diterima: (item.qty_diterima ?? 0) + delta.qty_diterima,
          qty_rusak: (item.qty_rusak ?? 0) + delta.qty_rusak,
        };
      });

      const allComplete = updatedItems.every(
        (it) => (it.qty_diterima ?? 0) + (it.qty_rusak ?? 0) >= it.qty
      );
      const anyProcessed = updatedItems.some(
        (it) => (it.qty_diterima ?? 0) + (it.qty_rusak ?? 0) > 0
      );
      const nextStatus: PembelianItem['status_penerimaan'] = allComplete
        ? 'diterima'
        : anyProcessed
          ? 'sebagian'
          : 'menunggu';

      const newLog: PenerimaanLogItem = {
        id: Math.max(0, ...(po.riwayat_penerimaan ?? []).map((r) => r.id)) + 1,
        tanggal: today,
        nomor_surat_jalan: suratJalan,
        petugas,
        catatan,
        items: deltas.filter((d) => d.qty_diterima > 0 || d.qty_rusak > 0),
      };

      return {
        ...s,
        produkList: updatedProduk,
        pembelianList: s.pembelianList.map((p) =>
          p.id === pembelianId
            ? {
                ...p,
                status_penerimaan: nextStatus,
                items: updatedItems,
                riwayat_penerimaan: [newLog, ...(p.riwayat_penerimaan ?? [])],
              }
            : p
        ),
      };
    });

    return { ok: true };
  };

  const markPurchasePaid = (pembelianId: number, bankId?: number) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((s) => {
      const po = s.pembelianList.find((p) => p.id === pembelianId);
      if (!po || po.status_pembayaran === 'lunas') return s;
      const activeBank =
        (bankId ? s.bankList.find((b) => b.id === bankId) : undefined) ??
        s.bankList.find((b) => b.status === 'aktif') ??
        s.bankList[0];
      const vendorName = s.vendorList.find((v) => v.id === po.vendor_id)?.nama_vendor ?? 'Vendor';
      return {
        ...s,
        pembelianList: s.pembelianList.map((p) =>
          p.id === pembelianId ? { ...p, status_pembayaran: 'lunas' } : p
        ),
        mutasiList: activeBank
          ? [
              {
                id: Math.max(0, ...s.mutasiList.map((m) => m.id)) + 1,
                bank_id: activeBank.id,
                tanggal: today,
                jenis: 'pengeluaran',
                nominal: po.total_amount,
                keterangan: `Pelunasan ${po.nomor_po} (${vendorName})`,
                referensi: po.nomor_po,
              },
              ...s.mutasiList,
            ]
          : s.mutasiList,
      };
    });
  };

  const addBank = (bank: Omit<BankItem, 'id'>) =>
    setState((s) => ({
      ...s,
      bankList: [...s.bankList, { ...bank, id: Math.max(0, ...s.bankList.map((b) => b.id)) + 1 }],
    }));

  const toggleBankStatus = (id: number) =>
    setState((s) => ({
      ...s,
      bankList: s.bankList.map((b) =>
        b.id === id ? { ...b, status: b.status === 'aktif' ? 'nonaktif' : 'aktif' } : b
      ),
    }));

  const addMutasi = (mutasi: Omit<MutasiKasItem, 'id'>) =>
    setState((s) => ({
      ...s,
      mutasiList: [
        {
          ...mutasi,
          bank_id: resolveValidBankId(s.bankList, mutasi.bank_id),
          id: Math.max(0, ...s.mutasiList.map((m) => m.id)) + 1,
        },
        ...s.mutasiList,
      ],
    }));

  const addProduk = (produk: Omit<ProdukItem, 'id'>) =>
    setState((s) => ({
      ...s,
      produkList: [{ ...produk, id: Math.max(0, ...s.produkList.map((p) => p.id)) + 1 }, ...s.produkList],
    }));

  const updateProdukStok = (id: number, stok: number) =>
    setState((s) => ({
      ...s,
      produkList: s.produkList.map((p) => (p.id === id ? { ...p, stok_tersedia: Math.max(0, stok) } : p)),
    }));

  const updateProduk = (id: number, patch: Partial<Omit<ProdukItem, 'id'>>) =>
    setState((s) => ({
      ...s,
      produkList: s.produkList.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));

  const toggleProdukStatus = (id: number) =>
    setState((s) => ({
      ...s,
      produkList: s.produkList.map((p) =>
        p.id === id ? { ...p, status: p.status === 'aktif' ? 'nonaktif' : 'aktif' } : p
      ),
    }));

  const addKategori = (kat: Omit<KategoriItem, 'id'>) =>
    setState((s) => ({
      ...s,
      kategoriList: [...s.kategoriList, { ...kat, id: Math.max(0, ...s.kategoriList.map((k) => k.id)) + 1 }],
    }));

  const toggleKategoriStatus = (id: number) =>
    setState((s) => ({
      ...s,
      kategoriList: s.kategoriList.map((k) =>
        k.id === id ? { ...k, status: k.status === 'aktif' ? 'nonaktif' : 'aktif' } : k
      ),
    }));

  const recordStockOpname = (produkId: number, stokFisik: number, catatan: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((s) => {
      const prod = s.produkList.find((p) => p.id === produkId);
      if (!prod) return s;
      const selisih = stokFisik - prod.stok_tersedia;
      return {
        ...s,
        produkList: s.produkList.map((p) =>
          p.id === produkId ? { ...p, stok_tersedia: stokFisik } : p
        ),
        opnameLogs: [
          {
            id: Math.max(0, ...s.opnameLogs.map((l) => l.id)) + 1,
            produk_id: produkId,
            tanggal: today,
            stok_sistem: prod.stok_tersedia,
            stok_fisik: stokFisik,
            selisih,
            catatan,
          },
          ...s.opnameLogs,
        ],
      };
    });
  };

  const addVendor = (vendor: Omit<VendorItem, 'id'>) =>
    setState((s) => ({
      ...s,
      vendorList: [{ ...vendor, id: Math.max(0, ...s.vendorList.map((v) => v.id)) + 1 }, ...s.vendorList],
    }));

  const toggleVendorStatus = (id: number) =>
    setState((s) => ({
      ...s,
      vendorList: s.vendorList.map((v) =>
        v.id === id ? { ...v, status: v.status === 'aktif' ? 'nonaktif' : 'aktif' } : v
      ),
    }));

  const addLayanan = (layanan: Omit<LayananItem, 'id'>) =>
    setState((s) => ({
      ...s,
      layananList: [{ ...layanan, id: Math.max(0, ...s.layananList.map((l) => l.id)) + 1 }, ...s.layananList],
    }));

  const toggleLayananStatus = (id: number) =>
    setState((s) => ({
      ...s,
      layananList: s.layananList.map((l) =>
        l.id === id ? { ...l, status: l.status === 'aktif' ? 'nonaktif' : 'aktif' } : l
      ),
    }));

  const addDesa = (desa: Omit<DesaItem, 'id'>) =>
    setState((s) => ({
      ...s,
      desaList: [{ ...desa, id: Math.max(0, ...s.desaList.map((d) => d.id)) + 1 }, ...s.desaList],
    }));

  const updateDesa = (id: number, patch: Partial<Omit<DesaItem, 'id'>>) =>
    setState((s) => ({
      ...s,
      desaList: s.desaList.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      ...(patch.domain !== undefined
        ? {
            websiteDesaList: s.websiteDesaList.map((w) =>
              w.desa_id === id ? { ...w, domain: patch.domain! } : w
            ),
          }
        : {}),
    }));

  const updateDesaCoords = (id: number, lat: number, lng: number) =>
    setState((s) => ({
      ...s,
      desaList: s.desaList.map((d) => (d.id === id ? { ...d, latitude: lat, longitude: lng } : d)),
    }));

  const addPeralatan = (item: Omit<PeralatanItem, 'id'>) =>
    setState((s) => ({
      ...s,
      peralatanList: [{ ...item, id: Math.max(0, ...s.peralatanList.map((p) => p.id)) + 1 }, ...s.peralatanList],
    }));

  const updatePeralatan = (id: number, patch: Partial<Omit<PeralatanItem, 'id'>>) =>
    setState((s) => ({
      ...s,
      peralatanList: s.peralatanList.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));

  const addBiaya = (item: Omit<BiayaItem, 'id'>) =>
    setState((s) => ({
      ...s,
      biayaList: [{ ...item, id: Math.max(0, ...s.biayaList.map((b) => b.id)) + 1 }, ...s.biayaList],
    }));

  const toggleBiayaStatus = (id: number) =>
    setState((s) => ({
      ...s,
      biayaList: s.biayaList.map((b) =>
        b.id === id ? { ...b, status: b.status === 'aktif' ? 'nonaktif' : 'aktif' } : b
      ),
    }));

  const addWebsiteDesa = (item: Omit<WebsiteDesaItem, 'id'>) =>
    setState((s) => ({
      ...s,
      websiteDesaList: [
        { ...item, id: Math.max(0, ...s.websiteDesaList.map((w) => w.id)) + 1 },
        ...s.websiteDesaList,
      ],
      ...(item.domain
        ? {
            desaList: s.desaList.map((d) =>
              d.id === item.desa_id ? { ...d, domain: item.domain } : d
            ),
          }
        : {}),
    }));

  const updateWebsiteDesa = (id: number, patch: Partial<Omit<WebsiteDesaItem, 'id'>>) =>
    setState((s) => {
      const targetWeb = s.websiteDesaList.find((w) => w.id === id);
      return {
        ...s,
        websiteDesaList: s.websiteDesaList.map((w) => (w.id === id ? { ...w, ...patch } : w)),
        ...(patch.domain !== undefined && targetWeb
          ? {
              desaList: s.desaList.map((d) =>
                d.id === targetWeb.desa_id ? { ...d, domain: patch.domain! } : d
              ),
            }
          : {}),
      };
    });

  const addMaintenance = (item: Omit<WebsiteMaintenanceItem, 'id' | 'checklist' | 'status'>) =>
    setState((s) => ({
      ...s,
      maintenanceList: [
        {
          ...item,
          id: Math.max(0, ...s.maintenanceList.map((m) => m.id)) + 1,
          status: 'maintenance',
          checklist: {
            install_website: false,
            setup_info_desa: false,
            import_database: false,
            menu_standar: false,
            foto_gambar: false,
            berita_dummy: false,
            no_404_page: false,
            no_505_page: false,
            sinkron_opendata: false,
            domain_resmi_kominfo: false,
          },
        },
        ...s.maintenanceList,
      ],
    }));

  const toggleMaintenanceCheck = (maintenanceId: number, key: keyof MaintenanceChecklist) =>
    setState((s) => ({
      ...s,
      maintenanceList: s.maintenanceList.map((m) => {
        if (m.id !== maintenanceId) return m;
        const nextChecklist = { ...m.checklist, [key]: !m.checklist[key] };
        const values = Object.values(nextChecklist);
        const allDone = values.every(Boolean);
        return {
          ...m,
          checklist: nextChecklist,
          status: allDone ? 'pending_verification' : 'maintenance',
        };
      }),
    }));

  const verifyMaintenance = (maintenanceId: number) =>
    setState((s) => ({
      ...s,
      maintenanceList: s.maintenanceList.map((m) =>
        m.id === maintenanceId ? { ...m, status: 'selesai' } : m
      ),
    }));

  const addJadwal = (item: Omit<JadwalKunjunganItem, 'id'>) =>
    setState((s) => ({
      ...s,
      jadwalList: [{ ...item, id: Math.max(0, ...s.jadwalList.map((j) => j.id)) + 1 }, ...s.jadwalList],
    }));

  const updateJadwalStatus = (id: number, status: JadwalKunjunganItem['status']) =>
    setState((s) => ({
      ...s,
      jadwalList: s.jadwalList.map((j) => (j.id === id ? { ...j, status } : j)),
    }));

  const addPromo = (promo: Omit<PromoBannerItem, 'id'>) =>
    setState((s) => ({
      ...s,
      promoList: [{ ...promo, id: Math.max(0, ...s.promoList.map((p) => p.id)) + 1 }, ...s.promoList],
    }));

  const togglePromoStatus = (id: number) =>
    setState((s) => ({
      ...s,
      promoList: s.promoList.map((p) =>
        p.id === id ? { ...p, status: p.status === 'aktif' ? 'nonaktif' : 'aktif' } : p
      ),
    }));

  const deletePromo = (id: number) =>
    setState((s) => ({
      ...s,
      promoList: s.promoList.filter((p) => p.id !== id),
    }));

  const resetAllData = () => setState(DEFAULT_STATE);
  const restoreSnapshot = (snapshot: SimadState) => setState({ ...DEFAULT_STATE, ...snapshot });

  return (
    <SimadContext.Provider
      value={{
        ...state,
        storageWarning,
        clearStorageWarning,
        setPengaturanPembayaran,
        createSale,
        cancelSale,
        payPiutang,
        submitPiutangPaymentByDesa,
        verifyPiutangPayment,
        createPurchase,
        receivePurchase,
        markPurchasePaid,
        addBank,
        toggleBankStatus,
        addMutasi,
        addProduk,
        updateProdukStok,
        updateProduk,
        toggleProdukStatus,
        addKategori,
        toggleKategoriStatus,
        recordStockOpname,
        addVendor,
        toggleVendorStatus,
        addLayanan,
        toggleLayananStatus,
        addDesa,
        updateDesa,
        updateDesaCoords,
        addPeralatan,
        updatePeralatan,
        addBiaya,
        toggleBiayaStatus,
        addWebsiteDesa,
        updateWebsiteDesa,
        addMaintenance,
        toggleMaintenanceCheck,
        verifyMaintenance,
        addJadwal,
        updateJadwalStatus,
        addPromo,
        togglePromoStatus,
        deletePromo,
        resetAllData,
        restoreSnapshot,
      }}
    >
      {children}
    </SimadContext.Provider>
  );
};

export function useSimad() {
  const ctx = useContext(SimadContext);
  if (!ctx) throw new Error('useSimad must be used inside SimadProvider');
  return ctx;
}

export const formatRupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
