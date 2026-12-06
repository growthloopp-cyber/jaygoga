import { useEffect, useState } from 'react';
import { Bus, LogOut, Navigation, Shield, Ticket, User } from 'lucide-react';
import type {
  BusSummary,
  CompanySettings,
  SessionActor,
  TicketBundle,
  TravelRoute,
  TripSearchItem,
} from './types/travel';
import { TRANSLATIONS, type Language } from './i18n/translations';
import { PublicHome } from './components/PublicHome';
import { BookingWorkspace } from './components/BookingWorkspace';
import { TicketModal } from './components/TicketModal';
import { AuthModal } from './components/AuthModal';
import { CounterDesk } from './components/CounterDesk';
import { AdminDashboard } from './components/AdminDashboard';
import { CustomerAccountView } from './components/CustomerAccountView';

type AppView = 'home' | 'booking' | 'track' | 'counter' | 'admin';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [language, setLanguage] = useState<Language>('en');

  // Bootstrap data
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [routes, setRoutes] = useState<TravelRoute[]>([]);
  const [buses, setBuses] = useState<BusSummary[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [razorpayKeyId, setRazorpayKeyId] = useState('');

  // Search state
  const [searchParams, setSearchParams] = useState({
    origin: 'Ahmedabad',
    destination: 'Surat',
    date: new Date().toISOString().slice(0, 10),
    sortBy: 'departure',
  });
  const [searchResults, setSearchResults] = useState<TripSearchItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [activeTrip, setActiveTrip] = useState<TripSearchItem | null>(null);

  // Session token kept strictly in React memory (never localStorage)
  const [sessionToken] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess_${Date.now()}_${Math.random().toString(36).slice(2)}`
  );
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [actor, setActor] = useState<SessionActor | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'customer' | 'staff' | 'admin'>('customer');
  const [activeTicket, setActiveTicket] = useState<TicketBundle | null>(null);

  const t = TRANSLATIONS[language];

  const loadBootstrap = async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) return;
      const data = await res.json();
      setSettings(data.settings || null);
      setRoutes(data.routes || []);
      setBuses(data.buses || []);
      setCities(data.cities || []);
      setRazorpayConfigured(Boolean(data.razorpayConfigured));
      setRazorpayKeyId(data.razorpayKeyId || '');
    } catch {
      // ignore transient startup
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, []);

  const executeSearch = async (override?: {
    origin?: string;
    destination?: string;
    date?: string;
    sortBy?: string;
  }) => {
    const merged = { ...searchParams, ...(override || {}) };
    setSearching(true);
    setView('home');
    try {
      const params = new URLSearchParams();
      if (merged.origin) params.set('origin', merged.origin);
      if (merged.destination) params.set('destination', merged.destination);
      if (merged.date) params.set('date', merged.date);
      params.set('sortBy', merged.sortBy);
      const res = await fetch(`/api/trips/search?${params.toString()}`);
      const data = await res.json();
      setSearchResults(data.trips || []);
      setTimeout(() => {
        document.getElementById('search-results')?.scrollIntoView({ behavior: 'auto' });
      }, 60);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectTrip = (trip: TripSearchItem) => {
    setActiveTrip(trip);
    setView('booking');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenAuth = (tab: 'customer' | 'staff' | 'admin' = 'customer') => {
    setAuthInitialTab(tab);
    setAuthModalOpen(true);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setActor(null);
    if (view === 'admin' || view === 'counter') {
      setView('home');
    }
  };

  const navigateView = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#12100E] text-[#F4EFEA] overflow-x-hidden">
      {/* 1. TOP NAVIGATION BAR (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-40 border-b border-[#EAE0D5]/10 bg-[#12100E]/95">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateView('home')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F4EFEA] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings?.companyName || 'Jay Goga Travels'}
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A69B8F]">
            <button
              type="button"
              onClick={() => navigateView('home')}
              className={`hover:text-[#F4EFEA] whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'home' || view === 'booking' ? 'text-[#C9B294] font-semibold' : ''
              }`}
            >
              {t.navBookBus}
            </button>
            <a
              href="#routes-section"
              onClick={() => setView('home')}
              className="hover:text-[#F4EFEA] whitespace-nowrap shrink-0"
            >
              {t.navRoutes}
            </a>
            <button
              type="button"
              onClick={() => navigateView('track')}
              className={`hover:text-[#F4EFEA] whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'track' ? 'text-[#C9B294] font-semibold' : ''
              }`}
            >
              {t.navTrackPnr}
            </button>
            <button
              type="button"
              onClick={() => navigateView('counter')}
              className={`hover:text-[#F4EFEA] whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'counter' ? 'text-[#C9B294] font-semibold' : ''
              }`}
            >
              {t.navCounter}
            </button>
            <button
              type="button"
              onClick={() => navigateView('admin')}
              className={`hover:text-[#F4EFEA] whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'admin' ? 'text-[#C9B294] font-semibold' : ''
              }`}
            >
              {t.navAdmin}
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
            {actor ? (
              <div className="flex items-center gap-1 sm:gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => navigateView('track')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C9B294]/35 bg-[#1B1714] px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-[#F4EFEA] hover:border-[#C9B294] whitespace-nowrap shrink-0 cursor-pointer max-w-[145px] sm:max-w-none"
                >
                  <User className="w-3.5 h-3.5 text-[#C9B294] shrink-0" />
                  <span className="truncate">{actor.fullName || t.myAccount}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="p-1.5 sm:p-2 rounded-full text-[#A69B8F] hover:text-[#F4EFEA] shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenAuth('customer')}
                className="rounded-full bg-[#C9B294] text-[#161310] px-4 sm:px-5 py-2 text-xs font-semibold hover:bg-[#D8C3A6] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="flex-1">
        {view === 'home' && (
          <PublicHome
            settings={settings}
            routes={routes}
            buses={buses}
            cities={cities}
            language={language}
            onChangeLanguage={setLanguage}
            t={t}
            searchResults={searchResults}
            searching={searching}
            searchParams={searchParams}
            onSearchParamsChange={setSearchParams}
            onExecuteSearch={executeSearch}
            onSelectTrip={handleSelectTrip}
            onOpenTrack={() => navigateView('track')}
          />
        )}

        {view === 'booking' && activeTrip && (
          <BookingWorkspace
            trip={activeTrip}
            sessionToken={sessionToken}
            authToken={authToken}
            actor={actor}
            razorpayConfigured={razorpayConfigured}
            razorpayKeyId={razorpayKeyId}
            t={t}
            onBack={() => setView('home')}
            onBookingConfirmed={(ticket) => {
              setActiveTicket(ticket);
              setView('track');
            }}
          />
        )}

        {view === 'track' && (
          <CustomerAccountView
            authToken={authToken}
            actor={actor}
            onOpenAuth={() => handleOpenAuth('customer')}
            onViewTicket={(ticket) => setActiveTicket(ticket)}
          />
        )}

        {view === 'counter' && (
          <CounterDesk
            authToken={authToken}
            actor={actor}
            routes={routes}
            onOpenAuth={() => handleOpenAuth('staff')}
            onViewTicket={(ticket) => setActiveTicket(ticket)}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            authToken={authToken}
            actor={actor}
            settings={settings}
            onOpenAuth={() => handleOpenAuth('admin')}
            onAuthenticated={(token, nextActor) => {
              setAuthToken(token);
              setActor(nextActor);
            }}
            onLogout={handleLogout}
            onViewTicket={(ticket) => setActiveTicket(ticket)}
            onSettingsUpdated={loadBootstrap}
          />
        )}
      </main>

      {/* QUIET FOOTER */}
      <footer className="border-t border-[#EAE0D5]/10 bg-[#0E0C0A] text-xs text-[#A69B8F] pb-24 md:pb-0">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <p className="font-display text-lg font-bold text-[#F4EFEA]">
              {settings?.companyName || 'Jay Goga Travels'}
            </p>
            <p className="leading-relaxed">
              {settings?.tagline || 'Luxury Sleeper Coach Reservations Across Gujarat'}
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#F4EFEA]">Policies & Boarding</p>
            <p className="leading-relaxed">
              {settings?.cmsContent?.cancellationPolicy}
            </p>
            <p className="leading-relaxed">{settings?.cmsContent?.luggagePolicy}</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#F4EFEA]">Navigation & Links</p>
            <div className="flex flex-wrap gap-4">
              <button type="button" onClick={() => navigateView('home')} className="hover:text-[#C9B294] cursor-pointer">
                Book Sleeper Bus
              </button>
              <button type="button" onClick={() => navigateView('track')} className="hover:text-[#C9B294] cursor-pointer">
                Track PNR
              </button>
              <button type="button" onClick={() => navigateView('counter')} className="hover:text-[#C9B294] cursor-pointer">
                Counter Portal
              </button>
              <button type="button" onClick={() => navigateView('admin')} className="hover:text-[#C9B294] cursor-pointer">
                Admin Dashboard
              </button>
            </div>
            <p className="pt-2 text-[11px] text-[#A69B8F]/70">
              © {new Date().getFullYear()} {settings?.companyName || 'Jay Goga Travels'}. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* FLOATING PILL BOTTOM DOCK FOR MOBILE (<=15% viewport height cap) */}
      <nav
        aria-label="Mobile navigation"
        data-testid="mobile-thumb-dock"
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 h-14 rounded-full mobile-thumb-dock border border-[#EAE0D5]/12 grid grid-cols-4 items-center px-1.5 gap-1"
      >
        <button
          type="button"
          onClick={() => navigateView('home')}
          className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-full text-[11px] font-medium cursor-pointer ${
            view === 'home' || view === 'booking'
              ? 'bg-[#362E27] text-[#F4EFEA]'
              : 'text-[#A69B8F]'
          }`}
        >
          <Bus className="w-4 h-4 shrink-0" />
          <span>Home</span>
        </button>
        <button
          type="button"
          onClick={() => navigateView('track')}
          className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-full text-[11px] font-medium cursor-pointer ${
            view === 'track' ? 'bg-[#362E27] text-[#F4EFEA]' : 'text-[#A69B8F]'
          }`}
        >
          <Navigation className="w-4 h-4 shrink-0" />
          <span>Track</span>
        </button>
        <button
          type="button"
          onClick={() => navigateView('counter')}
          className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-full text-[11px] font-medium cursor-pointer ${
            view === 'counter' ? 'bg-[#362E27] text-[#F4EFEA]' : 'text-[#A69B8F]'
          }`}
        >
          <Ticket className="w-4 h-4 shrink-0" />
          <span>Counter</span>
        </button>
        <button
          type="button"
          onClick={() => navigateView('admin')}
          className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-full text-[11px] font-medium cursor-pointer ${
            view === 'admin' ? 'bg-[#362E27] text-[#F4EFEA]' : 'text-[#A69B8F]'
          }`}
        >
          <Shield className="w-4 h-4 shrink-0" />
          <span>Admin</span>
        </button>
      </nav>

      <TicketModal ticket={activeTicket} onClose={() => setActiveTicket(null)} />

      <AuthModal
        open={authModalOpen}
        initialTab={authInitialTab}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(token, nextActor) => {
          setAuthToken(token);
          setActor(nextActor);
        }}
      />
    </div>
  );
}
