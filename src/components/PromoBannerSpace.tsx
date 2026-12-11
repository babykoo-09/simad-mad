import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, Tag } from 'lucide-react';
import { useSimad } from '../context/SimadContext';
import type { PromoBannerItem } from '../types/simad';

interface PromoBannerSpaceProps {
  /** Opsional: saat pengguna klik target promo di katalog, bantu filter/arahkan pencarian */
  onExplorePromo?: (promo: PromoBannerItem) => void;
  /** Label sumber promo untuk konteks halaman */
  subtitle?: string;
}

export const PromoBannerSpace: React.FC<PromoBannerSpaceProps> = ({
  onExplorePromo,
  subtitle = 'Promo resmi yang diterbitkan Admin SIMAD dan otomatis diterapkan pada keranjang pesanan desa.',
}) => {
  const { promoList } = useSimad();

  const activePromos = useMemo(
    () => promoList.filter((p) => p.status === 'aktif'),
    [promoList]
  );

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (activeIndex >= activePromos.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, activePromos.length]);

  useEffect(() => {
    if (activePromos.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activePromos.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [activePromos.length]);

  const featured = activePromos[activeIndex] ?? activePromos[0];

  return (
    <section
      aria-label="Space Promo Banner Resmi Admin"
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Promo &amp; Penawaran Resmi SIMAD
            </h2>
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold font-mono-tabular">
              {activePromos.length} Aktif
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        {activePromos.length > 1 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + activePromos.length) % activePromos.length)
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              aria-label="Promo sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 text-xs font-mono-tabular font-semibold text-slate-600">
              {activeIndex + 1}/{activePromos.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % activePromos.length)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              aria-label="Promo berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {activePromos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-7 text-center">
          <Tag className="h-7 w-7 text-slate-300 mx-auto" />
          <p className="mt-2 text-sm font-semibold text-slate-600">
            Belum ada Promo Banner aktif saat ini
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            Promo yang dibuat dan diaktifkan oleh Admin akan otomatis tampil di area ini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Featured Promo Banner Space */}
          {featured && (
            <div className="rounded-xl bg-slate-900 text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded bg-amber-400/15 border border-amber-400/30 px-2.5 py-0.5 font-semibold text-amber-300">
                    <Sparkles className="h-3 w-3" />
                    Promo Aktif
                  </span>
                  <span className="text-slate-300 font-medium">
                    Periode: <strong className="text-white">{featured.periode}</strong>
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-blue-300 font-medium">
                    Target: {featured.target_layanan}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                  {featured.judul}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                  {featured.subjudul}
                </p>
              </div>

              <div className="flex sm:flex-row md:flex-col items-center md:items-end justify-between gap-3 shrink-0 border-t md:border-t-0 md:border-l border-slate-800 pt-4 md:pt-0 md:pl-6">
                <div className="text-left md:text-right">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Potongan Harga
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold font-mono-tabular text-amber-300">
                    -{featured.diskon_persen}%
                  </div>
                </div>

                {onExplorePromo && (
                  <button
                    type="button"
                    onClick={() => onExplorePromo(featured)}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 whitespace-nowrap transition-colors"
                  >
                    Lihat Produk Terkait
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Semua Promo Aktif Lainnya agar tetap terlihat langsung */}
          {activePromos.length > 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activePromos.map((promo, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={promo.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`text-left rounded-xl border p-3.5 transition flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-500 truncate">
                        {promo.periode} · {promo.target_layanan}
                      </div>
                      <div className="text-xs font-bold text-slate-900 truncate mt-0.5">
                        {promo.judul}
                      </div>
                      <div className="text-[11px] text-slate-600 line-clamp-1 mt-0.5">
                        {promo.subjudul}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-1 rounded-md text-xs font-bold font-mono-tabular shrink-0 ${
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      -{promo.diskon_persen}%
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
