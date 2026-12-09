import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  Pause,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { ActiveTab, BannerSettings } from '../types/finance';

interface SlideshowBannerProps {
  settings: BannerSettings;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenBannerSettings: () => void;
}

export function SlideshowBanner({
  settings,
  onNavigateTab,
  onOpenBannerSettings,
}: SlideshowBannerProps) {
  const slides = settings.slides;
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, slides.length]);

  useEffect(() => {
    if (!settings.enabled || !settings.autoPlay || paused || slides.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, settings.intervalSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [settings.enabled, settings.autoPlay, settings.intervalSeconds, paused, slides.length]);

  if (!settings.enabled || slides.length === 0) {
    return null;
  }

  const currentSlide = slides[activeIndex] || slides[0];
  const hasImage = Boolean(currentSlide.imageUrl) && !failedImages[currentSlide.id];

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }

  return (
    <section
      aria-label="Slideshow informasi keluarga"
      className="relative overflow-hidden rounded-xl border border-line bg-slate-950 text-white shadow-sm"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative min-h-[220px] sm:min-h-[250px] lg:min-h-[270px] flex flex-col justify-between p-5 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            {hasImage ? (
              <img
                src={currentSlide.imageUrl}
                alt={currentSlide.title}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [currentSlide.id]: true }))
                }
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className={`h-full w-full bg-gradient-to-br ${
                  currentSlide.gradientClass || 'from-emerald-950 via-teal-900 to-slate-900'
                } flex items-center justify-end pr-12`}
              >
                <ImageIcon className="w-28 h-28 text-white/10" aria-hidden="true" />
              </div>
            )}
            <div
              className="absolute inset-0 bg-gradient-to-r from-slate-950/88 via-slate-950/65 to-slate-950/25"
              aria-hidden="true"
            />
          </motion.div>
        </AnimatePresence>

        {/* Slide Content */}
        <div className="relative z-10 max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-white/80 tracking-wide">
            {currentSlide.kicker}
          </p>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${currentSlide.id}-text`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-2"
            >
              <h2 className="text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-white leading-snug">
                {currentSlide.title}
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-xl">
                {currentSlide.subtitle}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom Controls Bar */}
        <div className="relative z-10 pt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {currentSlide.ctaLabel && (
              <button
                type="button"
                onClick={() => onNavigateTab(currentSlide.ctaTab || 'ledger')}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>{currentSlide.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenBannerSettings}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-white/90 bg-white/15 hover:bg-white/25 backdrop-blur-xs rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Atur Banner</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {slides.length > 1 && (
              <>
                <div className="flex items-center gap-1.5 mr-1" role="tablist" aria-label="Pilih slide">
                  {slides.map((s, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Slide ${idx + 1}: ${s.kicker}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          isActive ? 'w-6 bg-white' : 'w-2 bg-white/45 hover:bg-white/70'
                        }`}
                      />
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
                  aria-label={paused ? 'Putar otomatis banner' : 'Jeda otomatis banner'}
                  title={paused ? 'Putar otomatis' : 'Jeda sementara'}
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={goPrev}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
                  aria-label="Slide sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
                  aria-label="Slide berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
