import { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Bus,
  Clock,
  Compass,
  MapPin,
  Navigation,
  QrCode,
  Search,
  Shield,
  Sparkles,
  Star,
  UserCheck,
  Wind,
  Zap,
} from 'lucide-react';
import type { BusSummary, CompanySettings, TravelRoute, TripSearchItem } from '../types/travel';
import type { Language, TranslationDictionary } from '../i18n/translations';
import { formatDurationMinutes } from '../utils/bookingRules';
import { HeroBusVideo } from './HeroBusVideo';

interface PublicHomeProps {
  settings: CompanySettings | null;
  routes: TravelRoute[];
  buses: BusSummary[];
  cities: string[];
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  t: TranslationDictionary;
  searchResults: TripSearchItem[] | null;
  searching: boolean;
  searchParams: { origin: string; destination: string; date: string; sortBy: string };
  onSearchParamsChange: (next: { origin: string; destination: string; date: string; sortBy: string }) => void;
  onExecuteSearch: (override?: { origin?: string; destination?: string; date?: string; sortBy?: string }) => void;
  onSelectTrip: (trip: TripSearchItem) => void;
  onOpenTrack: () => void;
}

type ExplorerTab = 'cabins' | 'routes' | 'amenities' | 'reviews';

const CABIN_IMAGE_FALLBACK = '/src/assets/images/sleeper_cabin_interior_1795571775727.jpg';
const TERMINAL_IMAGE_FALLBACK = '/src/assets/images/fleet_terminal_coach_1795571776699.jpg';
const DUSK_HIGHWAY_IMAGE = '/src/assets/images/gujarat_highway_dusk_1795571796272.jpg';

export function PublicHome({
  settings,
  routes,
  buses,
  cities,
  language,
  onChangeLanguage,
  t,
  searchResults,
  searching,
  searchParams,
  onSearchParamsChange,
  onExecuteSearch,
  onSelectTrip,
  onOpenTrack,
}: PublicHomeProps) {
  const [selectedRouteGuide, setSelectedRouteGuide] = useState<TravelRoute | null>(
    routes[0] || null
  );
  const [activeGalleryIdx, setActiveGalleryIdx] = useState(0);
  const [explorerTab, setExplorerTab] = useState<ExplorerTab>('cabins');
  const [heroMediaMode, setHeroMediaMode] = useState<'film' | 'cabin'>('film');

  const cms = settings?.cmsContent;
  const activeRouteGuide = selectedRouteGuide || routes[0] || null;
  const galleryItems = cms?.gallery || [];
  const featuredGalleryItem = galleryItems[activeGalleryIdx] || galleryItems[0] || null;
  const reviews = cms?.reviews || [];

  const getCityLabel = (route: TravelRoute, field: 'origin' | 'destination') => {
    if (language === 'gu') return field === 'origin' ? route.originGu || route.origin : route.destinationGu || route.destination;
    if (language === 'hi') return field === 'origin' ? route.originHi || route.origin : route.destinationHi || route.destination;
    return field === 'origin' ? route.origin : route.destination;
  };

  const renderFacilityIcon = (icon: string) => {
    switch (icon) {
      case 'wind':
        return <Wind className="w-4 h-4 text-[#C9B294]" />;
      case 'zap':
        return <Zap className="w-4 h-4 text-[#C9B294]" />;
      case 'shield':
        return <Shield className="w-4 h-4 text-[#C9B294]" />;
      case 'user-check':
        return <UserCheck className="w-4 h-4 text-[#C9B294]" />;
      case 'qr-code':
        return <QrCode className="w-4 h-4 text-[#C9B294]" />;
      default:
        return <Sparkles className="w-4 h-4 text-[#C9B294]" />;
    }
  };

  const triggerCorridorSearch = (origin: string, destination: string) => {
    onSearchParamsChange({ ...searchParams, origin, destination });
    onExecuteSearch({ origin, destination });
  };

  const cycleGallery = (delta: number) => {
    if (galleryItems.length === 0) return;
    setActiveGalleryIdx((prev) => (prev + delta + galleryItems.length) % galleryItems.length);
  };

  const featuredRoute = activeRouteGuide || routes[0] || null;

  return (
    <div className="space-y-14 sm:space-y-20 pb-24">
      {/* 1. AMBIENT BACKGROUND VIDEO HERO + INTERACTIVE DASHBOARD WORKSPACE */}
      <section className="relative overflow-hidden">
        {/* Full-bleed Aesthetic Background Video running smoothly behind Home Page Hero */}
        <div className="pointer-events-none absolute inset-0 z-0">
          <HeroBusVideo variant="ambient" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 pt-5 sm:pt-8 pb-6 space-y-5">
          {/* Top Utility Strip: Brand Context + Language Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#C4B8AA]">
              <span className="text-[#C9B294] font-medium">{t.heroEyebrow}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {routes.length} Active Corridors · {buses.length} Sleeper Coaches
              </span>
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-full border border-[#EAE0D5]/15 bg-[#1B1714]/85 backdrop-blur-md p-1"
              role="group"
              aria-label="Website language selector"
            >
              {(
                [
                  { code: 'en', label: 'EN' },
                  { code: 'gu', label: 'ગુજરાતી' },
                  { code: 'hi', label: 'हिन्दी' },
                ] as const
              ).map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => onChangeLanguage(l.code)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-full cursor-pointer whitespace-nowrap ${
                    language === l.code
                      ? 'bg-[#C9B294] text-[#161310] font-semibold'
                      : 'text-[#C4B8AA] hover:text-[#F4EFEA]'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* Main Asymmetric 2-Column Split: Left Hero Showcase + Search | Right Dashboard Stack */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.95fr] gap-5 items-stretch">
            {/* LEFT: Open Video Window / Cabin Showcase with Scrim, Headline & Wide Sand CTA */}
            <div className="relative rounded-[28px] border border-[#EAE0D5]/15 overflow-hidden bg-[#161310]/35 backdrop-blur-[2px] min-h-[540px] sm:min-h-[600px] flex flex-col justify-between p-5 sm:p-8">
              {/* Optional Cabin Interior Overlay when toggled; otherwise transparent to ambient highway video */}
              {heroMediaMode === 'cabin' && (
                <div className="absolute inset-0">
                  <img
                    src={CABIN_IMAGE_FALLBACK}
                    alt="Jay Goga Travels luxury 2+1 sleeper cabin interior"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/92 via-[#12100E]/42 to-[#12100E]/15" />

              {/* Top Overlay inside Hero Card */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="text-xs text-[#F4EFEA]/90 font-medium">
                  {settings?.companyName || 'Jay Goga Travels'} · Overnight Sleeper
                </div>
                <div className="inline-flex items-center gap-1 rounded-full bg-[#161310]/80 backdrop-blur-md border border-[#EAE0D5]/15 p-1">
                  <button
                    type="button"
                    onClick={() => setHeroMediaMode('film')}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                      heroMediaMode === 'film'
                        ? 'bg-[#362E27] text-[#F4EFEA]'
                        : 'text-[#A69B8F] hover:text-[#F4EFEA]'
                    }`}
                  >
                    Coach Film
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroMediaMode('cabin')}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                      heroMediaMode === 'cabin'
                        ? 'bg-[#362E27] text-[#F4EFEA]'
                        : 'text-[#A69B8F] hover:text-[#F4EFEA]'
                    }`}
                  >
                    Cabin View
                  </button>
                </div>
              </div>

              {/* Bottom Content over Scrim: Headline + Search Form + Sand Pill CTA */}
              <div className="relative z-10 space-y-5 pt-16 sm:pt-24">
                <div className="space-y-2.5">
                  {(() => {
                    const fullTitle = (cms?.heroTitle || 'Sovereign Sleeper Journeys Across Gujarat').trim();
                    const words = fullTitle.split(/\s+/);
                    const splitAt = words.length > 2 ? words.length - 2 : words.length;
                    const leadLine = words.slice(0, splitAt).join(' ');
                    const accentLine = words.slice(splitAt).join(' ');
                    return (
                      <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#F4EFEA] text-balance leading-[1.08]">
                        <span className="block">{leadLine}</span>
                        {accentLine && (
                          <span className="block text-[#C9B294]">{accentLine}</span>
                        )}
                      </h1>
                    );
                  })()}
                  <p className="max-w-lg text-xs sm:text-sm text-[#D8CEC2] leading-relaxed">
                    {cms?.heroSubtitle ||
                      'Dedicated 2+1 luxury AC and Non-AC sleeper coaches crafted for overnight comfort, punctual departures, and instant verified boarding.'}
                  </p>
                </div>

                {/* Clean Compact Search Bar inside Hero */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onExecuteSearch();
                  }}
                  className="rounded-2xl border border-[#EAE0D5]/15 bg-[#161310]/85 backdrop-blur-md p-3.5 sm:p-4 space-y-3"
                >
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_0.85fr] gap-2 items-end">
                  <div>
                    <label htmlFor="search-origin" className="block text-[11px] text-[#A69B8F] mb-1">
                      {t.fromLabel}
                    </label>
                    <select
                      id="search-origin"
                      value={searchParams.origin}
                      onChange={(e) =>
                        onSearchParamsChange({ ...searchParams, origin: e.target.value })
                      }
                      className="w-full min-h-[42px] rounded-xl border border-[#EAE0D5]/12 bg-[#211C18] px-3 py-2 text-xs sm:text-sm text-[#F4EFEA] focus:border-[#C9B294] focus:outline-none"
                    >
                      <option value="">All Origins</option>
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    aria-label={t.swapCities}
                    onClick={() =>
                      onSearchParamsChange({
                        ...searchParams,
                        origin: searchParams.destination,
                        destination: searchParams.origin,
                      })
                    }
                    className="inline-flex items-center justify-center min-h-[42px] w-full sm:w-10 rounded-xl border border-[#EAE0D5]/12 bg-[#211C18] text-[#C9B294] hover:border-[#C9B294] cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>

                  <div>
                    <label htmlFor="search-dest" className="block text-[11px] text-[#A69B8F] mb-1">
                      {t.toLabel}
                    </label>
                    <select
                      id="search-dest"
                      value={searchParams.destination}
                      onChange={(e) =>
                        onSearchParamsChange({ ...searchParams, destination: e.target.value })
                      }
                      className="w-full min-h-[42px] rounded-xl border border-[#EAE0D5]/12 bg-[#211C18] px-3 py-2 text-xs sm:text-sm text-[#F4EFEA] focus:border-[#C9B294] focus:outline-none"
                    >
                      <option value="">All Destinations</option>
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="search-date" className="block text-[11px] text-[#A69B8F] mb-1">
                      {t.dateLabel}
                    </label>
                    <input
                      id="search-date"
                      type="date"
                      value={searchParams.date}
                      onChange={(e) =>
                        onSearchParamsChange({ ...searchParams, date: e.target.value })
                      }
                      className="w-full min-h-[42px] rounded-xl border border-[#EAE0D5]/12 bg-[#211C18] px-3 py-2 text-xs sm:text-sm text-[#F4EFEA] font-mono-tabular focus:border-[#C9B294] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Screen-1 Wide Champagne-Sand Pill CTA with Embedded Circular Dark Arrow Button */}
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-full bg-[#C9B294] hover:bg-[#D8C3A6] text-[#161310] pl-5 pr-1.5 py-1.5 flex items-center justify-between text-sm font-semibold cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Search className="w-4 h-4" />
                    {t.searchBuses}
                  </span>
                  <span className="w-9 h-9 rounded-full bg-[#161310] text-[#F4EFEA] flex items-center justify-center shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT: Screen-2 Bento Dashboard Stack (Bronze Featured Card + Cabin Mood Tile + Quick Corridors + Quick Tools) */}
          <div className="flex flex-col justify-between gap-4">
            {/* Top Row: Featured Bronze Gradient Card + Mood Preview Tile */}
            <div className="grid grid-cols-1 sm:grid-cols-[1.45fr_0.95fr] gap-4">
              {/* Featured Corridor Bronze Gradient Card */}
              <div className="warm-bronze-card rounded-[24px] p-5 flex flex-col justify-between min-h-[168px]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[#F4EFEA]/70">Featured Corridor</p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F4EFEA] mt-0.5 leading-snug">
                      {featuredRoute
                        ? `${getCityLabel(featuredRoute, 'origin')} to ${getCityLabel(featuredRoute, 'destination')}`
                        : 'Ahmedabad to Surat'}
                    </h2>
                  </div>
                  <span className="font-mono-tabular text-xs text-[#F4EFEA]/80">
                    {featuredRoute ? featuredRoute.code : 'AMD-SRT'}
                  </span>
                </div>

                <div className="flex items-end justify-between gap-3 pt-4">
                  <div className="text-xs text-[#F4EFEA]/80 font-mono-tabular">
                    {featuredRoute
                      ? `From Rs. ${featuredRoute.baseFare} · ${formatDurationMinutes(featuredRoute.estimatedDurationMin)}`
                      : '2+1 AC Sleeper'}
                  </div>
                  <button
                    type="button"
                    aria-label="Search featured corridor"
                    onClick={() =>
                      featuredRoute
                        ? triggerCorridorSearch(featuredRoute.origin, featuredRoute.destination)
                        : onExecuteSearch()
                    }
                    className="w-10 h-10 rounded-full bg-[#C9B294] hover:bg-[#E2CEB2] text-[#161310] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Mood / Cabin Preview Tile */}
              <button
                type="button"
                onClick={() => {
                  setExplorerTab('cabins');
                  document.getElementById('explorer-section')?.scrollIntoView({ behavior: 'auto' });
                }}
                className="rounded-[24px] border border-[#EAE0D5]/12 bg-[#1B1714]/86 backdrop-blur-md hover:border-[#C9B294]/45 p-4 flex flex-col items-center justify-between text-center min-h-[168px] cursor-pointer"
              >
                <div className="w-16 h-16 rounded-full overflow-hidden border border-[#C9B294]/35 bg-[#2A231D]">
                  <img
                    src={CABIN_IMAGE_FALLBACK}
                    alt="Warm sleeper cabin interior"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-0.5 pt-2">
                  <p className="text-xs font-semibold text-[#F4EFEA]">Warm Sleeper</p>
                  <p className="text-[11px] text-[#A69B8F]">2+1 Luxury Cabin</p>
                </div>
              </button>
            </div>

            {/* Middle Row: Quick Corridors (Matches Screen 2's 4-Tile "My Spaces" Row) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F4EFEA]">Quick Corridors</h2>
                <a
                  href="#routes-section"
                  className="text-xs text-[#A69B8F] hover:text-[#C9B294]"
                >
                  See All
                </a>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {routes.slice(0, 3).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => triggerCorridorSearch(r.origin, r.destination)}
                    className="min-h-[82px] rounded-2xl border border-[#EAE0D5]/12 bg-[#1B1714]/86 backdrop-blur-md hover:border-[#C9B294]/45 p-3 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
                  >
                    <Bus className="w-4 h-4 text-[#C9B294]" />
                    <span className="text-[11px] font-medium text-[#F4EFEA] truncate max-w-full">
                      {r.origin.slice(0, 3).toUpperCase()} → {r.destination.slice(0, 3).toUpperCase()}
                    </span>
                    <span className="text-[10px] font-mono-tabular text-[#A69B8F]">
                      Rs. {r.baseFare}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onSearchParamsChange({ ...searchParams, origin: '', destination: '', date: '' });
                    onExecuteSearch({ origin: '', destination: '', date: '' });
                  }}
                  className="min-h-[82px] rounded-2xl border border-[#EAE0D5]/12 bg-[#1B1714]/86 backdrop-blur-md hover:border-[#C9B294]/45 p-3 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#C9B294]" />
                  <span className="text-[11px] font-medium text-[#F4EFEA]">All Trips</span>
                  <span className="text-[10px] text-[#A69B8F]">View All</span>
                </button>
              </div>
            </div>

            {/* Bottom Row: Quick Tools (Matches Screen 2's 2-Column "Quick Tools" Cards) */}
            <div className="space-y-2.5">
              <h2 className="text-sm font-semibold text-[#F4EFEA]">Quick Tools</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onExecuteSearch()}
                  className="rounded-2xl border border-[#EAE0D5]/12 bg-[#1B1714]/86 backdrop-blur-md hover:border-[#C9B294]/45 p-4 flex flex-col justify-between min-h-[126px] text-left cursor-pointer"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#F4EFEA]">Berth Map & Fares</p>
                    <p className="text-[11px] text-[#A69B8F] leading-snug">
                      Pick lower or upper sleeper berths live
                    </p>
                  </div>
                  <div className="flex items-end justify-between pt-3">
                    <span className="w-8 h-8 rounded-full bg-[#2B241E] text-[#F4EFEA] flex items-center justify-center">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                    <img
                      src={TERMINAL_IMAGE_FALLBACK}
                      alt="Sleeper coach terminal view"
                      referrerPolicy="no-referrer"
                      className="w-16 h-11 rounded-xl object-cover border border-[#EAE0D5]/10"
                    />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenTrack}
                  className="rounded-2xl border border-[#EAE0D5]/12 bg-[#1B1714]/86 backdrop-blur-md hover:border-[#C9B294]/45 p-4 flex flex-col justify-between min-h-[126px] text-left cursor-pointer"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#F4EFEA]">Track PNR & Live GPS</p>
                    <p className="text-[11px] text-[#A69B8F] leading-snug">
                      View QR boarding pass and coach location
                    </p>
                  </div>
                  <div className="flex items-end justify-between pt-3">
                    <span className="w-8 h-8 rounded-full bg-[#2B241E] text-[#F4EFEA] flex items-center justify-center">
                      <Navigation className="w-3.5 h-3.5" />
                    </span>
                    <img
                      src={DUSK_HIGHWAY_IMAGE}
                      alt="Highway live route tracking"
                      referrerPolicy="no-referrer"
                      className="w-16 h-11 rounded-xl object-cover border border-[#EAE0D5]/10"
                    />
                  </div>
                </button>
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* SEARCH RESULTS SECTION */}
      {searchResults !== null && (
        <section id="search-results" className="scroll-mt-24 mx-auto max-w-7xl px-4 sm:px-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAE0D5]/10 pb-4">
            <div>
              <p className="text-xs text-[#C9B294] font-mono-tabular">
                {searchParams.date || 'All Dates'} · {searchResults.length} Sleeper Departures Found
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4EFEA]">
                {searchParams.origin || 'All Cities'} → {searchParams.destination || 'All Cities'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#A69B8F]">{t.sortBy}:</span>
              {(
                [
                  { id: 'departure', label: t.sortDeparture },
                  { id: 'arrival', label: t.sortArrival },
                  { id: 'price', label: t.sortPrice },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSearchParamsChange({ ...searchParams, sortBy: s.id });
                    onExecuteSearch({ sortBy: s.id });
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap ${
                    searchParams.sortBy === s.id
                      ? 'bg-[#C9B294] text-[#161310] font-semibold'
                      : 'border border-[#EAE0D5]/12 bg-[#1B1714] text-[#A69B8F] hover:text-[#F4EFEA]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {searching ? (
            <div className="py-12 text-center text-sm text-[#A69B8F]">
              Checking live sleeper berth inventory...
            </div>
          ) : searchResults.length === 0 ? (
            <div className="rounded-3xl border border-[#EAE0D5]/10 bg-[#1B1714] p-10 text-center space-y-3">
              <p className="text-base text-[#F4EFEA]/85">{t.noBusesFound}</p>
              <button
                type="button"
                onClick={() => {
                  onSearchParamsChange({ ...searchParams, origin: '', destination: '', date: '' });
                  onExecuteSearch({ origin: '', destination: '', date: '' });
                }}
                className="min-h-[44px] px-5 py-2 rounded-full bg-[#C9B294] text-[#161310] text-xs font-semibold cursor-pointer"
              >
                Show All Scheduled Departures
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {searchResults.map((trip) => (
                <div
                  key={trip.id}
                  className="rounded-3xl border border-[#EAE0D5]/10 bg-[#1B1714] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:border-[#C9B294]/40"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#A69B8F]">
                      <span className="font-mono-tabular text-[#C9B294] font-semibold">
                        {trip.tripCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{trip.bus.coachType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{trip.bus.registrationNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#C9B294]">GPS Live Tracking</span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#F4EFEA]">{trip.bus.name}</h3>
                    <div className="flex flex-wrap items-center gap-6 pt-1">
                      <div>
                        <p className="font-mono-tabular text-2xl font-bold text-[#F4EFEA]">
                          {trip.departureTime}
                        </p>
                        <p className="text-xs text-[#A69B8F]">{trip.route.origin}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[11px] font-mono-tabular text-[#C9B294]">
                          {formatDurationMinutes(trip.route.estimatedDurationMin)}
                        </p>
                        <div className="w-24 h-px bg-[#C9B294]/35 my-1" />
                        <p className="text-[11px] text-[#A69B8F]">
                          {trip.route.distanceKm} km
                        </p>
                      </div>
                      <div>
                        <p className="font-mono-tabular text-2xl font-bold text-[#F4EFEA]">
                          {trip.arrivalTime}
                        </p>
                        <p className="text-xs text-[#A69B8F]">{trip.route.destination}</p>
                      </div>
                    </div>
                    <p className="text-xs text-[#A69B8F] pt-1">
                      {trip.bus.amenities.join(' · ')}
                    </p>
                  </div>

                  <div className="flex sm:flex-row lg:flex-col items-center lg:items-end justify-between gap-3 border-t lg:border-t-0 lg:border-l border-[#EAE0D5]/10 pt-4 lg:pt-0 lg:pl-6 shrink-0">
                    <div className="text-left lg:text-right">
                      <p className="text-xs text-[#A69B8F]">Starting from</p>
                      <p className="font-mono-tabular text-2xl font-bold text-[#C9B294]">
                        Rs. {trip.startingFare}
                      </p>
                      <p className="font-mono-tabular text-xs text-emerald-300">
                        {trip.availableBerthCount} / {trip.totalBerthCount} {t.berthsAvailable}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTrip(trip)}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#C9B294] hover:bg-[#D8C3A6] text-[#161310] px-5 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t.selectBerths}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. SLEEPER FLEET PHOTO STRIP (Matches Screen 2 "Recent Projects" 3-Column Rounded Photo Cards) */}
      {buses.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#C9B294]">100% Dedicated Sleeper Fleet</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4EFEA]">
                {t.availableFleetTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onExecuteSearch({ origin: '', destination: '', date: '' })}
              className="text-xs font-medium text-[#A69B8F] hover:text-[#C9B294] inline-flex items-center gap-1 cursor-pointer"
            >
              See All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {buses.map((bus) => (
              <button
                key={bus.id}
                type="button"
                onClick={() => onExecuteSearch({ origin: '', destination: '', date: '' })}
                className="group relative rounded-2xl border border-[#EAE0D5]/10 bg-[#1B1714] overflow-hidden text-left cursor-pointer hover:border-[#C9B294]/45"
              >
                <div className="relative aspect-[16/10] bg-[#161310]">
                  {bus.primaryImageUrl ? (
                    <img
                      src={bus.primaryImageUrl}
                      alt={bus.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#211C18]">
                      <Bus className="w-10 h-10 text-[#C9B294]/50" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/95 via-[#12100E]/35 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 space-y-0.5">
                    <h3 className="text-base font-semibold text-[#F4EFEA] truncate">
                      {bus.name}
                    </h3>
                    <p className="text-xs text-[#C4B8AA] font-mono-tabular truncate">
                      {bus.coachType} · {bus.totalBerths} Berths · {bus.registrationNumber}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. SCREEN-3 INTERACTIVE CABIN, ROUTE & SCHEDULE EXPLORER */}
      <section id="explorer-section" className="mx-auto max-w-7xl px-4 sm:px-6">
        <div
          id="routes-section"
          className="rounded-[28px] border border-[#EAE0D5]/10 bg-[#1B1714] overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_1.1fr]"
        >
          {/* Left: Screen-3 Photo Stage with Glass Action Controls & Title Overlay */}
          <div className="relative min-h-[340px] lg:min-h-[540px] bg-[#161310] flex flex-col justify-between p-5 sm:p-7">
            {featuredGalleryItem ? (
              <img
                src={featuredGalleryItem.imageUrl}
                alt={featuredGalleryItem.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <img
                src={CABIN_IMAGE_FALLBACK}
                alt="Jay Goga Sleeper Cabin"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#161310] via-[#161310]/45 to-[#161310]/35" />

            {/* Top Circular Glass Navigation Controls (Matches Screen 3 '<' and right icons) */}
            <div className="relative z-10 flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous cabin photo"
                onClick={() => cycleGallery(-1)}
                className="w-10 h-10 rounded-full bg-[#161310]/70 border border-[#EAE0D5]/15 text-[#F4EFEA] flex items-center justify-center hover:border-[#C9B294] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next cabin photo"
                onClick={() => cycleGallery(1)}
                className="w-10 h-10 rounded-full bg-[#161310]/70 border border-[#EAE0D5]/15 text-[#F4EFEA] flex items-center justify-center hover:border-[#C9B294] cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="relative z-10 space-y-1.5 pt-28">
              <p className="text-xs text-[#C9B294] font-medium">
                {featuredRoute ? `${featuredRoute.origin} → ${featuredRoute.destination}` : 'Sleeper Interior'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4EFEA]">
                {featuredGalleryItem?.title || 'Luxury Sleeper Cabin'}
              </h2>
              <p className="text-xs sm:text-sm text-[#C4B8AA] max-w-md">
                {featuredGalleryItem?.caption ||
                  'Tailored privacy drapes, brass reading lamps, and spacious 2+1 sleeper berths.'}
              </p>
            </div>
          </div>

          {/* Right: Screen-3 Segmented Pill Tabs + 3-Col Selector + Schedule Summary */}
          <div className="p-5 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              {/* Segmented Pill Tabs (Matches Screen 3 'Lighting | Colors | Furniture | Decor') */}
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Coach details tabs">
                {(
                  [
                    { id: 'cabins', label: 'Cabins' },
                    { id: 'routes', label: 'Routes & Stops' },
                    { id: 'amenities', label: 'Amenities' },
                    { id: 'reviews', label: 'Reviews' },
                  ] as const
                ).map((tabItem) => (
                  <button
                    key={tabItem.id}
                    type="button"
                    role="tab"
                    aria-selected={explorerTab === tabItem.id}
                    onClick={() => setExplorerTab(tabItem.id)}
                    className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                      explorerTab === tabItem.id
                        ? 'bg-[#362E27] text-[#F4EFEA] border border-[#C9B294]/40'
                        : 'bg-[#12100E] text-[#A69B8F] border border-[#EAE0D5]/10 hover:text-[#F4EFEA]'
                    }`}
                  >
                    {tabItem.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: CABINS (Matches Screen 3's 3-column selector cards) */}
              {explorerTab === 'cabins' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {galleryItems.slice(0, 3).map((g, idx) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActiveGalleryIdx(idx)}
                        className={`rounded-2xl overflow-hidden text-left border cursor-pointer ${
                          activeGalleryIdx === idx
                            ? 'border-[#C9B294] ring-1 ring-[#C9B294]/40 bg-[#251F1A]'
                            : 'border-[#EAE0D5]/10 bg-[#14110F] opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="aspect-[4/3] bg-[#12100E]">
                          <img
                            src={g.imageUrl}
                            alt={g.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-2.5">
                          <p className="text-xs font-semibold text-[#F4EFEA] truncate">{g.title}</p>
                          <p className="text-[11px] text-[#A69B8F] truncate">{g.caption}</p>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Operational Pillars Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {(cms?.whyChoose || []).map((w) => (
                      <div
                        key={w.id}
                        className="rounded-2xl border border-[#EAE0D5]/10 bg-[#14110F] p-3.5 space-y-1"
                      >
                        <p className="text-[11px] font-mono-tabular text-[#C9B294]">{w.metric}</p>
                        <p className="text-xs font-semibold text-[#F4EFEA]">{w.title}</p>
                        <p className="text-[11px] text-[#A69B8F] leading-relaxed line-clamp-3">
                          {w.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: ROUTES & STOPS */}
              {explorerTab === 'routes' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {routes.map((route) => {
                      const isActive = activeRouteGuide?.id === route.id;
                      return (
                        <button
                          key={route.id}
                          type="button"
                          onClick={() => setSelectedRouteGuide(route)}
                          className={`rounded-2xl border p-3.5 text-left cursor-pointer space-y-1 ${
                            isActive
                              ? 'border-[#C9B294] bg-[#26201B]'
                              : 'border-[#EAE0D5]/10 bg-[#14110F] hover:border-[#C9B294]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#C9B294]">
                            <span>{route.code}</span>
                            <span>Rs. {route.baseFare}</span>
                          </div>
                          <div className="text-sm font-semibold text-[#F4EFEA]">
                            {getCityLabel(route, 'origin')} → {getCityLabel(route, 'destination')}
                          </div>
                          <div className="text-[11px] text-[#A69B8F]">
                            {route.distanceKm} km · {formatDurationMinutes(route.estimatedDurationMin)}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {activeRouteGuide && (
                    <div className="rounded-2xl border border-[#EAE0D5]/10 bg-[#14110F] p-4 space-y-2 max-h-[210px] overflow-y-auto">
                      <p className="text-xs font-semibold text-[#C9B294]">
                        Boarding & Drop Landmarks ({activeRouteGuide.origin} → {activeRouteGuide.destination})
                      </p>
                      {(activeRouteGuide.stops || []).map((s, idx) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-3 border-b border-[#EAE0D5]/8 pb-2 last:border-b-0 last:pb-0 text-xs"
                        >
                          <div>
                            <span className="font-medium text-[#F4EFEA]">
                              0{idx + 1}. {s.stopName}
                            </span>
                            <span className="block text-[11px] text-[#A69B8F]">{s.landmark}</span>
                          </div>
                          <span className="font-mono-tabular text-[11px] text-[#C9B294] uppercase shrink-0">
                            {s.stopType}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: AMENITIES */}
              {explorerTab === 'amenities' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(cms?.facilities || []).map((f) => (
                    <div
                      key={f.id}
                      className="rounded-2xl border border-[#EAE0D5]/10 bg-[#14110F] p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-2.5">
                        {renderFacilityIcon(f.icon)}
                        <h3 className="text-sm font-semibold text-[#F4EFEA]">{f.title}</h3>
                      </div>
                      <p className="text-xs text-[#A69B8F] leading-relaxed">{f.description}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 4: REVIEWS */}
              {explorerTab === 'reviews' && (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl border border-[#EAE0D5]/10 bg-[#14110F] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1 text-[#C9B294]">
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <Star key={i} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                        <span className="font-mono-tabular text-[#A69B8F]">{rev.route}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#F4EFEA]/90 leading-relaxed">
                        "{rev.quote}"
                      </p>
                      <p className="text-xs font-semibold text-[#C9B294]">{rev.author}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Schedule Card (Matches Screen 3 'Schedule: From 06:00 PM | Until 11:00 PM' Widget) */}
            <div className="rounded-2xl border border-[#EAE0D5]/10 bg-[#14110F] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4EFEA]">Schedule & Dispatch</span>
                <span className="text-xs font-mono-tabular text-[#C9B294]">
                  {featuredRoute ? `${featuredRoute.origin} → ${featuredRoute.destination}` : 'Daily Overnight'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto] gap-3 items-center">
                <div>
                  <span className="block text-[11px] text-[#A69B8F]">Overnight Window</span>
                  <span className="font-mono-tabular text-lg font-bold text-[#F4EFEA]">
                    09:30 PM
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#A69B8F]">Morning Arrival</span>
                  <span className="font-mono-tabular text-lg font-bold text-[#F4EFEA]">
                    06:00 AM
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    featuredRoute
                      ? triggerCorridorSearch(featuredRoute.origin, featuredRoute.destination)
                      : onExecuteSearch()
                  }
                  className="col-span-2 sm:col-span-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-full bg-[#C9B294] hover:bg-[#D8C3A6] text-[#161310] px-5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Check Berths
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SUPPORT & TERMINALS */}
      <section id="contact-section" className="mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-3xl border border-[#EAE0D5]/10 bg-[#1B1714] p-6 space-y-4">
          <p className="text-xs text-[#C9B294] font-medium">Customer Support</p>
          <h2 className="font-display text-2xl font-bold text-[#F4EFEA]">{t.contactTitle}</h2>
          <div className="space-y-2.5 text-sm text-[#C4B8AA]">
            <p>
              <span className="text-[#A69B8F]">Reservation Desk:</span>{' '}
              <span className="font-mono-tabular text-[#F4EFEA]">
                {settings?.phonePrimary || 'Configure in Admin → Settings & Security'}
              </span>
            </p>
            <p>
              <span className="text-[#A69B8F]">WhatsApp Helpline:</span>{' '}
              <span className="font-mono-tabular text-[#F4EFEA]">
                {settings?.whatsappNumber || 'Configure in Admin → Settings & Security'}
              </span>
            </p>
            <p>
              <span className="text-[#A69B8F]">Email:</span>{' '}
              <span className="text-[#F4EFEA]">
                {settings?.email || 'Configure in Admin → Settings & Security'}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C9B294]" />
              <span>
                {settings?.supportTimings || 'Configure support hours in Admin → Settings & Security'}
              </span>
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-[#EAE0D5]/10 bg-[#1B1714] p-6 space-y-4">
          <p className="text-xs text-[#C9B294] font-medium">Terminals</p>
          <h2 className="font-display text-2xl font-bold text-[#F4EFEA]">{t.officesTitle}</h2>
          {settings?.officeLocations && settings.officeLocations.length > 0 ? (
            <div className="divide-y divide-[#EAE0D5]/10">
              {settings.officeLocations.map((loc) => (
                <div key={loc.id} className="py-3 first:pt-0 last:pb-0 text-sm">
                  <div className="font-semibold text-[#F4EFEA] flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#C9B294]" />
                    {loc.title} ({loc.city})
                  </div>
                  <p className="text-xs text-[#A69B8F] mt-0.5">{loc.address}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#A69B8F]">
              Office addresses and counter map links can be added and updated anytime in Admin → Settings & Security.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
