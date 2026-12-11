import React, { useMemo, useState } from 'react';
import { CheckCircle2, Square, CheckSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSimad } from '../../context/SimadContext';
import { MaintenanceChecklist, WebsiteMaintenanceItem } from '../../types/simad';
import { getOffsetDateIso } from '../../utils/dateHelper';

interface MaintenanceViewsProps {
  mode: 'website-maintenance' | 'jadwal';
}

const CHECKLIST_LABELS: { key: keyof MaintenanceChecklist; label: string }[] = [
  { key: 'install_website', label: 'Install Website SID' },
  { key: 'setup_info_desa', label: 'Setup Profil & Info Desa' },
  { key: 'import_database', label: 'Import Database Kependudukan' },
  { key: 'menu_standar', label: 'Konfigurasi Menu Standar' },
  { key: 'foto_gambar', label: 'Unggah Foto & Galeri Desa' },
  { key: 'berita_dummy', label: 'Bersihkan Berita Dummy' },
  { key: 'no_404_page', label: 'Verifikasi Bebas Error 404' },
  { key: 'no_505_page', label: 'Verifikasi Bebas Error 500/505' },
  { key: 'sinkron_opendata', label: 'Sinkronisasi OpenData Kab.' },
  { key: 'domain_resmi_kominfo', label: 'Verifikasi Domain Resmi .desa.id' },
];

export const MaintenanceViews: React.FC<MaintenanceViewsProps> = ({ mode }) => {
  const {
    desaList,
    maintenanceList,
    jadwalList,
    addMaintenance,
    toggleMaintenanceCheck,
    verifyMaintenance,
    addJadwal,
    updateJadwalStatus,
  } = useSimad();
  const { currentProfile, registeredUsers } = useAuth();

  const internalStaff = useMemo(
    () => registeredUsers.filter((u) => u.status === 'aktif' && u.role !== 'pembeli'),
    [registeredUsers]
  );

  const [selectedMaintId, setSelectedMaintId] = useState<number | null>(maintenanceList[0]?.id ?? null);
  const [maintFilter, setMaintFilter] = useState<'semua' | WebsiteMaintenanceItem['status']>('semua');
  const [onlyMyTasks, setOnlyMyTasks] = useState(false);
  const [showAddMaint, setShowAddMaint] = useState(false);
  const [newMaint, setNewMaint] = useState({
    desa_id: desaList[0]?.id ?? 1,
    website_url: desaList[0]?.domain ? `https://${desaList[0].domain}` : 'https://',
    programmer: internalStaff.find((u) => u.role === 'programmer')?.namaLengkap ?? 'Rama Programmer',
    penanggung_jawab: currentProfile?.namaLengkap ?? 'Administrator Utama',
    assignment_type: 'instalasi_sid' as 'instalasi_sid' | 'maintenance',
    deadline: getOffsetDateIso(14),
    keterangan: '',
  });

  const [showAddJadwal, setShowAddJadwal] = useState(false);
  const [newJadwal, setNewJadwal] = useState({
    desa_id: desaList[0]?.id ?? 1,
    tanggal: getOffsetDateIso(3),
    waktu: '09:00 WIB',
    jenis_keperluan: '',
    penanggung_jawab: internalStaff.find((u) => u.role === 'teknisi')?.namaLengkap ?? 'Tono Teknisi',
    urgency: 'sedang' as 'tinggi' | 'sedang' | 'rendah',
    catatan: '',
  });

  const getDesaName = (id: number) => desaList.find((d) => d.id === id)?.nama_desa ?? '-';
  const matchesCurrentStaff = (assignee: string) => {
    if (!currentProfile) return true;
    const target = assignee.trim().toLowerCase();
    return (
      target === currentProfile.namaLengkap.toLowerCase() ||
      target === currentProfile.username.toLowerCase() ||
      target.includes(currentProfile.namaLengkap.split(' ')[0].toLowerCase())
    );
  };

  if (mode === 'website-maintenance') {
    const filteredMaint = maintenanceList.filter((m) => {
      if (maintFilter !== 'semua' && m.status !== maintFilter) return false;
      if (onlyMyTasks && !matchesCurrentStaff(m.programmer) && !matchesCurrentStaff(m.penanggung_jawab)) {
        return false;
      }
      return true;
    });
    const activeMaint = maintenanceList.find((m) => m.id === selectedMaintId) ?? null;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Website Maintenance</h1>
            <p className="text-sm text-slate-600 mt-1">
              Pemantauan progres instalasi SID &amp; checklist verifikasi 10 tahap sebelum serah terima desa
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddMaint((v) => !v)}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            {showAddMaint ? 'Tutup Form' : '+ Tambah Penugasan'}
          </button>
        </div>

        {showAddMaint && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addMaintenance({
                ...newMaint,
                website_url: newMaint.website_url.trim(),
                programmer: newMaint.programmer.trim(),
                penanggung_jawab: newMaint.penanggung_jawab.trim(),
                keterangan: newMaint.keterangan.trim() || 'Penugasan website SID desa',
              });
              setShowAddMaint(false);
              setNewMaint({
                ...newMaint,
                keterangan: '',
              });
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">Tambah Penugasan Website / Maintenance</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Desa Tujuan</label>
                <select
                  value={newMaint.desa_id}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    const desa = desaList.find((d) => d.id === id);
                    setNewMaint({
                      ...newMaint,
                      desa_id: id,
                      website_url: desa?.domain ? `https://${desa.domain}` : newMaint.website_url,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {desaList.map((d) => (
                    <option key={d.id} value={d.id}>{d.nama_desa}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">URL Website</label>
                <input
                  type="text"
                  required
                  placeholder="https://desa.desa.id"
                  value={newMaint.website_url}
                  onChange={(e) => setNewMaint({ ...newMaint, website_url: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Jenis Penugasan</label>
                <select
                  value={newMaint.assignment_type}
                  onChange={(e) => setNewMaint({ ...newMaint, assignment_type: e.target.value as typeof newMaint.assignment_type })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="instalasi_sid">Instalasi SID Baru</option>
                  <option value="maintenance">Maintenance Rutin</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Programmer</label>
                <input
                  type="text"
                  required
                  list="simad-staff-options"
                  value={newMaint.programmer}
                  onChange={(e) => setNewMaint({ ...newMaint, programmer: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Penanggung Jawab</label>
                <input
                  type="text"
                  required
                  list="simad-staff-options"
                  value={newMaint.penanggung_jawab}
                  onChange={(e) => setNewMaint({ ...newMaint, penanggung_jawab: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <datalist id="simad-staff-options">
                  {internalStaff.map((u) => (
                    <option key={u.uid} value={u.namaLengkap}>
                      {u.role.toUpperCase()} · @{u.username}
                    </option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Target Deadline</label>
                <input
                  type="date"
                  required
                  value={newMaint.deadline}
                  onChange={(e) => setNewMaint({ ...newMaint, deadline: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Keterangan Tugas</label>
                <input
                  type="text"
                  placeholder="Contoh: Setup OpenSID terbaru dan migrasi berita lama"
                  value={newMaint.keterangan}
                  onChange={(e) => setNewMaint({ ...newMaint, keterangan: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700">
                Simpan Penugasan
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'semua', label: 'Semua Status' },
                { id: 'maintenance', label: 'Dalam Proses' },
                { id: 'pending_verification', label: 'Siap Verifikasi' },
                { id: 'selesai', label: 'Terverifikasi' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMaintFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  maintFilter === tab.id
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {currentProfile && (
            <button
              type="button"
              onClick={() => setOnlyMyTasks((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                onlyMyTasks
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {onlyMyTasks ? 'Menampilkan Tugas Saya' : 'Filter Tugas Saya'}
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="table-wrap">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Nama Desa</th>
                  <th className="py-3 px-4 whitespace-nowrap">Website</th>
                  <th className="py-3 px-4 whitespace-nowrap">Programmer</th>
                  <th className="py-3 px-4 whitespace-nowrap">Jenis Penugasan</th>
                  <th className="py-3 px-4 whitespace-nowrap">Deadline</th>
                  <th className="py-3 px-4 whitespace-nowrap">Progress</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMaint.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center text-sm text-slate-500">
                      Tidak ada penugasan maintenance pada status ini.
                    </td>
                  </tr>
                ) : (
                  filteredMaint.map((m) => {
                    const vals = Object.values(m.checklist);
                    const done = vals.filter(Boolean).length;
                    const pct = Math.round((done / vals.length) * 100);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{getDesaName(m.desa_id)}</td>
                        <td className="py-3 px-4 font-mono text-xs text-blue-700 whitespace-nowrap">{m.website_url}</td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{m.programmer}</td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {m.assignment_type === 'instalasi_sid' ? 'Instalasi SID' : 'Maintenance Rutin'}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">{m.deadline}</td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs font-mono-tabular text-slate-700">{pct}%</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                          <span
                            className={
                              m.status === 'selesai'
                                ? 'text-emerald-700'
                                : m.status === 'pending_verification'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                            }
                          >
                            {m.status === 'selesai'
                              ? 'Terverifikasi'
                              : m.status === 'pending_verification'
                                ? 'Siap Verifikasi'
                                : 'Dalam Proses'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedMaintId(m.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                              selectedMaintId === m.id
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-900 text-white hover:bg-slate-800'
                            }`}
                          >
                            Buka Checklist
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {activeMaint && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Checklist Website · {getDesaName(activeMaint.desa_id)}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{activeMaint.keterangan}</p>
              </div>
              {activeMaint.status !== 'selesai' && (() => {
                const canRoleVerify =
                  currentProfile?.role === 'admin' || currentProfile?.role === 'supervisor';
                const checklistDone = activeMaint.status === 'pending_verification';
                const canVerify = checklistDone && canRoleVerify;
                const doneCount = Object.values(activeMaint.checklist).filter(Boolean).length;

                return (
                  <div className="flex flex-wrap items-center gap-2">
                    {!checklistDone && (
                      <span className="text-xs text-slate-500">
                        Lengkapi {doneCount}/10 tahap checklist untuk verifikasi
                      </span>
                    )}
                    {checklistDone && !canRoleVerify && (
                      <span className="text-xs font-medium text-amber-700">
                        Menunggu verifikasi Admin / Supervisor
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={!canVerify}
                      onClick={() => verifyMaintenance(activeMaint.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Verifikasi Selesai
                    </button>
                  </div>
                );
              })()}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {CHECKLIST_LABELS.map((item) => {
                const checked = activeMaint.checklist[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleMaintenanceCheck(activeMaint.id, item.key)}
                    className={`p-3 rounded-lg border text-left flex items-start gap-2.5 transition-colors ${
                      checked
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <span className="text-xs font-medium leading-snug">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // mode === 'jadwal'
  const displayedJadwal = onlyMyTasks
    ? jadwalList.filter((j) => matchesCurrentStaff(j.penanggung_jawab))
    : jadwalList;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Jadwal Kunjungan Teknisi</h1>
          <p className="text-sm text-slate-600 mt-1">Penjadwalan kunjungan lapangan, instalasi jaringan, dan pelatihan operator desa</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {currentProfile && (
            <button
              type="button"
              onClick={() => setOnlyMyTasks((v) => !v)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                onlyMyTasks
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {onlyMyTasks ? 'Menampilkan Tugas Saya' : 'Filter Tugas Saya'}
            </button>
          )}
          <button type="button" onClick={() => setShowAddJadwal((v) => !v)} className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0">
            {showAddJadwal ? 'Tutup Form' : '+ Tambah Jadwal'}
          </button>
        </div>
      </div>

      {showAddJadwal && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addJadwal({ ...newJadwal, status: 'terjadwal' });
            setShowAddJadwal(false);
            setNewJadwal({ ...newJadwal, jenis_keperluan: '', catatan: '' });
          }}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">Tambah Jadwal Kunjungan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Desa Tujuan</label>
              <select value={newJadwal.desa_id} onChange={(e) => setNewJadwal({ ...newJadwal, desa_id: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {desaList.map((d) => (
                  <option key={d.id} value={d.id}>{d.nama_desa}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal Kunjungan</label>
              <input type="date" required value={newJadwal.tanggal} onChange={(e) => setNewJadwal({ ...newJadwal, tanggal: e.target.value })} className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Waktu</label>
              <input type="text" required placeholder="09:00 WIB" value={newJadwal.waktu} onChange={(e) => setNewJadwal({ ...newJadwal, waktu: e.target.value })} className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Keperluan Kunjungan</label>
              <input type="text" required placeholder="Instalasi / Pelatihan / Servis" value={newJadwal.jenis_keperluan} onChange={(e) => setNewJadwal({ ...newJadwal, jenis_keperluan: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Penanggung Jawab</label>
              <input type="text" required list="simad-jadwal-staff-options" placeholder="Nama teknisi / PIC" value={newJadwal.penanggung_jawab} onChange={(e) => setNewJadwal({ ...newJadwal, penanggung_jawab: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <datalist id="simad-jadwal-staff-options">
                {internalStaff.map((u) => (
                  <option key={u.uid} value={u.namaLengkap}>
                    {u.role.toUpperCase()} · @{u.username}
                  </option>
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Prioritas / Urgency</label>
              <select value={newJadwal.urgency} onChange={(e) => setNewJadwal({ ...newJadwal, urgency: e.target.value as 'tinggi' | 'sedang' | 'rendah' })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="tinggi">Tinggi</option>
                <option value="sedang">Sedang</option>
                <option value="rendah">Rendah</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">Catatan Lapangan (Opsional)</label>
              <input type="text" placeholder="Perlengkapan yang harus dibawa atau info kontak di desa" value={newJadwal.catatan} onChange={(e) => setNewJadwal({ ...newJadwal, catatan: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700">Simpan Jadwal</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="table-wrap">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Tanggal Kunjungan</th>
                <th className="py-3 px-4 whitespace-nowrap">Desa</th>
                <th className="py-3 px-4 whitespace-nowrap">Jenis &amp; Keperluan</th>
                <th className="py-3 px-4 whitespace-nowrap">Penanggung Jawab</th>
                <th className="py-3 px-4 whitespace-nowrap">Urgency</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {displayedJadwal.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    Tidak ada jadwal kunjungan yang cocok dengan filter ini.
                  </td>
                </tr>
              ) : (
                displayedJadwal.map((j) => (
                <tr key={j.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                    {j.tanggal} · {j.waktu}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{getDesaName(j.desa_id)}</td>
                  <td className="py-3 px-4 text-slate-700">
                    <div>{j.jenis_keperluan}</div>
                    {j.catatan && <div className="text-xs text-slate-500 mt-0.5">{j.catatan}</div>}
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{j.penanggung_jawab}</td>
                  <td className="py-3 px-4 text-xs font-medium capitalize whitespace-nowrap">
                    <span className={j.urgency === 'tinggi' ? 'text-rose-700' : j.urgency === 'sedang' ? 'text-amber-700' : 'text-slate-600'}>
                      {j.urgency}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium capitalize whitespace-nowrap">
                    <span className={j.status === 'selesai' ? 'text-emerald-700' : j.status === 'berlangsung' ? 'text-amber-700' : 'text-blue-700'}>
                      {j.status === 'berlangsung' ? 'Berlangsung' : j.status === 'selesai' ? 'Selesai' : 'Terjadwal'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                    {j.status === 'terjadwal' && (
                      <button
                        type="button"
                        onClick={() => updateJadwalStatus(j.id, 'berlangsung')}
                        className="px-2.5 py-1 text-xs font-medium bg-blue-50 text-blue-700 rounded-md hover:bg-blue-100"
                      >
                        Mulai
                      </button>
                    )}
                    {j.status !== 'selesai' ? (
                      <button
                        type="button"
                        onClick={() => updateJadwalStatus(j.id, 'selesai')}
                        className="px-3 py-1 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700"
                      >
                        Tandai Selesai
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Berita Acara Selesai</span>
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
};
