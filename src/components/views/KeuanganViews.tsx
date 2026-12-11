import React, { useState } from 'react';
import { Info, Landmark, Save } from 'lucide-react';
import { formatRupiah, useSimad } from '../../context/SimadContext';
import { resolveRekeningAdminUtama } from '../../utils/pembayaran';
import { calculateSaldoBankSummary } from '../../utils/saldoBank';

interface KeuanganViewsProps {
  mode: 'bank' | 'saldo-bank';
}

export const KeuanganViews: React.FC<KeuanganViewsProps> = ({ mode }) => {
  const { bankList, mutasiList, addBank, toggleBankStatus, addMutasi } = useSimad();

  // Add Bank form
  const [showAddBank, setShowAddBank] = useState(false);
  const [kodeBank, setKodeBank] = useState('');
  const [namaBank, setNamaBank] = useState('');
  const [jenisBank, setJenisBank] = useState<'Operasional' | 'Penampungan' | 'Kas Tunai'>('Operasional');
  const [noRek, setNoRek] = useState('');
  const [atasNama, setAtasNama] = useState('PT Clasnet SIMAD');
  const [saldoAwal, setSaldoAwal] = useState(0);

  const activeBanks = bankList.filter((b) => b.status === 'aktif');

  // Add Mutasi form
  const [showAddMutasi, setShowAddMutasi] = useState(false);
  const [mutasiBankId, setMutasiBankId] = useState<number>(activeBanks[0]?.id ?? bankList[0]?.id ?? 1);
  const [mutasiJenis, setMutasiJenis] = useState<'pemasukan' | 'pengeluaran'>('pemasukan');
  const [mutasiNominal, setMutasiNominal] = useState<number>(0);
  const [mutasiKet, setMutasiKet] = useState('');

  const handleBankSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kodeBank.trim() || !namaBank.trim()) return;
    addBank({
      kode_bank: kodeBank.trim(),
      nama_bank: namaBank.trim(),
      jenis: jenisBank,
      nomor_rekening: noRek.trim() || '-',
      atas_nama: atasNama.trim() || 'PT Clasnet SIMAD',
      saldo_awal: saldoAwal,
      status: 'aktif',
    });
    setKodeBank('');
    setNamaBank('');
    setNoRek('');
    setSaldoAwal(0);
    setShowAddBank(false);
  };

  const handleMutasiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mutasiNominal <= 0 || !mutasiKet.trim()) return;
    const validBankId =
      activeBanks.find((b) => b.id === mutasiBankId)?.id ??
      activeBanks[0]?.id ??
      bankList[0]?.id ??
      mutasiBankId;
    addMutasi({
      bank_id: validBankId,
      tanggal: new Date().toISOString().slice(0, 10),
      jenis: mutasiJenis,
      nominal: mutasiNominal,
      keterangan: mutasiKet.trim(),
      referensi: `KAS-${Date.now().toString().slice(-4)}`,
    });
    setMutasiNominal(0);
    setMutasiKet('');
    setShowAddMutasi(false);
  };

  if (mode === 'bank') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Manajemen Bank</h1>
            <p className="text-sm text-slate-600 mt-1">
              Daftar rekening bank operasional, penampungan pembayaran desa, dan kas tunai
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddBank((v) => !v)}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            {showAddBank ? 'Tutup Form' : '+ Tambah Rekening Bank'}
          </button>
        </div>

        {/* ── Pengaturan Pembayaran Portal (Rekening Admin Utama) ───────────────── */}
        <PengaturanPembayaranPortal />

        {showAddBank && (
          <form onSubmit={handleBankSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Rekening Bank Baru</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Kode Bank</label>
                <input
                  type="text"
                  required
                  value={kodeBank}
                  onChange={(e) => setKodeBank(e.target.value)}
                  placeholder="Contoh: MDR-01"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nama Bank</label>
                <input
                  type="text"
                  required
                  value={namaBank}
                  onChange={(e) => setNamaBank(e.target.value)}
                  placeholder="Contoh: Bank Mandiri"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Jenis</label>
                <select
                  value={jenisBank}
                  onChange={(e) => setJenisBank(e.target.value as typeof jenisBank)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Operasional">Operasional</option>
                  <option value="Penampungan">Penampungan</option>
                  <option value="Kas Tunai">Kas Tunai</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nomor Rekening</label>
                <input
                  type="text"
                  value={noRek}
                  onChange={(e) => setNoRek(e.target.value)}
                  placeholder="000-00-0000"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Atas Nama</label>
                <input
                  type="text"
                  value={atasNama}
                  onChange={(e) => setAtasNama(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Saldo Awal (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={saldoAwal}
                  onChange={(e) => setSaldoAwal(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Simpan Rekening
              </button>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Kode</th>
                  <th className="py-3 px-4 whitespace-nowrap">Nama Bank</th>
                  <th className="py-3 px-4 whitespace-nowrap">Jenis</th>
                  <th className="py-3 px-4 whitespace-nowrap">Rekening</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {bankList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                      Belum ada rekening bank terdaftar.
                    </td>
                  </tr>
                ) : (
                  bankList.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {b.kode_bank}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{b.nama_bank}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{b.jenis}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {b.nomor_rekening} · {b.atas_nama}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span className={b.status === 'aktif' ? 'text-emerald-700' : 'text-slate-400'}>
                          {b.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleBankStatus(b.id)}
                          className="px-3 py-1 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50"
                        >
                          {b.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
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

  // mode === 'saldo-bank'
  const {
    bankBalances,
    totalSaldoAwal,
    totalPemasukan,
    totalPengeluaran,
    totalSaldoBank: totalSaldo,
  } = calculateSaldoBankSummary(bankList, mutasiList);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Saldo Bank &amp; Mutasi Kas</h1>
          <p className="text-sm text-slate-600 mt-1">
            Posisi saldo kas &amp; bank terkini (Saldo Awal + Pemasukan − Pengeluaran) · Saldo Saat Ini:{' '}
            <strong
              className={`font-mono-tabular ${totalSaldo < 0 ? 'text-rose-700' : 'text-slate-900'}`}
            >
              {formatRupiah(totalSaldo)}
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddMutasi((v) => !v)}
          className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          {showAddMutasi ? 'Tutup Form Mutasi' : '+ Tambah Mutasi Kas'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className={`rounded-xl p-4 border ${
            totalSaldo < 0 ? 'bg-rose-50/70 border-rose-200' : 'bg-emerald-50/70 border-emerald-200'
          }`}
        >
          <div className={`text-xs font-semibold ${totalSaldo < 0 ? 'text-rose-800' : 'text-emerald-800'}`}>
            Saldo Saat Ini (Total Bank)
          </div>
          <div
            className={`text-xl font-bold mt-1 font-mono-tabular ${
              totalSaldo < 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {formatRupiah(totalSaldo)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Pemasukan</div>
          <div className="text-xl font-bold text-emerald-700 mt-1 font-mono-tabular">
            +{formatRupiah(totalPemasukan)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Pengeluaran</div>
          <div className="text-xl font-bold text-rose-700 mt-1 font-mono-tabular">
            -{formatRupiah(totalPengeluaran)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Saldo Awal</div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-mono-tabular">
            {formatRupiah(totalSaldoAwal)}
          </div>
        </div>
      </div>

      {showAddMutasi && (
        <form onSubmit={handleMutasiSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Catat Mutasi Kas Masuk / Keluar</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Rekening Bank</label>
              <select
                value={mutasiBankId}
                onChange={(e) => setMutasiBankId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(activeBanks.length > 0 ? activeBanks : bankList).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nama_bank} ({b.jenis}){b.status === 'nonaktif' ? ' — Nonaktif' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Jenis Mutasi</label>
              <select
                value={mutasiJenis}
                onChange={(e) => setMutasiJenis(e.target.value as 'pemasukan' | 'pengeluaran')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="pemasukan">Pemasukan (+)</option>
                <option value="pengeluaran">Pengeluaran (-)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                min={1}
                required
                value={mutasiNominal}
                onChange={(e) => setMutasiNominal(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Keterangan</label>
              <input
                type="text"
                required
                value={mutasiKet}
                onChange={(e) => setMutasiKet(e.target.value)}
                placeholder="Contoh: Biaya transport desa"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Simpan Mutasi
            </button>
          </div>
        </form>
      )}

      {/* Rekap Saldo per Rekening */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Ringkasan Saldo per Bank</h2>
        </div>
        <div className="table-wrap">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Bank</th>
                <th className="py-3 px-4 whitespace-nowrap">Jenis</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Saldo Awal</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Pemasukan</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Pengeluaran</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {bankBalances.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                    Belum ada data rekening bank.
                  </td>
                </tr>
              ) : (
                bankBalances.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{b.nama_bank}</td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{b.jenis}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular whitespace-nowrap">
                      {formatRupiah(b.saldo_awal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-emerald-700 whitespace-nowrap">
                      +{formatRupiah(b.masuk)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-rose-700 whitespace-nowrap">
                      -{formatRupiah(b.keluar)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                      {formatRupiah(b.saldo_akhir)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Riwayat Mutasi Kas */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Riwayat Mutasi Kas</h2>
        </div>
        <div className="table-wrap">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                <th className="py-3 px-4 whitespace-nowrap">Bank</th>
                <th className="py-3 px-4 whitespace-nowrap">Referensi</th>
                <th className="py-3 px-4 whitespace-nowrap">Keterangan</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {mutasiList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-slate-400">
                    Belum ada riwayat mutasi kas.
                  </td>
                </tr>
              ) : (
                mutasiList.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                      {m.tanggal}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {bankList.find((b) => b.id === m.bank_id)?.nama_bank ?? '-'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">{m.referensi}</td>
                    <td className="py-3 px-4 text-slate-900">{m.keterangan}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono-tabular font-semibold whitespace-nowrap ${
                        m.jenis === 'pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {m.jenis === 'pemasukan' ? '+' : '-'}
                      {formatRupiah(m.nominal)}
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
};

/**
 * Pengaturan Rekening Admin Utama untuk pembayaran portal pembeli.
 * Diatur oleh Admin Utama di sini (Keuangan → Bank); perubahan langsung tercermin
 * di panel keranjang & halaman Pesanan Saya pembeli (tanpa hardcode).
 */
const PengaturanPembayaranPortal: React.FC = () => {
  const { bankList, pengaturanPembayaran, setPengaturanPembayaran } = useSimad();
  const [draftRekeningId, setDraftRekeningId] = useState<number | null>(
    pengaturanPembayaran.rekeningUtamaId
  );
  const [dpPersen, setDpPersen] = useState<number>(pengaturanPembayaran.dpPersenDefault);
  const [notice, setNotice] = useState<string | null>(null);

  React.useEffect(() => {
    setDraftRekeningId(pengaturanPembayaran.rekeningUtamaId);
    setDpPersen(pengaturanPembayaran.dpPersenDefault);
  }, [pengaturanPembayaran.rekeningUtamaId, pengaturanPembayaran.dpPersenDefault]);

  const rekeningAktif = bankList.filter((b) => b.status === 'aktif');
  const clampedDp = Math.min(100, Math.max(1, Math.round(dpPersen || 30)));
  const isDirty =
    draftRekeningId !== pengaturanPembayaran.rekeningUtamaId ||
    clampedDp !== pengaturanPembayaran.dpPersenDefault;

  const live = resolveRekeningAdminUtama(bankList, {
    rekeningUtamaId: draftRekeningId,
    dpPersenDefault: clampedDp,
  });

  const simpan = (e: React.FormEvent) => {
    e.preventDefault();
    setPengaturanPembayaran({
      rekeningUtamaId: draftRekeningId,
      dpPersenDefault: clampedDp,
    });
    setNotice('Pengaturan pembayaran portal tersimpan — langsung berlaku di sisi pembeli.');
    window.setTimeout(() => setNotice(null), 4000);
  };

  return (
    <form onSubmit={simpan} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pengaturan Pembayaran Portal — Rekening Admin Utama
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rekening &amp; aturan DP ini otomatis dipakai di Katalog Pembeli (skema DP + Pelunasan / Bayar Penuh via transfer bank).
            </p>
          </div>
        </div>
        {isDirty && (
          <span className="rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
            Perubahan belum disimpan
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Rekening Admin Utama</label>
          <select
            value={draftRekeningId ?? 'auto'}
            onChange={(e) =>
              setDraftRekeningId(e.target.value === 'auto' ? null : Number(e.target.value))
            }
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="auto">Otomatis (rekening Operasional aktif pertama)</option>
            {rekeningAktif.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nama_bank} — {b.nomor_rekening} ({b.jenis})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Persentase DP Default (%) — skema DP + Pelunasan
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={100}
              value={dpPersen}
              onChange={(e) => setDpPersen(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
            />
            {[30, 50].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setDpPersen(p)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  dpPersen === p
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {p}%
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700"
          >
            <Save className="h-4 w-4" />
            Simpan Pengaturan
          </button>
        </div>
      </div>

      {/* Live preview — sama persis dengan yang dilihat pembeli */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wide text-blue-700">
          <span className="flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5" />
            Pratinjau yang dilihat pembeli
          </span>
          <span className="text-[11px] font-medium normal-case text-slate-500">
            Sumber:{' '}
            {live.sumber === 'fallback'
              ? 'Fallback default'
              : live.sumber === 'otomatis'
                ? 'Otomatis'
                : 'Pengaturan admin'}
          </span>
        </div>
        {live.sumber === 'fallback' ? (
          <p className="mt-2 text-xs text-amber-700">
            Belum ada rekening bank aktif di master data — portal memakai rekening fallback yang aman.
            Tambahkan rekening bank di atas agar pembeli transfer ke rekening resmi Anda.
          </p>
        ) : (
          <p className="mt-2 text-xs text-slate-600">
            <strong className="text-slate-900">{live.namaBank}</strong> ·{' '}
            <span className="font-mono text-slate-800">{live.nomorRekening}</span> · a.n. {live.atasNama} · DP
            default <strong className="font-mono-tabular text-blue-700">{live.dpPersen}%</strong>
          </p>
        )}
      </div>

      {notice && (
        <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
          {notice}
        </p>
      )}
    </form>
  );
};
