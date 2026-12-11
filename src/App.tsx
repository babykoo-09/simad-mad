import React, { useEffect, useState } from 'react';
import { SimadProvider } from './context/SimadContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PortalOrderProvider } from './context/PortalOrderContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { PortalKatalogView } from './components/PortalKatalogView';
import { AppShell } from './components/AppShell';
import { NavRoute } from './types/simad';
import { DashboardViews } from './components/views/DashboardViews';
import { TransaksiViews } from './components/views/TransaksiViews';
import { PesananOnlineView } from './components/views/PesananOnlineView';
import { KeuanganViews } from './components/views/KeuanganViews';
import { MasterDataViews } from './components/views/MasterDataViews';
import { MaintenanceViews } from './components/views/MaintenanceViews';
import { ManajemenViews } from './components/views/ManajemenViews';
import { PembeliViews } from './components/views/PembeliViews';
import { ShieldAlert } from 'lucide-react';

const ROUTE_META: Record<NavRoute, { title: string; breadcrumb: string }> = {
  dashboard: { title: 'Dashboard Admin', breadcrumb: 'Dashboard' },
  'pembelian-statistik': { title: 'Statistik Pembelian', breadcrumb: 'Dashboard / Statistik Pembelian' },
  'transaksi-dashboard': { title: 'Statistik Penjualan', breadcrumb: 'Dashboard / Statistik Penjualan' },
  'pesanan-online': { title: 'Pesanan Online Masuk', breadcrumb: 'Transaksi / Pesanan Online Masuk' },
  'katalog-pembeli': { title: 'Katalog Produk & Layanan', breadcrumb: 'Portal Pembeli / Katalog' },
  'keranjang-pembeli': { title: 'Keranjang Pesanan Desa', breadcrumb: 'Portal Pembeli / Keranjang' },
  'transfer-pembayaran': { title: 'Transfer Pembayaran', breadcrumb: 'Portal Pembeli / Transfer Pembayaran' },
  'pesanan-saya': { title: 'Pesanan Saya', breadcrumb: 'Portal Pembeli / Pesanan Saya' },
  'lacak-pengiriman': { title: 'Lacak Pengiriman Pesanan', breadcrumb: 'Portal Pembeli / Lacak Pengiriman' },
  transaksi: { title: 'Penjualan Produk', breadcrumb: 'Transaksi / Penjualan' },
  pembelian: { title: 'Pembelian Produk', breadcrumb: 'Transaksi / Pembelian' },
  piutang: { title: 'Hutang Piutang', breadcrumb: 'Transaksi / Piutang' },
  penerimaan: { title: 'Penerimaan Barang', breadcrumb: 'Transaksi / Penerimaan' },
  bank: { title: 'Manajemen Bank', breadcrumb: 'Keuangan / Bank' },
  'saldo-bank': { title: 'Saldo Bank & Mutasi Kas', breadcrumb: 'Keuangan / Saldo Bank' },
  produk: { title: 'Manajemen Produk', breadcrumb: 'Master Data / Produk' },
  kategori: { title: 'Kategori Produk', breadcrumb: 'Master Data / Kategori' },
  'stock-opname': { title: 'Stock Opname', breadcrumb: 'Master Data / Stock Opname' },
  vendor: { title: 'Manajemen Vendor', breadcrumb: 'Master Data / Vendor' },
  layanan: { title: 'Layanan Desa', breadcrumb: 'Master Data / Layanan' },
  desa: { title: 'Manajemen Data Desa', breadcrumb: 'Master Data / Data Desa' },
  'peta-desa': { title: 'Peta Penyebaran Desa', breadcrumb: 'Master Data / Peta Desa' },
  'tracking-desa': { title: 'Tracking Website Desa', breadcrumb: 'Master Data / Tracking Desa' },
  peralatan: { title: 'Manajemen Peralatan', breadcrumb: 'Master Data / Peralatan' },
  biaya: { title: 'Manajemen Biaya Operasional', breadcrumb: 'Master Data / Biaya' },
  'website-desa': { title: 'Website Desa', breadcrumb: 'Master Data / Website Desa' },
  'website-maintenance': { title: 'Website Maintenance', breadcrumb: 'Maintenance / Website' },
  jadwal: { title: 'Jadwal Kunjungan', breadcrumb: 'Maintenance / Jadwal Kunjungan' },
  user: { title: 'Manajemen User & Hak Akses', breadcrumb: 'Manajemen / User & Hak Akses' },
  'promo-banner': { title: 'Manajemen Promo Banner', breadcrumb: 'Manajemen / Promo Banner' },
  laporan: { title: 'Laporan Terpadu', breadcrumb: 'Manajemen / Laporan' },
  backup: { title: 'Backup Database', breadcrumb: 'Manajemen / Backup' },
  restore: { title: 'Restore Database', breadcrumb: 'Manajemen / Restore' },
  profile: { title: 'Profile & Keamanan Pribadi', breadcrumb: 'Manajemen / Profile' },
};

function SimadRouter() {
  const { currentProfile, isPinUnlocked, canAccessRoute } = useAuth();
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [showPublicPortal, setShowPublicPortal] = useState(false);
  const [loginInitialTab, setLoginInitialTab] = useState<'login' | 'register'>('login');

  useEffect(() => {
    if (currentProfile && currentProfile.status === 'aktif' && !canAccessRoute(route)) {
      if (canAccessRoute('dashboard')) {
        setRoute('dashboard');
      } else if (canAccessRoute('katalog-pembeli')) {
        setRoute('katalog-pembeli');
      } else {
        setRoute('profile');
      }
    }
  }, [currentProfile, route, canAccessRoute]);

  if (
    !currentProfile ||
    currentProfile.status !== 'aktif' ||
    (currentProfile.pinEnabled && !isPinUnlocked)
  ) {
    if (showPublicPortal && !currentProfile) {
      return (
        <PortalKatalogView
          onGoToLogin={() => {
            setLoginInitialTab('login');
            setShowPublicPortal(false);
          }}
          onGoToRegister={() => {
            setLoginInitialTab('register');
            setShowPublicPortal(false);
          }}
        />
      );
    }
    return (
      <LoginView
        initialTab={loginInitialTab}
        initialAccountType="pembeli"
        onOpenPortal={!currentProfile ? () => setShowPublicPortal(true) : undefined}
      />
    );
  }

  const meta = ROUTE_META[route];
  const allowed = canAccessRoute(route);

  return (
    <AppShell
      activeRoute={route}
      onNavigate={setRoute}
      pageTitle={meta.title}
      breadcrumb={meta.breadcrumb}
    >
      {!allowed ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Akses Modul Dibatasi</h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Akun Anda belum memiliki izin untuk membuka halaman ini. Hubungi Admin Utama jika membutuhkan akses tambahan.
          </p>
          <button
            type="button"
            onClick={() => setRoute('profile')}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700"
          >
            Lihat Profil &amp; Hak Akses Saya
          </button>
        </div>
      ) : (
        <>
          {(route === 'dashboard' || route === 'pembelian-statistik' || route === 'transaksi-dashboard') && (
            <DashboardViews mode={route} onNavigate={setRoute} />
          )}
          {(route === 'transaksi' ||
            route === 'pembelian' ||
            route === 'piutang' ||
            route === 'penerimaan') && <TransaksiViews mode={route} />}
          {route === 'pesanan-online' && <PesananOnlineView onNavigate={setRoute} />}
          {(route === 'katalog-pembeli' ||
            route === 'keranjang-pembeli' ||
            route === 'transfer-pembayaran' ||
            route === 'pesanan-saya' ||
            route === 'lacak-pengiriman') && (
            <PembeliViews mode={route} onNavigate={setRoute} />
          )}
          {(route === 'bank' || route === 'saldo-bank') && <KeuanganViews mode={route} />}
          {(route === 'produk' ||
            route === 'kategori' ||
            route === 'stock-opname' ||
            route === 'vendor' ||
            route === 'layanan' ||
            route === 'desa' ||
            route === 'peta-desa' ||
            route === 'tracking-desa' ||
            route === 'peralatan' ||
            route === 'biaya' ||
            route === 'website-desa') && <MasterDataViews mode={route} onNavigate={setRoute} />}
          {(route === 'website-maintenance' || route === 'jadwal') && <MaintenanceViews mode={route} />}
          {(route === 'user' ||
            route === 'promo-banner' ||
            route === 'laporan' ||
            route === 'backup' ||
            route === 'restore' ||
            route === 'profile') && <ManajemenViews mode={route} />}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SimadProvider>
          <PortalOrderProvider>
            <SimadRouter />
          </PortalOrderProvider>
        </SimadProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
