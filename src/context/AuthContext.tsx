import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ModuleGroupKey, NavRoute, SecurityLogEntry, SimadCloudUser, UserAccessStatus, UserRole } from '../types/simad';
import { DEMO_AUTH_STORAGE_KEY } from '../utils/cacheManager';

export const MODULE_DEFINITIONS: { key: ModuleGroupKey; label: string; description: string }[] = [
  { key: 'dashboard', label: 'Dashboard & Statistik', description: 'Ringkasan admin, statistik pembelian & penjualan' },
  { key: 'transaksi', label: 'Transaksi & Pesanan', description: 'Pesanan online desa, penjualan, pembelian, piutang & penerimaan' },
  { key: 'keuangan', label: 'Keuangan & Bank', description: 'Manajemen rekening bank, saldo kas & mutasi' },
  { key: 'master_data', label: 'Master Data & Peta', description: 'Produk, vendor, layanan, data desa, peta & tracking' },
  { key: 'maintenance', label: 'Maintenance & Jadwal', description: 'Checklist maintenance website desa & jadwal kunjungan' },
  { key: 'manajemen', label: 'Manajemen & Laporan', description: 'Promo banner, laporan terpadu, backup/restore & user' },
  { key: 'portal_pembeli', label: 'Portal Pembeli', description: 'Katalog, keranjang & pemesanan barang/layanan untuk akun desa' },
];

export const ALL_MODULE_KEYS: ModuleGroupKey[] = MODULE_DEFINITIONS.map((m) => m.key);
export const STAFF_MODULE_KEYS: ModuleGroupKey[] = MODULE_DEFINITIONS.filter(
  (m) => m.key !== 'portal_pembeli'
).map((m) => m.key);

export const ROLE_DEFAULT_MODULES: Record<UserRole, ModuleGroupKey[]> = {
  admin: STAFF_MODULE_KEYS,
  supervisor: ['dashboard', 'transaksi', 'keuangan', 'master_data', 'maintenance', 'manajemen'],
  teknisi: ['dashboard', 'master_data', 'maintenance'],
  akunting: ['dashboard', 'transaksi', 'keuangan', 'manajemen'],
  programmer: ['dashboard', 'master_data', 'maintenance'],
  pembeli: ['portal_pembeli'],
};

export function getRouteModuleKey(route: NavRoute): ModuleGroupKey {
  if (route === 'dashboard' || route === 'pembelian-statistik' || route === 'transaksi-dashboard') {
    return 'dashboard';
  }
  if (
    route === 'katalog-pembeli' ||
    route === 'keranjang-pembeli' ||
    route === 'transfer-pembayaran' ||
    route === 'pesanan-saya' ||
    route === 'lacak-pengiriman'
  ) {
    return 'portal_pembeli';
  }
  if (
    route === 'pesanan-online' ||
    route === 'transaksi' ||
    route === 'pembelian' ||
    route === 'piutang' ||
    route === 'penerimaan'
  ) {
    return 'transaksi';
  }
  if (route === 'bank' || route === 'saldo-bank') {
    return 'keuangan';
  }
  if (route === 'website-maintenance' || route === 'jadwal') {
    return 'maintenance';
  }
  if (
    route === 'user' ||
    route === 'promo-banner' ||
    route === 'laporan' ||
    route === 'backup' ||
    route === 'restore' ||
    route === 'profile'
  ) {
    return 'manajemen';
  }
  return 'master_data';
}

// Deterministic synchronous hash for local demo credentials & PIN verification
function hashDemoSecret(scope: string, secret: string): string {
  const input = `simad_demo_v1:${scope}:${secret}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

const nowMs = Date.now();

const INITIAL_DEMO_USERS: SimadCloudUser[] = [
  {
    uid: 'usr_admin_utama',
    namaLengkap: 'Administrator Utama',
    username: 'admin',
    email: 'admin@clasnet.id',
    noHp: '081123456780',
    role: 'admin',
    status: 'aktif',
    allowedModules: STAFF_MODULE_KEYS,
    isMainAdmin: true,
    passwordHash: hashDemoSecret('pw:usr_admin_utama', 'admin123'),
    demoPasswordHint: 'admin123',
    pinEnabled: false,
    pinHash: '',
    lastLoginAtMs: nowMs - 3600 * 1000,
    createdAtMs: nowMs - 30 * 86400 * 1000,
  },
  {
    uid: 'usr_supervisor',
    namaLengkap: 'Budi Santoso',
    username: 'supervisor',
    email: 'supervisor@clasnet.id',
    noHp: '081234567801',
    role: 'supervisor',
    status: 'aktif',
    allowedModules: ROLE_DEFAULT_MODULES.supervisor,
    isMainAdmin: false,
    passwordHash: hashDemoSecret('pw:usr_supervisor', 'super123'),
    demoPasswordHint: 'super123',
    pinEnabled: false,
    pinHash: '',
    lastLoginAtMs: nowMs - 7200 * 1000,
    createdAtMs: nowMs - 25 * 86400 * 1000,
  },
  {
    uid: 'usr_teknisi1',
    namaLengkap: 'Andi Wijaya',
    username: 'teknisi1',
    email: 'andi.teknisi@clasnet.id',
    noHp: '081234567802',
    role: 'teknisi',
    status: 'aktif',
    allowedModules: ROLE_DEFAULT_MODULES.teknisi,
    isMainAdmin: false,
    passwordHash: hashDemoSecret('pw:usr_teknisi1', 'teknisi123'),
    demoPasswordHint: 'teknisi123',
    pinEnabled: true,
    pinHash: hashDemoSecret('pin:usr_teknisi1', '1234'),
    lastLoginAtMs: nowMs - 14400 * 1000,
    createdAtMs: nowMs - 20 * 86400 * 1000,
  },
  {
    uid: 'usr_akunting',
    namaLengkap: 'Siti Aminah',
    username: 'akunting',
    email: 'siti.akunting@clasnet.id',
    noHp: '081234567803',
    role: 'akunting',
    status: 'aktif',
    allowedModules: ROLE_DEFAULT_MODULES.akunting,
    isMainAdmin: false,
    passwordHash: hashDemoSecret('pw:usr_akunting', 'akunting123'),
    demoPasswordHint: 'akunting123',
    pinEnabled: false,
    pinHash: '',
    lastLoginAtMs: nowMs - 28800 * 1000,
    createdAtMs: nowMs - 18 * 86400 * 1000,
  },
  {
    uid: 'usr_programmer1',
    namaLengkap: 'Rizky Pratama',
    username: 'programmer1',
    email: 'rizky.dev@clasnet.id',
    noHp: '081234567804',
    role: 'programmer',
    status: 'aktif',
    allowedModules: ROLE_DEFAULT_MODULES.programmer,
    isMainAdmin: false,
    passwordHash: hashDemoSecret('pw:usr_programmer1', 'prog123'),
    demoPasswordHint: 'prog123',
    pinEnabled: false,
    pinHash: '',
    lastLoginAtMs: nowMs - 86400 * 1000,
    createdAtMs: nowMs - 15 * 86400 * 1000,
  },
  {
    uid: 'usr_pembeli1',
    namaLengkap: 'Dewi Lestari (Desa Susukan)',
    username: 'pembeli1',
    email: 'dewi.lestari@susukan.desa.id',
    noHp: '081234567805',
    role: 'pembeli',
    status: 'aktif',
    allowedModules: ROLE_DEFAULT_MODULES.pembeli,
    isMainAdmin: false,
    passwordHash: hashDemoSecret('pw:usr_pembeli1', 'pembeli123'),
    demoPasswordHint: 'pembeli123',
    pinEnabled: false,
    pinHash: '',
    lastLoginAtMs: nowMs - 43200 * 1000,
    createdAtMs: nowMs - 10 * 86400 * 1000,
    desaId: 1,
    desaName: 'Desa Susukan',
  },
  {
    uid: 'usr_pembeli2',
    namaLengkap: 'Hendra Kusuma (Desa Klampok)',
    username: 'klampok',
    email: 'hendra@klampok.desa.id',
    noHp: '081328445511',
    role: 'pembeli',
    status: 'aktif',
    allowedModules: ROLE_DEFAULT_MODULES.pembeli,
    isMainAdmin: false,
    passwordHash: hashDemoSecret('pw:usr_pembeli2', 'pembeli123'),
    demoPasswordHint: 'pembeli123',
    pinEnabled: false,
    pinHash: '',
    lastLoginAtMs: nowMs - 21600 * 1000,
    createdAtMs: nowMs - 9 * 86400 * 1000,
    desaId: 3,
    desaName: 'Desa Klampok',
  },
];

const INITIAL_SECURITY_LOGS: SecurityLogEntry[] = [];

interface DemoAuthPersistedState {
  registeredUsers: SimadCloudUser[];
  securityLogs: SecurityLogEntry[];
  activeUid: string | null;
}

interface AuthContextValue {
  currentProfile: SimadCloudUser | null;
  authError: string | null;
  isMainAdmin: boolean;
  isAdmin: boolean;
  isPinUnlocked: boolean;
  registeredUsers: SimadCloudUser[];
  securityLogs: SecurityLogEntry[];
  loginWithCredentials: (username: string, password: string) => { ok: boolean; error?: string };
  registerDemoAccount: (payload: {
    namaLengkap: string;
    username: string;
    email: string;
    noHp: string;
    password: string;
    /** Role akun baru; default "pembeli" untuk pendaftaran mandiri */
    role?: UserRole;
    desaId?: number;
    desaName?: string;
  }) => { ok: boolean; error?: string };
  logoutToLogin: () => void;
  unlockWithPin: (pin: string) => boolean;
  lockSession: () => void;
  setPersonalPin: (pin: string) => void;
  disablePersonalPin: () => void;
  changeOwnPassword: (oldPassword: string, newPassword: string) => { ok: boolean; error?: string };
  updateOwnProfile: (namaLengkap: string, username: string, email: string, noHp: string) => { ok: boolean; error?: string };
  adminCreateUser: (payload: {
    namaLengkap: string;
    username: string;
    email: string;
    noHp: string;
    password: string;
    role: UserRole;
    status: UserAccessStatus;
    allowedModules: ModuleGroupKey[];
    desaId?: number;
    desaName?: string;
  }) => { ok: boolean; error?: string };
  adminUpdateUserAccess: (
    targetUid: string,
    payload: {
      role: UserRole;
      status: UserAccessStatus;
      allowedModules: ModuleGroupKey[];
      noHp?: string;
      desaId?: number | null;
      desaName?: string;
    }
  ) => void;
  adminResetUserPassword: (targetUid: string, newPassword: string) => void;
  adminResetUserPin: (targetUid: string) => void;
  adminDeleteUser: (targetUid: string) => void;
  exportAuthSnapshot: () => { registeredUsers: SimadCloudUser[]; securityLogs: SecurityLogEntry[] };
  restoreAuthSnapshot: (snapshot: { registeredUsers?: SimadCloudUser[]; securityLogs?: SecurityLogEntry[] }) => void;
  resetAuthAccounts: (logoutAfterReset?: boolean) => void;
  canAccessRoute: (route: NavRoute) => boolean;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [persisted, setPersisted] = useState<DemoAuthPersistedState>(() => {
    try {
      const raw = localStorage.getItem(DEMO_AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DemoAuthPersistedState>;
        if (Array.isArray(parsed.registeredUsers) && parsed.registeredUsers.length > 0) {
          const migratedUsers = parsed.registeredUsers.map((u) => {
            const base =
              u.uid === 'usr_pembeli1' && u.desaId === undefined
                ? { ...u, desaId: 1, desaName: 'Desa Susukan' }
                : u;
            const sanitizedModules: ModuleGroupKey[] =
              base.role === 'pembeli'
                ? ['portal_pembeli']
                : base.isMainAdmin
                  ? STAFF_MODULE_KEYS
                  : base.allowedModules.filter((m) => m !== 'portal_pembeli');
            return { ...base, allowedModules: sanitizedModules };
          });
          return {
            registeredUsers: migratedUsers,
            securityLogs: Array.isArray(parsed.securityLogs) ? parsed.securityLogs : INITIAL_SECURITY_LOGS,
            activeUid: parsed.activeUid ?? null,
          };
        }
      }
    } catch {
      // fallback to initial seed
    }
    return {
      registeredUsers: INITIAL_DEMO_USERS,
      securityLogs: INITIAL_SECURITY_LOGS,
      activeUid: null,
    };
  });

  const [authError, setAuthError] = useState<string | null>(null);
  const [isPinUnlocked, setIsPinUnlocked] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_AUTH_STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // ignore storage errors
    }
  }, [persisted]);

  const currentProfile = useMemo(
    () => persisted.registeredUsers.find((u) => u.uid === persisted.activeUid) ?? null,
    [persisted.registeredUsers, persisted.activeUid]
  );

  useEffect(() => {
    if (!currentProfile) {
      setIsPinUnlocked(false);
      return;
    }
    if (!currentProfile.pinEnabled) {
      setIsPinUnlocked(true);
    } else {
      const ok = sessionStorage.getItem(`simad_demo_pin_ok_${currentProfile.uid}`) === '1';
      setIsPinUnlocked(ok);
    }
  }, [currentProfile]);

  const isMainAdmin = Boolean(currentProfile?.isMainAdmin);
  const isAdmin = Boolean(
    currentProfile &&
      currentProfile.status === 'aktif' &&
      (currentProfile.isMainAdmin || currentProfile.role === 'admin')
  );

  const makeLog = (
    uid: string,
    actorName: string,
    action: SecurityLogEntry['action'],
    targetUid: string,
    summary: string
  ): SecurityLogEntry => ({
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    uid,
    actorName,
    action,
    targetUid,
    summary,
    createdAtMs: Date.now(),
  });

  const clearAuthError = () => setAuthError(null);

  const loginWithCredentials: AuthContextValue['loginWithCredentials'] = (username, password) => {
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password;
    if (!cleanUser || !cleanPass) {
      const err = 'Username dan password wajib diisi.';
      setAuthError(err);
      return { ok: false, error: err };
    }

    const found = persisted.registeredUsers.find(
      (u) => u.username.toLowerCase() === cleanUser || u.email.toLowerCase() === cleanUser
    );
    if (!found) {
      const err = 'Username tidak ditemukan dalam daftar pengguna terdaftar.';
      setAuthError(err);
      return { ok: false, error: err };
    }

    const expectedHash = hashDemoSecret(`pw:${found.uid}`, cleanPass);
    if (expectedHash !== found.passwordHash) {
      const err = 'Password salah untuk profil pengguna ini.';
      setAuthError(err);
      return { ok: false, error: err };
    }

    setAuthError(null);
    const loginTs = Date.now();
    if (!found.pinEnabled) {
      setIsPinUnlocked(true);
    } else {
      sessionStorage.removeItem(`simad_demo_pin_ok_${found.uid}`);
      setIsPinUnlocked(false);
    }

    setPersisted((prev) => ({
      ...prev,
      activeUid: found.uid,
      registeredUsers: prev.registeredUsers.map((u) =>
        u.uid === found.uid ? { ...u, lastLoginAtMs: loginTs } : u
      ),
      securityLogs: [
        makeLog(found.uid, found.namaLengkap, 'login', found.uid, `Masuk ke profil @${found.username} (${found.role})`),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));

    return { ok: true };
  };

  const registerDemoAccount: AuthContextValue['registerDemoAccount'] = (payload) => {
    const cleanUsername = payload.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const cleanName = payload.namaLengkap.trim();
    const cleanEmail = payload.email.trim();
    if (cleanUsername.length < 3) {
      return { ok: false, error: 'Username minimal 3 karakter (huruf/angka/titik/garis bawah).' };
    }
    if (payload.password.length < 4) {
      return { ok: false, error: 'Password minimal 4 karakter.' };
    }
    if (persisted.registeredUsers.some((u) => u.username.toLowerCase() === cleanUsername)) {
      return { ok: false, error: `Username "@${cleanUsername}" sudah terdaftar.` };
    }

    const uid = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();
    const targetRole: UserRole = payload.role ?? 'pembeli';
    const isBuyerRegistration = targetRole === 'pembeli';
    const newUser: SimadCloudUser = {
      uid,
      namaLengkap: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      noHp: payload.noHp.trim(),
      role: targetRole,
      status: isBuyerRegistration ? 'aktif' : 'pending',
      allowedModules: isBuyerRegistration ? ROLE_DEFAULT_MODULES.pembeli : [],
      isMainAdmin: false,
      passwordHash: hashDemoSecret(`pw:${uid}`, payload.password),
      demoPasswordHint: isBuyerRegistration ? payload.password : undefined,
      pinEnabled: false,
      pinHash: '',
      lastLoginAtMs: now,
      createdAtMs: now,
      ...(isBuyerRegistration && payload.desaId != null
        ? { desaId: payload.desaId, desaName: payload.desaName }
        : {}),
    };

    setPersisted((prev) => ({
      ...prev,
      activeUid: uid,
      registeredUsers: [...prev.registeredUsers, newUser],
      securityLogs: [
        makeLog(
          uid,
          cleanName,
          'register',
          uid,
          isBuyerRegistration
            ? `Registrasi akun pembeli @${cleanUsername} (akses Katalog, Keranjang & Pesanan Saya)`
            : `Registrasi akun baru @${cleanUsername} (menunggu persetujuan Admin Utama)`
        ),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));

    return { ok: true };
  };

  const logoutToLogin = () => {
    if (currentProfile) {
      sessionStorage.removeItem(`simad_demo_pin_ok_${currentProfile.uid}`);
    }
    setAuthError(null);
    setIsPinUnlocked(false);
    setPersisted((prev) => ({ ...prev, activeUid: null }));
  };

  const unlockWithPin = (pin: string): boolean => {
    if (!currentProfile) return false;
    const hashed = hashDemoSecret(`pin:${currentProfile.uid}`, pin);
    if (hashed === currentProfile.pinHash) {
      sessionStorage.setItem(`simad_demo_pin_ok_${currentProfile.uid}`, '1');
      setIsPinUnlocked(true);
      return true;
    }
    return false;
  };

  const lockSession = () => {
    if (!currentProfile?.pinEnabled) return;
    sessionStorage.removeItem(`simad_demo_pin_ok_${currentProfile.uid}`);
    setIsPinUnlocked(false);
  };

  const setPersonalPin = (pin: string) => {
    if (!currentProfile) return;
    const uid = currentProfile.uid;
    const pinHash = hashDemoSecret(`pin:${uid}`, pin);
    sessionStorage.setItem(`simad_demo_pin_ok_${uid}`, '1');
    setIsPinUnlocked(true);
    setPersisted((prev) => ({
      ...prev,
      registeredUsers: prev.registeredUsers.map((u) =>
        u.uid === uid ? { ...u, pinEnabled: true, pinHash } : u
      ),
      securityLogs: [
        makeLog(uid, currentProfile.namaLengkap, 'pin_update', uid, 'PIN keamanan profil diaktifkan/diperbarui'),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));
  };

  const disablePersonalPin = () => {
    if (!currentProfile) return;
    const uid = currentProfile.uid;
    sessionStorage.setItem(`simad_demo_pin_ok_${uid}`, '1');
    setIsPinUnlocked(true);
    setPersisted((prev) => ({
      ...prev,
      registeredUsers: prev.registeredUsers.map((u) =>
        u.uid === uid ? { ...u, pinEnabled: false, pinHash: '' } : u
      ),
      securityLogs: [
        makeLog(uid, currentProfile.namaLengkap, 'pin_update', uid, 'PIN keamanan profil dinonaktifkan'),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));
  };

  const changeOwnPassword: AuthContextValue['changeOwnPassword'] = (oldPassword, newPassword) => {
    if (!currentProfile) return { ok: false, error: 'Tidak ada sesi aktif.' };
    if (hashDemoSecret(`pw:${currentProfile.uid}`, oldPassword) !== currentProfile.passwordHash) {
      return { ok: false, error: 'Password lama tidak sesuai.' };
    }
    if (newPassword.length < 4) {
      return { ok: false, error: 'Password baru minimal 4 karakter.' };
    }
    const uid = currentProfile.uid;
    const nextHash = hashDemoSecret(`pw:${uid}`, newPassword);
    setPersisted((prev) => ({
      ...prev,
      registeredUsers: prev.registeredUsers.map((u) =>
        u.uid === uid ? { ...u, passwordHash: nextHash, demoPasswordHint: undefined } : u
      ),
      securityLogs: [
        makeLog(uid, currentProfile.namaLengkap, 'password_update', uid, `Mengubah password profil @${currentProfile.username}`),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));
    return { ok: true };
  };

  const updateOwnProfile: AuthContextValue['updateOwnProfile'] = (namaLengkap, username, email, noHp) => {
    if (!currentProfile) return { ok: false, error: 'Tidak ada sesi aktif.' };
    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (cleanUsername.length < 2) {
      return { ok: false, error: 'Username minimal 2 karakter.' };
    }
    if (
      persisted.registeredUsers.some(
        (u) => u.uid !== currentProfile.uid && u.username.toLowerCase() === cleanUsername
      )
    ) {
      return { ok: false, error: `Username "@${cleanUsername}" sudah digunakan pengguna lain.` };
    }

    setPersisted((prev) => ({
      ...prev,
      registeredUsers: prev.registeredUsers.map((u) =>
        u.uid === currentProfile.uid
          ? {
              ...u,
              namaLengkap: namaLengkap.trim() || u.namaLengkap,
              username: cleanUsername,
              email: email.trim() || u.email,
              noHp: noHp.trim(),
            }
          : u
      ),
    }));
    return { ok: true };
  };

  const adminCreateUser: AuthContextValue['adminCreateUser'] = (payload) => {
    if (!currentProfile || !isAdmin) return { ok: false, error: 'Hanya Admin yang dapat menambah akun.' };
    const cleanUsername = payload.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (cleanUsername.length < 3) {
      return { ok: false, error: 'Username minimal 3 karakter.' };
    }
    if (payload.password.length < 4) {
      return { ok: false, error: 'Password awal minimal 4 karakter.' };
    }
    if (persisted.registeredUsers.some((u) => u.username.toLowerCase() === cleanUsername)) {
      return { ok: false, error: `Username "@${cleanUsername}" sudah terdaftar.` };
    }

    const uid = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();
    const created: SimadCloudUser = {
      uid,
      namaLengkap: payload.namaLengkap.trim(),
      username: cleanUsername,
      email: payload.email.trim() || `${cleanUsername}@clasnet.id`,
      noHp: payload.noHp.trim(),
      role: payload.role,
      status: payload.status,
      allowedModules:
        payload.role === 'pembeli'
          ? ['portal_pembeli']
          : payload.allowedModules.filter((m) => m !== 'portal_pembeli'),
      isMainAdmin: false,
      passwordHash: hashDemoSecret(`pw:${uid}`, payload.password),
      demoPasswordHint: payload.password,
      pinEnabled: false,
      pinHash: '',
      lastLoginAtMs: now,
      createdAtMs: now,
      ...(payload.role === 'pembeli' && payload.desaId != null
        ? { desaId: payload.desaId, desaName: payload.desaName }
        : {}),
    };

    setPersisted((prev) => ({
      ...prev,
      registeredUsers: [...prev.registeredUsers, created],
      securityLogs: [
        makeLog(
          currentProfile.uid,
          currentProfile.namaLengkap,
          'access_update',
          uid,
          `Menambahkan pengguna @${cleanUsername} (role ${payload.role}, status ${payload.status})`
        ),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));

    return { ok: true };
  };

  const adminUpdateUserAccess: AuthContextValue['adminUpdateUserAccess'] = (targetUid, payload) => {
    if (!currentProfile || !isAdmin) return;
    const target = persisted.registeredUsers.find((u) => u.uid === targetUid);
    if (!target) return;

    const enforcedStatus: UserAccessStatus = target.isMainAdmin ? 'aktif' : payload.status;
    const enforcedRole: UserRole = target.isMainAdmin ? 'admin' : payload.role;
    const enforcedModules: ModuleGroupKey[] = target.isMainAdmin
      ? STAFF_MODULE_KEYS
      : enforcedRole === 'pembeli'
        ? ['portal_pembeli']
        : payload.allowedModules.filter((m) => m !== 'portal_pembeli');

    setPersisted((prev) => ({
      ...prev,
      registeredUsers: prev.registeredUsers.map((u) =>
        u.uid === targetUid
          ? {
              ...u,
              role: enforcedRole,
              status: enforcedStatus,
              allowedModules: enforcedModules,
              noHp: payload.noHp !== undefined ? payload.noHp : u.noHp,
              ...(payload.desaId === null
                ? { desaId: undefined, desaName: undefined }
                : payload.desaId !== undefined
                  ? { desaId: payload.desaId, desaName: payload.desaName }
                  : {}),
            }
          : u
      ),
      securityLogs: [
        makeLog(
          currentProfile.uid,
          currentProfile.namaLengkap,
          'access_update',
          targetUid,
          `Update akses ${target.namaLengkap} (@${target.username}): role ${enforcedRole}, status ${enforcedStatus}, ${enforcedModules.length} modul`
        ),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));
  };

  const adminResetUserPassword: AuthContextValue['adminResetUserPassword'] = (targetUid, newPassword) => {
    if (!currentProfile || !isAdmin || newPassword.length < 4) return;
    const target = persisted.registeredUsers.find((u) => u.uid === targetUid);
    if (!target) return;

    const nextHash = hashDemoSecret(`pw:${targetUid}`, newPassword);
    setPersisted((prev) => ({
      ...prev,
      registeredUsers: prev.registeredUsers.map((u) =>
        u.uid === targetUid ? { ...u, passwordHash: nextHash, demoPasswordHint: newPassword } : u
      ),
      securityLogs: [
        makeLog(
          currentProfile.uid,
          currentProfile.namaLengkap,
          'password_update',
          targetUid,
          `Admin mereset password akun @${target.username}`
        ),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));
  };

  const adminResetUserPin: AuthContextValue['adminResetUserPin'] = (targetUid) => {
    if (!currentProfile || !isAdmin) return;
    const target = persisted.registeredUsers.find((u) => u.uid === targetUid);
    if (!target) return;

    setPersisted((prev) => ({
      ...prev,
      registeredUsers: prev.registeredUsers.map((u) =>
        u.uid === targetUid ? { ...u, pinEnabled: false, pinHash: '' } : u
      ),
      securityLogs: [
        makeLog(
          currentProfile.uid,
          currentProfile.namaLengkap,
          'pin_update',
          targetUid,
          `Admin menonaktifkan/reset PIN keamanan @${target.username}`
        ),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));
  };

  const adminDeleteUser: AuthContextValue['adminDeleteUser'] = (targetUid) => {
    if (!currentProfile || !isAdmin) return;
    const target = persisted.registeredUsers.find((u) => u.uid === targetUid);
    if (!target || target.isMainAdmin || target.uid === currentProfile.uid) return;

    setPersisted((prev) => ({
      ...prev,
      registeredUsers: prev.registeredUsers.filter((u) => u.uid !== targetUid),
      securityLogs: [
        makeLog(
          currentProfile.uid,
          currentProfile.namaLengkap,
          'status_update',
          targetUid,
          `Menghapus akun @${target.username} dari daftar pengguna`
        ),
        ...prev.securityLogs,
      ].slice(0, 60),
    }));
  };

  const canAccessRoute = useCallback(
    (route: NavRoute): boolean => {
      if (!currentProfile || currentProfile.status !== 'aktif') return false;
      if (route === 'profile') return true;
      const group = getRouteModuleKey(route);
      if (group === 'portal_pembeli') {
        return currentProfile.role === 'pembeli' && currentProfile.allowedModules.includes('portal_pembeli');
      }
      if (currentProfile.role === 'pembeli') return false;
      if (route === 'user' || route === 'backup' || route === 'restore') return isAdmin;
      if (isMainAdmin || currentProfile.role === 'admin') return true;
      if (route === 'promo-banner' && currentProfile.role !== 'supervisor') return false;

      const techBlockedMasterRoutes: NavRoute[] = [
        'produk',
        'kategori',
        'stock-opname',
        'vendor',
        'layanan',
        'biaya',
      ];
      if (currentProfile.role === 'teknisi' && techBlockedMasterRoutes.includes(route)) {
        return false;
      }

      const progBlockedMasterRoutes: NavRoute[] = [
        'produk',
        'kategori',
        'stock-opname',
        'layanan',
        'biaya',
      ];
      if (currentProfile.role === 'programmer' && progBlockedMasterRoutes.includes(route)) {
        return false;
      }

      return currentProfile.allowedModules.includes(group);
    },
    [currentProfile, isAdmin, isMainAdmin]
  );

  const exportAuthSnapshot: AuthContextValue['exportAuthSnapshot'] = () => ({
    registeredUsers: persisted.registeredUsers,
    securityLogs: persisted.securityLogs,
  });

  const restoreAuthSnapshot: AuthContextValue['restoreAuthSnapshot'] = (snapshot) => {
    if (!Array.isArray(snapshot.registeredUsers) || snapshot.registeredUsers.length === 0) return;
    setPersisted((prev) => {
      const nextUsers = snapshot.registeredUsers!.map((u) => ({
        ...u,
        allowedModules: (u.role === 'pembeli'
          ? ['portal_pembeli']
          : u.isMainAdmin
            ? STAFF_MODULE_KEYS
            : u.allowedModules.filter((m) => m !== 'portal_pembeli')) as ModuleGroupKey[],
      }));
      const keepActive = nextUsers.some((u) => u.uid === prev.activeUid)
        ? prev.activeUid
        : nextUsers[0]?.uid ?? null;
      return {
        registeredUsers: nextUsers,
        securityLogs: Array.isArray(snapshot.securityLogs) ? snapshot.securityLogs : prev.securityLogs,
        activeUid: keepActive,
      };
    });
  };

  const resetAuthAccounts = (logoutAfterReset = false) => {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith('simad_demo_pin_ok_')) {
          sessionStorage.removeItem(key);
        }
      }
    } catch {
      // ignore sessionStorage failure
    }
    setAuthError(null);
    setIsPinUnlocked(!logoutAfterReset);
    setPersisted({
      registeredUsers: INITIAL_DEMO_USERS,
      securityLogs: [],
      activeUid: logoutAfterReset
        ? null
        : persisted.activeUid && INITIAL_DEMO_USERS.some((u) => u.uid === persisted.activeUid)
          ? persisted.activeUid
          : 'usr_admin_utama',
    });
  };

  return (
    <AuthContext.Provider
      value={{
        currentProfile,
        authError,
        isMainAdmin,
        isAdmin,
        isPinUnlocked,
        registeredUsers: persisted.registeredUsers,
        securityLogs: persisted.securityLogs,
        loginWithCredentials,
        registerDemoAccount,
        logoutToLogin,
        unlockWithPin,
        lockSession,
        setPersonalPin,
        disablePersonalPin,
        changeOwnPassword,
        updateOwnProfile,
        adminCreateUser,
        adminUpdateUserAccess,
        adminResetUserPassword,
        adminResetUserPin,
        adminDeleteUser,
        exportAuthSnapshot,
        restoreAuthSnapshot,
        resetAuthAccounts,
        canAccessRoute,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
