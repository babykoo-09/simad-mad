import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  BarChart3,
  ShoppingBag,
  ArrowLeftRight,
  ShoppingCart,
  CreditCard,
  Inbox,
  Landmark,
  Wallet,
  Package,
  Tags,
  ClipboardCheck,
  ClipboardList,
  Truck,
  Settings,
  MapPin,
  Globe2,
  Map as MapIcon,
  Wrench,
  DollarSign,
  Globe,
  Calendar,
  Users,
  Image as ImageIcon,
  FileText,
  Download,
  Upload,
  User,
  Menu,
  X,
  ChevronRight,
  Lock,
  LogOut,
  Bell,
  CheckCheck,
} from 'lucide-react';
import { ModuleGroupKey, NavRoute } from '../types/simad';
import { useAuth } from '../context/AuthContext';
import { usePortalOrders } from '../context/PortalOrderContext';
import { useSidebarNotifications } from '../hooks/useSidebarNotifications';

interface AppShellProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  pageTitle: string;
  breadcrumb: string;
  children: React.ReactNode;
}

interface MenuItem {
  id: NavRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MENU_GROUPS: { key: ModuleGroupKey; title: string; items: MenuItem[] }[] = [
  {
    key: 'dashboard',
    title: 'Dashboard',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'pembelian-statistik', label: 'Statistik Pembelian', icon: TrendingUp },
      { id: 'transaksi-dashboard', label: 'Statistik Penjualan', icon: BarChart3 },
    ],
  },
  {
    key: 'portal_pembeli',
    title: 'Portal Pembeli',
    items: [
      { id: 'katalog-pembeli', label: 'Katalog Produk & Layanan', icon: ShoppingBag },
      { id: 'keranjang-pembeli', label: 'Keranjang Pesanan', icon: ShoppingCart },
      { id: 'transfer-pembayaran', label: 'Transfer Pembayaran', icon: Landmark },
      { id: 'pesanan-saya', label: 'Pesanan Saya', icon: ClipboardList },
      { id: 'lacak-pengiriman', label: 'Lacak Pengiriman', icon: Truck },
    ],
  },
  {
    key: 'transaksi',
    title: 'Transaksi',
    items: [
      { id: 'pesanan-online', label: 'Pesanan Online Masuk', icon: ClipboardList },
      { id: 'transaksi', label: 'Penjualan Produk', icon: ArrowLeftRight },
      { id: 'pembelian', label: 'Pembelian Produk', icon: ShoppingCart },
      { id: 'piutang', label: 'Hutang Piutang', icon: CreditCard },
      { id: 'penerimaan', label: 'Penerimaan Barang', icon: Inbox },
    ],
  },
  {
    key: 'keuangan',
    title: 'Keuangan',
    items: [
      { id: 'bank', label: 'Bank', icon: Landmark },
      { id: 'saldo-bank', label: 'Saldo Bank', icon: Wallet },
    ],
  },
  {
    key: 'master_data',
    title: 'Master Data',
    items: [
      { id: 'produk', label: 'Produk', icon: Package },
      { id: 'kategori', label: 'Kategori Produk', icon: Tags },
      { id: 'stock-opname', label: 'Stock Opname', icon: ClipboardCheck },
      { id: 'vendor', label: 'Vendor', icon: Truck },
      { id: 'layanan', label: 'Layanan Desa', icon: Settings },
      { id: 'desa', label: 'Data Desa', icon: MapPin },
      { id: 'peta-desa', label: 'Peta Desa', icon: Globe2 },
      { id: 'tracking-desa', label: 'Tracking Desa', icon: MapIcon },
      { id: 'peralatan', label: 'Daftar Peralatan', icon: Wrench },
      { id: 'biaya', label: 'Daftar Biaya', icon: DollarSign },
      { id: 'website-desa', label: 'Website Desa', icon: Globe },
    ],
  },
  {
    key: 'maintenance',
    title: 'Maintenance',
    items: [
      { id: 'website-maintenance', label: 'Website Maintenance', icon: Wrench },
      { id: 'jadwal', label: 'Jadwal Kunjungan', icon: Calendar },
    ],
  },
  {
    key: 'manajemen',
    title: 'Manajemen',
    items: [
      { id: 'user', label: 'User & Hak Akses', icon: Users },
      { id: 'promo-banner', label: 'Promo Banner', icon: ImageIcon },
      { id: 'laporan', label: 'Laporan', icon: FileText },
      { id: 'backup', label: 'Backup Database', icon: Download },
      { id: 'restore', label: 'Restore Database', icon: Upload },
      { id: 'profile', label: 'Profile & Keamanan', icon: User },
    ],
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  pageTitle,
  breadcrumb,
  children,
}) => {
  const { currentProfile, isMainAdmin, canAccessRoute, lockSession, logoutToLogin } = useAuth();
  const { getCartCount } = usePortalOrders();
  const { unreadByRoute, unreadList, totalUnreadRoutes, markRouteSeen, markAllSeen } =
    useSidebarNotifications(activeRoute);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const buyerCartCount = getCartCount(currentProfile?.uid);
  const displayName = currentProfile?.namaLengkap || 'Pengguna SIMAD';
  const displayRole = isMainAdmin ? 'Admin Utama' : currentProfile?.role || 'teknisi';

  const routeMetaMap = useMemo(() => {
    const map = new Map<
      NavRoute,
      { label: string; groupTitle: string; icon: React.ComponentType<{ className?: string }> }
    >();
    MENU_GROUPS.forEach((group) => {
      group.items.forEach((item) => {
        map.set(item.id, { label: item.label, groupTitle: group.title, icon: item.icon });
      });
    });
    return map;
  }, []);

  const orderedUnreadList = useMemo(() => {
    const order = new Map<NavRoute, number>();
    let idx = 0;
    MENU_GROUPS.forEach((group) => {
      group.items.forEach((item) => {
        order.set(item.id, idx++);
      });
    });
    return [...unreadList].sort(
      (a, b) => (order.get(a.route) ?? 999) - (order.get(b.route) ?? 999)
    );
  }, [unreadList]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setNotifOpen(false);
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const handleSelect = (route: NavRoute) => {
    markRouteSeen(route);
    onNavigate(route);
    setMobileOpen(false);
    setNotifOpen(false);
  };

  return (
    <div id="app-shell" className="min-h-screen flex bg-slate-50 overflow-x-hidden w-full print:block print:bg-white print:overflow-visible">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[1px] lg:hidden print:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* FR-01, FR-02, FR-03: Persistent Left Sidebar (260px fixed on >= 1024px, drawer on < 1024px) */}
      <aside
        id="sidebar"
        aria-label="Sidebar Navigasi SIMAD"
        className={`w-[260px] shrink-0 bg-white border-r border-slate-200 flex flex-col z-50 lg:z-40 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 transition-transform duration-200 ease-out print:hidden ${
          mobileOpen ? 'fixed inset-y-0 left-0 translate-x-0' : 'fixed inset-y-0 left-0 -translate-x-full lg:static'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() =>
              handleSelect(
                canAccessRoute('dashboard')
                  ? 'dashboard'
                  : canAccessRoute('katalog-pembeli')
                    ? 'katalog-pembeli'
                    : 'profile'
              )
            }
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
          >
            <span className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
              SM
            </span>
            <span className="min-w-0">
              <span className="block text-base font-bold text-slate-900 leading-tight tracking-tight">
                SIMAD
              </span>
              <span className="block text-xs text-slate-500 truncate">
                Desa Online
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* User Profile Row */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className="w-full flex items-center gap-3 text-left rounded-lg hover:bg-slate-100 p-1.5 transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 font-semibold text-xs flex items-center justify-center shrink-0 uppercase">
              {displayName.slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900 truncate">{displayName}</div>
              <div className="text-xs text-slate-500 truncate capitalize">
                {displayRole} {currentProfile?.pinEnabled ? '· PIN Aktif' : ''}
              </div>
            </div>
          </button>
        </div>

        {/* Independent Scrollable Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Utama">
          {MENU_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => canAccessRoute(item.id));
            if (visibleItems.length === 0) return null;
            const groupUnreadCount = visibleItems.filter((item) => Boolean(unreadByRoute[item.id])).length;
            return (
              <div key={group.title}>
                <div className="px-2.5 mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  <span>{group.title}</span>
                  {groupUnreadCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 normal-case tracking-normal">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                      {groupUnreadCount} baru
                    </span>
                  )}
                </div>
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeRoute === item.id;
                    const unread = unreadByRoute[item.id];
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          title={unread ? `${item.label}: ${unread.summary}` : item.label}
                          className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            isActive
                              ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200/80'
                              : unread
                                ? 'bg-rose-50/60 text-slate-900 hover:bg-rose-50 font-semibold border border-rose-200/70'
                                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-medium border border-transparent'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive
                                ? 'text-blue-600'
                                : unread
                                  ? 'text-rose-600'
                                  : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate whitespace-nowrap flex-1">{item.label}</span>
                          {unread ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-mono-tabular font-bold leading-none shrink-0">
                              {unread.badgeText}
                            </span>
                          ) : (
                            item.id === 'keranjang-pembeli' &&
                            buyerCartCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[11px] font-mono-tabular font-bold leading-none shrink-0">
                                {buyerCartCount}
                              </span>
                            )
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </aside>

      {/* FR-01 & FR-04: Right Column (flex: 1, min-width: 0) */}
      <div id="main-content" className="flex-1 min-w-0 flex flex-col min-h-screen overflow-x-hidden print:block print:min-h-0 print:overflow-visible">
        {/* Sticky Topbar (z-30) */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="relative lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
              {totalUnreadRoutes > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono-tabular font-bold flex items-center justify-center leading-none">
                  {totalUnreadRoutes}
                </span>
              )}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                <span>SIMAD</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{breadcrumb}</span>
              </div>
              <div className="text-sm font-semibold text-slate-900 truncate">{pageTitle}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div ref={notifContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-expanded={notifOpen}
                aria-label="Lihat daftar aktivitas baru per halaman"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  totalUnreadRoutes > 0
                    ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bell
                  className={`w-3.5 h-3.5 ${
                    totalUnreadRoutes > 0 ? 'text-rose-600' : 'text-slate-500'
                  }`}
                />
                <span className="hidden sm:inline">Notifikasi</span>
                {totalUnreadRoutes > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-mono-tabular font-bold leading-none">
                    {totalUnreadRoutes}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Aktivitas Baru di Menu ({totalUnreadRoutes})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Klik salah satu item untuk langsung membuka &amp; menandai sudah diperiksa
                      </div>
                    </div>
                    {totalUnreadRoutes > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          markAllSeen();
                          setNotifOpen(false);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-blue-700 hover:bg-blue-50 shrink-0"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Tandai Dibaca
                      </button>
                    )}
                  </div>

                  {orderedUnreadList.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-slate-500">
                      Semua halaman dan aktivitas terbaru sudah diperiksa.
                    </div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {orderedUnreadList.map((notif) => {
                        const meta = routeMetaMap.get(notif.route);
                        const Icon = meta?.icon ?? Bell;
                        return (
                          <button
                            key={notif.route}
                            type="button"
                            onClick={() => handleSelect(notif.route)}
                            className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors flex items-start gap-3"
                          >
                            <span className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900 truncate">
                                  {meta?.label ?? notif.route}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-mono-tabular font-bold leading-none shrink-0">
                                  {notif.badgeText}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {meta?.groupTitle ?? 'Menu'}
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                                {notif.summary}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
            {canAccessRoute('peta-desa') && (
              <button
                type="button"
                onClick={() => handleSelect('peta-desa')}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  activeRoute === 'peta-desa'
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5 text-blue-600" />
                Peta Desa
              </button>
            )}
            {canAccessRoute('keranjang-pembeli') && (
              <button
                type="button"
                onClick={() => handleSelect('keranjang-pembeli')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  activeRoute === 'keranjang-pembeli'
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ShoppingCart className={`w-3.5 h-3.5 ${activeRoute === 'keranjang-pembeli' ? 'text-white' : 'text-blue-600'}`} />
                <span>Keranjang</span>
                {buyerCartCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono-tabular leading-none ${
                      activeRoute === 'keranjang-pembeli' ? 'bg-blue-500 text-white' : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {buyerCartCount}
                  </span>
                )}
              </button>
            )}
            {currentProfile?.pinEnabled && (
              <button
                type="button"
                onClick={lockSession}
                title="Kunci sesi dengan PIN pribadi"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-slate-600" />
                <span className="hidden md:inline">Kunci</span>
              </button>
            )}
            <button
              type="button"
              onClick={logoutToLogin}
              title="Logout dari sesi aktif"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Main Content Container (max-w-1360px keeps 1366px-1920px proportional) */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 print:max-w-none print:p-0">
          {children}
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 mt-auto shrink-0 print:hidden">
          <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>Sistem Informasi Manajemen Desa (SIMAD) · Kabupaten Banjarnegara</span>
            <span>Developed by Clasnet.ID</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
