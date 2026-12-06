import { useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  Bus,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Tag,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import type { CompanySettings, SessionActor, TicketBundle } from '../types/travel';
import { buildCsvDocument } from '../utils/bookingRules';
import { downloadAdminReportPdf } from '../utils/ticketPdf';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'trips'
  | 'buses'
  | 'berths'
  | 'routes'
  | 'payments'
  | 'refunds'
  | 'coupons'
  | 'reports'
  | 'counters'
  | 'customers'
  | 'cms'
  | 'audit';

interface AdminDashboardProps {
  authToken: string | null;
  actor: SessionActor | null;
  settings: CompanySettings | null;
  onOpenAuth: () => void;
  onAuthenticated: (token: string, actor: SessionActor) => void;
  onLogout: () => void;
  onViewTicket: (ticket: TicketBundle) => void;
  onSettingsUpdated: () => void;
}

const INPUT_CLS =
  'w-full rounded-xl border border-[#EAE0D5]/12 bg-[#12100E] px-3 py-1.5 text-xs text-[#F4EFEA] placeholder:text-[#A69B8F]/55 focus:border-[#C9B294] focus:outline-none';
const LABEL_CLS = 'block text-[11px] font-medium text-[#A69B8F] mb-1';
const CARD_CLS = 'rounded-2xl border border-[#EAE0D5]/10 bg-[#1B1714]';

export function AdminDashboard({
  authToken,
  actor,
  settings,
  onOpenAuth,
  onAuthenticated,
  onLogout,
  onViewTicket,
  onSettingsUpdated,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Built-in Admin Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Data slices
  const [overview, setOverview] = useState<{
    kpis: Record<string, number>;
    recentBookings?: Array<{
      id: number;
      pnr: string;
      customerName: string;
      customerPhone: string;
      routeName: string;
      journeyDate: string;
      bookingChannel: string;
      totalAmount: number;
      status: string;
    }>;
    reports: {
      routeStats: Array<{ routeCode: string; routeName: string; bookingsCount: number; revenue: number }>;
      busStats: Array<{
        busName: string;
        registrationNumber: string;
        totalBerths: number;
        bookedBerths: number;
        occupancyPct: number;
      }>;
      counterStats: Array<{ counterCode: string; counterName: string; bookingsCount: number; revenue: number }>;
    };
  } | null>(null);
  const [buses, setBuses] = useState<Array<Record<string, unknown>>>([]);
  const [layouts, setLayouts] = useState<Array<Record<string, unknown>>>([]);
  const [routesList, setRoutesList] = useState<Array<Record<string, unknown>>>([]);
  const [tripsList, setTripsList] = useState<Array<Record<string, unknown>>>([]);
  const [bookingsList, setBookingsList] = useState<TicketBundle[]>([]);
  const [paymentsList, setPaymentsList] = useState<Array<Record<string, unknown>>>([]);
  const [refundsList, setRefundsList] = useState<Array<Record<string, unknown>>>([]);
  const [couponsList, setCouponsList] = useState<Array<Record<string, unknown>>>([]);
  const [countersList, setCountersList] = useState<Array<Record<string, unknown>>>([]);
  const [staffList, setStaffList] = useState<Array<Record<string, unknown>>>([]);
  const [customersList, setCustomersList] = useState<Array<Record<string, unknown>>>([]);
  const [auditList, setAuditList] = useState<Array<Record<string, unknown>>>([]);

  // Quick creation & filter states
  const [busForm, setBusForm] = useState({
    name: '',
    registrationNumber: '',
    isAc: true,
    layoutId: '',
    amenities: 'AC, Charging Point, Reading Lamp, Blanket',
  });
  const [layoutForm, setLayoutForm] = useState({
    name: '',
    code: '',
    lowerRows: '5',
    upperRows: '5',
    description: '',
  });
  const [routeForm, setRouteForm] = useState({
    code: '',
    origin: '',
    destination: '',
    distanceKm: '250',
    estimatedDurationMin: '330',
    baseFare: '850',
    pickupStop: '',
    dropStop: '',
  });
  const [tripForm, setTripForm] = useState({
    tripCode: '',
    busId: '',
    routeId: '',
    journeyDate: new Date().toISOString().slice(0, 10),
    departureTime: '22:00',
    arrivalTime: '04:30',
    baseFare: '850',
  });
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'flat',
    discountValue: '100',
    minAmount: '700',
  });
  const [counterForm, setCounterForm] = useState({
    code: '',
    name: '',
    city: '',
    address: '',
    phone: '',
  });
  const [staffForm, setStaffForm] = useState({
    staffCode: '',
    name: '',
    counterId: '',
    email: '',
    phone: '',
    role: 'counter_staff',
    passcode: '',
  });
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [customerSearch, setCustomerSearch] = useState('');

  // Settings & Password Reset
  const [cmsDraft, setCmsDraft] = useState<CompanySettings | null>(settings);
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    setCmsDraft(settings);
  }, [settings]);

  const isAdmin = Boolean(authToken && actor?.role === 'admin');

  const apiFetch = async (url: string, options: RequestInit = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  };

  const loadTab = async (targetTab: AdminTab) => {
    if (!isAdmin) return;
    setError('');
    setLoading(true);
    try {
      if (targetTab === 'overview' || targetTab === 'reports') {
        const d = await apiFetch('/api/admin/overview');
        setOverview(d);
      }
      if (targetTab === 'buses' || targetTab === 'trips') {
        const d = await apiFetch('/api/admin/buses');
        setBuses(d.buses || []);
        setLayouts(d.layouts || []);
        if (d.layouts?.[0] && !busForm.layoutId) {
          setBusForm((p) => ({ ...p, layoutId: String(d.layouts[0].id) }));
        }
        if (d.buses?.[0] && !tripForm.busId) {
          setTripForm((p) => ({ ...p, busId: String(d.buses[0].id) }));
        }
      }
      if (targetTab === 'berths') {
        const d = await apiFetch('/api/admin/berth-layouts');
        setLayouts(d.layouts || []);
      }
      if (targetTab === 'routes' || targetTab === 'trips') {
        const d = await apiFetch('/api/admin/routes');
        setRoutesList(d.routes || []);
        if (d.routes?.[0] && !tripForm.routeId) {
          setTripForm((p) => ({ ...p, routeId: String(d.routes[0].id) }));
        }
      }
      if (targetTab === 'trips') {
        const d = await apiFetch('/api/admin/trips');
        setTripsList(d.trips || []);
      }
      if (targetTab === 'bookings') {
        const d = await apiFetch('/api/admin/bookings');
        setBookingsList(d.bookings || []);
      }
      if (targetTab === 'payments') {
        const d = await apiFetch('/api/admin/payments');
        setPaymentsList(d.payments || []);
      }
      if (targetTab === 'refunds') {
        const d = await apiFetch('/api/admin/refunds');
        setRefundsList(d.refunds || []);
      }
      if (targetTab === 'coupons') {
        const d = await apiFetch('/api/admin/coupons');
        setCouponsList(d.coupons || []);
      }
      if (targetTab === 'counters') {
        const d = await apiFetch('/api/admin/counters-staff');
        setCountersList(d.counters || []);
        setStaffList(d.staff || []);
      }
      if (targetTab === 'customers') {
        const d = await apiFetch('/api/admin/customers');
        setCustomersList(d.customers || []);
      }
      if (targetTab === 'audit') {
        const d = await apiFetch('/api/admin/audit-logs');
        setAuditList(d.logs || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTab(tab);
  }, [tab, isAdmin]);

  const handleDirectAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError('');
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid admin username or password');
      onAuthenticated(data.token, data.actor);
      setLoginPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoginBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-3xl border border-[#C9B294]/25 bg-[#1B1714] p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#C9B294]/15 border border-[#C9B294]/30 flex items-center justify-center text-[#C9B294]">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#F4EFEA]">Admin Panel Sign In</h2>
              <p className="text-xs text-[#A69B8F]">
                Enter administrator credentials to access fleet & operations
              </p>
            </div>
          </div>

          {actor && actor.role !== 'admin' && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
              Currently signed in as <strong>{actor.email || actor.phone || actor.fullName}</strong> ({actor.role}). Sign in with admin credentials below to switch.
            </div>
          )}

          {loginError && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
              {loginError}
            </div>
          )}

          <form onSubmit={handleDirectAdminLogin} className="space-y-3.5">
            <div>
              <label htmlFor="admin-login-user" className={LABEL_CLS}>
                Username / Email
              </label>
              <input
                id="admin-login-user"
                type="text"
                required
                autoComplete="username"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="admin@jaygoga.com"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="admin-login-pass" className={LABEL_CLS}>
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-login-pass"
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
                  className={`${INPUT_CLS} pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A69B8F] hover:text-[#F4EFEA] cursor-pointer"
                >
                  {showLoginPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#C9B294] text-[#161310] py-2.5 text-xs font-semibold hover:bg-[#D8C3A6] cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              {loginBusy ? 'Signing In...' : 'Sign In to Admin Panel'}
            </button>
          </form>

          <div className="pt-2 border-t border-[#EAE0D5]/10 flex items-center justify-between text-[11px] text-[#A69B8F]">
            <span>Authorized Google admin?</span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="text-[#C9B294] hover:underline cursor-pointer"
            >
              Open Sign-In Options
            </button>
          </div>
        </div>
      </section>
    );
  }

  const navGroups: Array<{
    group: string;
    items: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      group: 'Operations',
      items: [
        { id: 'overview', label: 'Overview', icon: BarChart3 },
        { id: 'bookings', label: 'Bookings', icon: Ticket },
        { id: 'trips', label: 'Schedules & Fares', icon: CalendarClock },
      ],
    },
    {
      group: 'Fleet & Network',
      items: [
        { id: 'buses', label: 'Sleeper Fleet', icon: Bus },
        { id: 'berths', label: 'Berth Layouts', icon: Layers },
        { id: 'routes', label: 'Routes & Stops', icon: MapPin },
      ],
    },
    {
      group: 'Finance',
      items: [
        { id: 'payments', label: 'Payments', icon: CreditCard },
        { id: 'refunds', label: 'Refunds', icon: RefreshCw },
        { id: 'coupons', label: 'Coupons', icon: Tag },
        { id: 'reports', label: 'Reports & Export', icon: FileSpreadsheet },
      ],
    },
    {
      group: 'Organization',
      items: [
        { id: 'counters', label: 'Counters & Staff', icon: Building2 },
        { id: 'customers', label: 'Customers', icon: Users },
        { id: 'cms', label: 'Settings & Security', icon: Globe },
        { id: 'audit', label: 'Audit Logs', icon: ScrollText },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const activeNavItem = allNavItems.find((i) => i.id === tab);

  const triggerCsvDownload = (filename: string, headers: string[], rows: unknown[][]) => {
    const csv = buildCsvDocument(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateBus = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      await apiFetch('/api/admin/buses', {
        method: 'POST',
        body: JSON.stringify({
          ...busForm,
          coachType: busForm.isAc ? 'AC Sleeper' : 'Non-AC Sleeper',
          amenities: busForm.amenities
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setNotice('Sleeper coach added to fleet.');
      setBusForm((p) => ({ ...p, name: '', registrationNumber: '' }));
      await loadTab('buses');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add bus');
    }
  };

  const handleUpdateBusStatus = async (b: Record<string, unknown>, status: string) => {
    try {
      await apiFetch(`/api/admin/buses/${b.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: b.name,
          registrationNumber: b.registrationNumber,
          coachType: b.coachType,
          isAc: b.isAc,
          amenities: b.amenities,
          status,
          primaryImageUrl: b.primaryImageUrl,
        }),
      });
      setNotice(`Updated ${String(b.name)} status to ${status}.`);
      await loadTab('buses');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update bus');
    }
  };

  const handleCreateLayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/berth-layouts', {
        method: 'POST',
        body: JSON.stringify(layoutForm),
      });
      setNotice('Berth layout created.');
      setLayoutForm({ name: '', code: '', lowerRows: '5', upperRows: '5', description: '' });
      await loadTab('berths');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create layout');
    }
  };

  const handleUpdateBerthTemplate = async (b: Record<string, unknown>) => {
    try {
      await apiFetch(`/api/admin/berths/${b.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          berthNumber: b.berthNumber,
          baseFareMultiplier: b.baseFareMultiplier,
          specialFareOverride: b.specialFareOverride,
          ladiesReserved: !b.ladiesReserved,
          isDisabled: b.isDisabled,
        }),
      });
      setNotice(`Updated berth ${String(b.berthNumber)} configuration.`);
      await loadTab('berths');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update berth');
    }
  };

  const handleToggleBerthDisabled = async (b: Record<string, unknown>) => {
    try {
      await apiFetch(`/api/admin/berths/${b.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          berthNumber: b.berthNumber,
          baseFareMultiplier: b.baseFareMultiplier,
          specialFareOverride: b.specialFareOverride,
          ladiesReserved: b.ladiesReserved,
          isDisabled: !b.isDisabled,
        }),
      });
      await loadTab('berths');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle berth status');
    }
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const stops = [];
      if (routeForm.pickupStop) {
        stops.push({
          stopName: routeForm.pickupStop,
          stopType: 'pickup',
          city: routeForm.origin,
          offsetMinutes: 0,
        });
      }
      if (routeForm.dropStop) {
        stops.push({
          stopName: routeForm.dropStop,
          stopType: 'drop',
          city: routeForm.destination,
          offsetMinutes: Number(routeForm.estimatedDurationMin),
        });
      }
      await apiFetch('/api/admin/routes', {
        method: 'POST',
        body: JSON.stringify({ ...routeForm, isPopular: true, stops }),
      });
      setNotice('New sleeper route and stops saved.');
      setRouteForm({
        code: '',
        origin: '',
        destination: '',
        distanceKm: '250',
        estimatedDurationMin: '330',
        baseFare: '850',
        pickupStop: '',
        dropStop: '',
      });
      await loadTab('routes');
      onSettingsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create route');
    }
  };

  const handleToggleRouteActive = async (r: Record<string, unknown>) => {
    try {
      await apiFetch(`/api/admin/routes/${r.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          origin: r.origin,
          destination: r.destination,
          distanceKm: r.distanceKm,
          estimatedDurationMin: r.estimatedDurationMin,
          baseFare: r.baseFare,
          isPopular: r.isPopular,
          isActive: !r.isActive,
          description: r.description,
        }),
      });
      setNotice(`Route ${String(r.code)} updated.`);
      await loadTab('routes');
      onSettingsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update route');
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/trips', {
        method: 'POST',
        body: JSON.stringify(tripForm),
      });
      setNotice('Scheduled new departure with real-time berth inventory.');
      setTripForm((p) => ({ ...p, tripCode: '' }));
      await loadTab('trips');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule trip');
    }
  };

  const handleUpdateTripStatus = async (t: Record<string, unknown>, status: string) => {
    try {
      await apiFetch(`/api/admin/trips/${t.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status,
          baseFare: t.baseFare,
          departureTime: t.departureTime,
          arrivalTime: t.arrivalTime,
        }),
      });
      setNotice(`Trip ${String(t.tripCode)} marked as ${status}.`);
      await loadTab('trips');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update trip');
    }
  };

  const handleCancelBooking = async (b: TicketBundle) => {
    try {
      await apiFetch(`/api/bookings/${b.booking.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by administrator' }),
      });
      setNotice(`Booking ${b.booking.pnr} cancelled.`);
      await loadTab('bookings');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel booking');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmsDraft) return;
    setNotice('');
    setError('');
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(cmsDraft),
      });
      setNotice('Company settings and website content saved.');
      onSettingsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    setError('');
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    try {
      await apiFetch('/api/admin/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword,
        }),
      });
      setNotice('Admin password updated successfully.');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password');
    }
  };

  const filteredBookings = bookingsList.filter((b) => {
    if (bookingStatusFilter !== 'all' && b.booking.status !== bookingStatusFilter) {
      return false;
    }
    if (!bookingSearch.trim()) return true;
    const q = bookingSearch.toLowerCase();
    return (
      b.booking.pnr.toLowerCase().includes(q) ||
      b.booking.customerPhone.includes(q) ||
      b.booking.customerName.toLowerCase().includes(q)
    );
  });

  const filteredCustomers = customersList.filter((c) => {
    if (!customerSearch.trim()) return true;
    const q = customerSearch.toLowerCase();
    return (
      String(c.fullName || '').toLowerCase().includes(q) ||
      String(c.email || '').toLowerCase().includes(q) ||
      String(c.phone || '').includes(q)
    );
  });

  const statusBadgeCls = (status: string) => {
    const s = status.toLowerCase();
    if (s === 'confirmed' || s === 'active' || s === 'captured' || s === 'processed' || s === 'completed') {
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    }
    if (s === 'pending' || s === 'refund_pending' || s === 'created' || s === 'scheduled' || s === 'boarding') {
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    }
    if (s === 'cancelled' || s === 'failed' || s === 'rejected' || s === 'inactive') {
      return 'bg-red-500/15 text-red-300 border-red-500/30';
    }
    return 'bg-white/10 text-[#FAF7F0]/75 border-white/15';
  };

  return (
    <section className="mx-auto max-w-[1440px] px-3 sm:px-5 py-5 text-xs">
      {/* Compact Admin Workspace Header */}
      <div className="mb-4 rounded-2xl border border-[#EAE0D5]/10 bg-[#1B1714] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#C9B294]/15 border border-[#C9B294]/30 flex items-center justify-center text-[#C9B294]">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-[#F4EFEA]">
                {activeNavItem?.label || 'Admin Panel'}
              </h1>
              <span className="rounded-full bg-[#C9B294]/15 border border-[#C9B294]/30 px-2 py-0.5 text-[10px] font-medium text-[#C9B294]">
                Admin
              </span>
            </div>
            <p className="text-[11px] text-[#A69B8F]">
              Signed in as {actor?.email || actor?.fullName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadTab(tab)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE0D5]/15 bg-[#12100E] px-3.5 py-1.5 text-xs text-[#F4EFEA] hover:border-[#C9B294]/60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'opacity-50' : ''}`} />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-950/30 px-3.5 py-1.5 text-xs text-red-200 hover:bg-red-950/60 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Quick Tab Strip */}
      <div className="lg:hidden mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {allNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setNotice('');
                setError('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer border ${
                tab === item.id
                  ? 'bg-[#C9B294] text-[#161310] border-[#C9B294] font-semibold'
                  : 'bg-[#1B1714] text-[#A69B8F] border-[#EAE0D5]/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-5 items-start">
        {/* Desktop Grouped Sidebar */}
        <aside className="hidden lg:block rounded-2xl border border-[#EAE0D5]/10 bg-[#1B1714] p-2.5 space-y-3 sticky top-20">
          {navGroups.map((group) => (
            <div key={group.group} className="space-y-0.5">
              <p className="px-2.5 py-1 text-[10px] font-semibold text-[#A69B8F]/70">
                {group.group}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setNotice('');
                      setError('');
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#C9B294] text-[#161310] font-semibold'
                        : 'text-[#A69B8F] hover:bg-white/5 hover:text-[#F4EFEA]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* Main Content */}
        <div className="space-y-4 min-w-0">
          {notice && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice('')}
                className="text-emerald-200/70 hover:text-white cursor-pointer"
              >
                ×
              </button>
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200 flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-red-200/70 hover:text-white cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: 'Total Revenue', val: `Rs. ${overview.kpis.totalRevenue}`, accent: true },
                  { label: 'Total Bookings', val: overview.kpis.totalBookings },
                  { label: "Today's Bookings", val: overview.kpis.todaysBookings },
                  { label: 'Upcoming Trips', val: overview.kpis.upcomingJourneys },
                  { label: 'Occupancy Rate', val: `${overview.kpis.occupancyRate}%` },
                  { label: 'Online Collections', val: `Rs. ${overview.kpis.onlineCollections}` },
                  { label: 'Cash Collections', val: `Rs. ${overview.kpis.cashCollections}` },
                  { label: 'Counter Collections', val: `Rs. ${overview.kpis.counterCollections}` },
                  { label: 'Cancelled Bookings', val: overview.kpis.cancelledBookings },
                  { label: 'Pending Refunds', val: overview.kpis.pendingRefundsCount ?? 0 },
                ].map((k) => (
                  <div
                    key={k.label}
                    className={`${CARD_CLS} p-3.5 space-y-1`}
                  >
                    <p className="text-[11px] text-[#FAF7F0]/55">{k.label}</p>
                    <p
                      className={`font-mono-tabular text-base font-bold ${
                        k.accent ? 'text-[#D4AF37]' : 'text-[#FAF7F0]'
                      }`}
                    >
                      {k.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className={`lg:col-span-2 ${CARD_CLS} p-4 space-y-3`}>
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#FAF7F0]">Recent Reservations</h2>
                    <button
                      type="button"
                      onClick={() => setTab('bookings')}
                      className="text-xs text-[#D4AF37] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  {overview.recentBookings && overview.recentBookings.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="border-b border-white/10 text-[11px] text-[#FAF7F0]/55">
                          <tr>
                            <th className="py-2 pr-3 font-medium">PNR</th>
                            <th className="py-2 pr-3 font-medium">Passenger</th>
                            <th className="py-2 pr-3 font-medium">Route</th>
                            <th className="py-2 pr-3 font-medium">Channel</th>
                            <th className="py-2 pr-3 text-right font-medium">Amount</th>
                            <th className="py-2 text-right font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {overview.recentBookings.map((rb) => (
                            <tr key={rb.id}>
                              <td className="py-2 pr-3 font-mono-tabular font-semibold text-[#D4AF37]">
                                {rb.pnr}
                              </td>
                              <td className="py-2 pr-3">
                                <div className="text-[#FAF7F0]">{rb.customerName}</div>
                                <div className="text-[11px] text-[#FAF7F0]/50 font-mono-tabular">
                                  {rb.customerPhone}
                                </div>
                              </td>
                              <td className="py-2 pr-3 text-[#FAF7F0]/75">
                                {rb.routeName} ({rb.journeyDate})
                              </td>
                              <td className="py-2 pr-3 capitalize">{rb.bookingChannel}</td>
                              <td className="py-2 pr-3 text-right font-mono-tabular">
                                Rs. {rb.totalAmount}
                              </td>
                              <td className="py-2 text-right">
                                <span
                                  className={`inline-block rounded border px-1.5 py-0.5 text-[10px] capitalize ${statusBadgeCls(
                                    rb.status
                                  )}`}
                                >
                                  {rb.status.replace('_', ' ')}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-[#FAF7F0]/55 py-4">No reservations recorded yet.</p>
                  )}
                </div>

                <div className={`${CARD_CLS} p-4 space-y-3`}>
                  <h2 className="text-sm font-semibold text-[#FAF7F0]">Corridor Revenue</h2>
                  <div className="space-y-2.5">
                    {overview.reports.routeStats.map((r) => (
                      <div
                        key={r.routeCode}
                        className="flex items-center justify-between border-b border-white/10 pb-2 text-xs"
                      >
                        <div>
                          <p className="font-medium text-[#FAF7F0]">{r.routeName}</p>
                          <p className="text-[11px] text-[#FAF7F0]/50">
                            {r.bookingsCount} confirmed bookings
                          </p>
                        </div>
                        <span className="font-mono-tabular font-semibold text-[#D4AF37]">
                          Rs. {r.revenue}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* BOOKINGS MANAGEMENT */}
          {tab === 'bookings' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-[#FAF7F0]/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search PNR, mobile, passenger..."
                      value={bookingSearch}
                      onChange={(e) => setBookingSearch(e.target.value)}
                      className={`${INPUT_CLS} pl-8`}
                    />
                  </div>
                  <select
                    value={bookingStatusFilter}
                    onChange={(e) => setBookingStatusFilter(e.target.value)}
                    className="rounded-lg border border-white/15 bg-[#121217] px-2.5 py-1.5 text-xs text-[#FAF7F0]"
                  >
                    <option value="all">All Statuses</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="refund_pending">Refund Pending</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerCsvDownload(
                      'jay-goga-bookings.csv',
                      ['PNR', 'Customer', 'Phone', 'Route', 'Date', 'Channel', 'Total', 'Status'],
                      filteredBookings.map((b) => [
                        b.booking.pnr,
                        b.booking.customerName,
                        b.booking.customerPhone,
                        `${b.route.origin} -> ${b.route.destination}`,
                        b.trip.journeyDate,
                        b.booking.bookingChannel,
                        b.booking.totalAmount,
                        b.booking.status,
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 px-3 py-1.5 text-xs text-[#D4AF37] hover:bg-[#D4AF37]/10 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>

              <div className={`overflow-x-auto ${CARD_CLS}`}>
                <table className="w-full text-xs text-left">
                  <thead className="bg-white/5 text-[11px] text-[#FAF7F0]/60">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">PNR</th>
                      <th className="py-2.5 px-3 font-medium">Passenger</th>
                      <th className="py-2.5 px-3 font-medium">Route & Date</th>
                      <th className="py-2.5 px-3 font-medium">Berths</th>
                      <th className="py-2.5 px-3 font-medium">Channel</th>
                      <th className="py-2.5 px-3 font-medium">Amount</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredBookings.map((b) => (
                      <tr key={b.booking.id} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3 font-mono-tabular font-semibold text-[#D4AF37]">
                          {b.booking.pnr}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-[#FAF7F0]">{b.booking.customerName}</div>
                          <div className="text-[11px] text-[#FAF7F0]/50 font-mono-tabular">
                            {b.booking.customerPhone}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#FAF7F0]/80">
                          {b.route.origin} → {b.route.destination} · {b.trip.journeyDate}
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular">
                          {b.berths.map((x) => x.berthNumber).join(', ')}
                        </td>
                        <td className="py-2.5 px-3 capitalize">{b.booking.bookingChannel}</td>
                        <td className="py-2.5 px-3 font-mono-tabular">Rs. {b.booking.totalAmount}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] capitalize ${statusBadgeCls(
                              b.booking.status
                            )}`}
                          >
                            {b.booking.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onViewTicket(b)}
                            className="px-2 py-1 rounded border border-white/15 text-[11px] hover:border-[#D4AF37] cursor-pointer"
                          >
                            Inspect
                          </button>
                          {b.booking.status !== 'cancelled' && b.booking.status !== 'refunded' && (
                            <button
                              type="button"
                              onClick={() => handleCancelBooking(b)}
                              className="px-2 py-1 rounded border border-red-500/30 text-[11px] text-red-300 hover:bg-red-950/50 cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredBookings.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-xs text-[#FAF7F0]/50">
                          No bookings match the current filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SCHEDULES & TRIPS */}
          {tab === 'trips' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateTrip}
                className={`${CARD_CLS} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end`}
              >
                <div>
                  <label className={LABEL_CLS}>Trip Code</label>
                  <input
                    required
                    placeholder="JGT-NEW-01"
                    value={tripForm.tripCode}
                    onChange={(e) => setTripForm({ ...tripForm, tripCode: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Route</label>
                  <select
                    value={tripForm.routeId}
                    onChange={(e) => setTripForm({ ...tripForm, routeId: e.target.value })}
                    className={INPUT_CLS}
                  >
                    {routesList.map((r) => (
                      <option key={String(r.id)} value={String(r.id)}>
                        {String(r.origin)} → {String(r.destination)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Sleeper Coach</label>
                  <select
                    value={tripForm.busId}
                    onChange={(e) => setTripForm({ ...tripForm, busId: e.target.value })}
                    className={INPUT_CLS}
                  >
                    {buses.map((b) => (
                      <option key={String(b.id)} value={String(b.id)}>
                        {String(b.name)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Journey Date</label>
                  <input
                    required
                    type="date"
                    value={tripForm.journeyDate}
                    onChange={(e) => setTripForm({ ...tripForm, journeyDate: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Departure Time</label>
                  <input
                    required
                    type="time"
                    value={tripForm.departureTime}
                    onChange={(e) => setTripForm({ ...tripForm, departureTime: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Arrival Time</label>
                  <input
                    required
                    type="time"
                    value={tripForm.arrivalTime}
                    onChange={(e) => setTripForm({ ...tripForm, arrivalTime: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Base Fare (Rs.)</label>
                  <input
                    required
                    type="number"
                    placeholder="850"
                    value={tripForm.baseFare}
                    onChange={(e) => setTripForm({ ...tripForm, baseFare: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Publish Schedule
                </button>
              </form>

              <div className={`overflow-x-auto ${CARD_CLS}`}>
                <table className="w-full text-xs text-left">
                  <thead className="bg-white/5 text-[11px] text-[#FAF7F0]/60">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Trip Code</th>
                      <th className="py-2.5 px-3 font-medium">Route</th>
                      <th className="py-2.5 px-3 font-medium">Schedule</th>
                      <th className="py-2.5 px-3 font-medium">Coach</th>
                      <th className="py-2.5 px-3 font-medium">Base Fare</th>
                      <th className="py-2.5 px-3 font-medium">Inventory</th>
                      <th className="py-2.5 px-3 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {tripsList.map((t) => {
                      const r = t.route as Record<string, unknown> | undefined;
                      const b = t.bus as Record<string, unknown> | undefined;
                      return (
                        <tr key={String(t.id)} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3 font-mono-tabular text-[#D4AF37]">
                            {String(t.tripCode)}
                          </td>
                          <td className="py-2.5 px-3">
                            {String(r?.origin || '')} → {String(r?.destination || '')}
                          </td>
                          <td className="py-2.5 px-3 font-mono-tabular">
                            {String(t.journeyDate)} · {String(t.departureTime)}–{String(t.arrivalTime)}
                          </td>
                          <td className="py-2.5 px-3 text-[#FAF7F0]/80">{String(b?.name || '')}</td>
                          <td className="py-2.5 px-3 font-mono-tabular">Rs. {String(t.baseFare)}</td>
                          <td className="py-2.5 px-3 font-mono-tabular">
                            {String(t.availableCount)} avail / {String(t.bookedCount)} booked
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <select
                              value={String(t.status)}
                              onChange={(e) => handleUpdateTripStatus(t, e.target.value)}
                              className="rounded border border-white/15 bg-[#09090B] px-2 py-1 text-[11px] text-[#FAF7F0]"
                            >
                              <option value="scheduled">Scheduled</option>
                              <option value="boarding">Boarding</option>
                              <option value="departed">Departed</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SLEEPER FLEET */}
          {tab === 'buses' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateBus}
                className={`${CARD_CLS} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end`}
              >
                <div>
                  <label className={LABEL_CLS}>Coach Name</label>
                  <input
                    required
                    value={busForm.name}
                    onChange={(e) => setBusForm({ ...busForm, name: e.target.value })}
                    placeholder="Jay Goga Emerald Sleeper"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Registration No.</label>
                  <input
                    required
                    value={busForm.registrationNumber}
                    onChange={(e) => setBusForm({ ...busForm, registrationNumber: e.target.value })}
                    placeholder="GJ-01-JG-8080"
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Berth Layout</label>
                  <select
                    value={busForm.layoutId}
                    onChange={(e) => setBusForm({ ...busForm, layoutId: e.target.value })}
                    className={INPUT_CLS}
                  >
                    {layouts.map((l) => (
                      <option key={String(l.id)} value={String(l.id)}>
                        {String(l.name)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Climate Class</label>
                  <select
                    value={busForm.isAc ? 'ac' : 'nonac'}
                    onChange={(e) => setBusForm({ ...busForm, isAc: e.target.value === 'ac' })}
                    className={INPUT_CLS}
                  >
                    <option value="ac">AC Sleeper</option>
                    <option value="nonac">Non-AC Sleeper</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Coach
                </button>
              </form>

              <div className={`overflow-x-auto ${CARD_CLS}`}>
                <table className="w-full text-xs text-left">
                  <thead className="bg-white/5 text-[11px] text-[#FAF7F0]/60">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Coach Name</th>
                      <th className="py-2.5 px-3 font-medium">Reg. Number</th>
                      <th className="py-2.5 px-3 font-medium">Class</th>
                      <th className="py-2.5 px-3 font-medium">Berths</th>
                      <th className="py-2.5 px-3 font-medium">Amenities</th>
                      <th className="py-2.5 px-3 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {buses.map((b) => (
                      <tr key={String(b.id)} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3 font-medium text-[#FAF7F0]">{String(b.name)}</td>
                        <td className="py-2.5 px-3 font-mono-tabular text-[#D4AF37]">
                          {String(b.registrationNumber)}
                        </td>
                        <td className="py-2.5 px-3">{String(b.coachType)}</td>
                        <td className="py-2.5 px-3 font-mono-tabular">{String(b.totalBerths)}</td>
                        <td className="py-2.5 px-3 text-[#FAF7F0]/65">
                          {Array.isArray(b.amenities) ? b.amenities.join(' · ') : ''}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <select
                            value={String(b.status)}
                            onChange={(e) => handleUpdateBusStatus(b, e.target.value)}
                            className="rounded border border-white/15 bg-[#09090B] px-2 py-1 text-[11px] text-[#FAF7F0]"
                          >
                            <option value="active">Active</option>
                            <option value="maintenance">Maintenance</option>
                            <option value="inactive">Inactive</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BERTH LAYOUT CONFIGURATOR */}
          {tab === 'berths' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateLayout}
                className={`${CARD_CLS} p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end`}
              >
                <div>
                  <label className={LABEL_CLS}>Layout Name</label>
                  <input
                    required
                    value={layoutForm.name}
                    onChange={(e) => setLayoutForm({ ...layoutForm, name: e.target.value })}
                    placeholder="2+1 Compact 24"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Code</label>
                  <input
                    required
                    value={layoutForm.code}
                    onChange={(e) => setLayoutForm({ ...layoutForm, code: e.target.value })}
                    placeholder="SLP-24"
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Lower Rows</label>
                  <input
                    type="number"
                    min={2}
                    max={8}
                    value={layoutForm.lowerRows}
                    onChange={(e) => setLayoutForm({ ...layoutForm, lowerRows: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Upper Rows</label>
                  <input
                    type="number"
                    min={2}
                    max={8}
                    value={layoutForm.upperRows}
                    onChange={(e) => setLayoutForm({ ...layoutForm, upperRows: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Layout
                </button>
              </form>

              {layouts.map((l) => (
                <div key={String(l.id)} className={`${CARD_CLS} p-4 space-y-3`}>
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#FAF7F0]">
                        {String(l.name)} <span className="font-mono-tabular text-[#D4AF37]">({String(l.code)})</span>
                      </h3>
                      <p className="text-[11px] text-[#FAF7F0]/55">{String(l.description || '')}</p>
                    </div>
                    <span className="font-mono-tabular text-xs text-[#D4AF37]">
                      {String(l.totalBerths)} Berths
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                    {Array.isArray(l.berths) &&
                      l.berths.map((b: Record<string, unknown>) => (
                        <div
                          key={String(b.id)}
                          className="rounded-lg border border-white/10 bg-[#09090B] p-2 text-xs space-y-1"
                        >
                          <div className="flex justify-between font-mono-tabular font-semibold">
                            <span className="text-[#D4AF37]">{String(b.berthNumber)}</span>
                            <span className="text-[#FAF7F0]/55">{String(b.baseFareMultiplier)}%</span>
                          </div>
                          <div className="text-[10px] text-[#FAF7F0]/55 capitalize">
                            {String(b.deck)} · {String(b.berthType)}
                          </div>
                          <div className="flex gap-1 pt-1">
                            <button
                              type="button"
                              onClick={() => handleUpdateBerthTemplate(b)}
                              className={`flex-1 py-1 rounded text-[10px] font-medium cursor-pointer ${
                                b.ladiesReserved
                                  ? 'bg-pink-900/60 text-pink-200 border border-pink-500/40'
                                  : 'bg-white/5 text-[#FAF7F0]/70'
                              }`}
                            >
                              {b.ladiesReserved ? 'Ladies' : 'Open'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleBerthDisabled(b)}
                              className={`flex-1 py-1 rounded text-[10px] font-medium cursor-pointer ${
                                b.isDisabled
                                  ? 'bg-red-950 text-red-200 border border-red-500/40'
                                  : 'bg-white/5 text-[#FAF7F0]/70'
                              }`}
                            >
                              {b.isDisabled ? 'Disabled' : 'Active'}
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ROUTES & STOPS */}
          {tab === 'routes' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateRoute}
                className={`${CARD_CLS} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end`}
              >
                <div>
                  <label className={LABEL_CLS}>Route Code</label>
                  <input
                    required
                    placeholder="AMD-VAD"
                    value={routeForm.code}
                    onChange={(e) => setRouteForm({ ...routeForm, code: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Origin City</label>
                  <input
                    required
                    placeholder="Ahmedabad"
                    value={routeForm.origin}
                    onChange={(e) => setRouteForm({ ...routeForm, origin: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Destination City</label>
                  <input
                    required
                    placeholder="Vadodara"
                    value={routeForm.destination}
                    onChange={(e) => setRouteForm({ ...routeForm, destination: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Base Fare (Rs.)</label>
                  <input
                    required
                    type="number"
                    placeholder="850"
                    value={routeForm.baseFare}
                    onChange={(e) => setRouteForm({ ...routeForm, baseFare: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Primary Pickup Stop</label>
                  <input
                    placeholder="Paldi Head Office"
                    value={routeForm.pickupStop}
                    onChange={(e) => setRouteForm({ ...routeForm, pickupStop: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Primary Drop Stop</label>
                  <input
                    placeholder="Central Stand"
                    value={routeForm.dropStop}
                    onChange={(e) => setRouteForm({ ...routeForm, dropStop: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Duration (Min)</label>
                  <input
                    type="number"
                    value={routeForm.estimatedDurationMin}
                    onChange={(e) =>
                      setRouteForm({ ...routeForm, estimatedDurationMin: e.target.value })
                    }
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Route
                </button>
              </form>

              <div className="space-y-2.5">
                {routesList.map((r) => (
                  <div
                    key={String(r.id)}
                    className={`${CARD_CLS} p-3.5 flex flex-wrap items-center justify-between gap-3`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-xs font-semibold text-[#D4AF37]">
                          {String(r.code)}
                        </span>
                        <span className="font-medium text-[#FAF7F0]">
                          {String(r.origin)} → {String(r.destination)}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] ${statusBadgeCls(
                            r.isActive ? 'active' : 'inactive'
                          )}`}
                        >
                          {r.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#FAF7F0]/55">
                        Stops:{' '}
                        {Array.isArray(r.stops) && r.stops.length > 0
                          ? r.stops
                              .map((s: Record<string, unknown>) => `${s.stopName} (${s.stopType})`)
                              .join(' · ')
                          : 'None'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular text-xs text-[#FAF7F0]/75">
                        Rs. {String(r.baseFare)} · {String(r.distanceKm)} km
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleRouteActive(r)}
                        className="px-2.5 py-1 rounded border border-white/15 text-[11px] hover:border-[#D4AF37] cursor-pointer"
                      >
                        {r.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PAYMENTS */}
          {tab === 'payments' && (
            <div className={`overflow-x-auto ${CARD_CLS}`}>
              <table className="w-full text-xs text-left">
                <thead className="bg-white/5 text-[11px] text-[#FAF7F0]/60">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">PNR</th>
                    <th className="py-2.5 px-3 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium">Gateway & Method</th>
                    <th className="py-2.5 px-3 font-medium">Order / Reference</th>
                    <th className="py-2.5 px-3 font-medium">Amount</th>
                    <th className="py-2.5 px-3 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {paymentsList.map((p) => (
                    <tr key={String(p.id)} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 px-3 font-mono-tabular text-[#D4AF37]">
                        {String(p.pnr)}
                      </td>
                      <td className="py-2.5 px-3">{String(p.customerName || '-')}</td>
                      <td className="py-2.5 px-3 capitalize">
                        {String(p.gateway)} · {String(p.method)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-[#FAF7F0]/75">
                        {String(p.razorpayPaymentId || p.razorpayOrderId || p.idempotencyKey)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular">Rs. {String(p.amount)}</td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[10px] capitalize ${statusBadgeCls(
                            String(p.status)
                          )}`}
                        >
                          {String(p.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {paymentsList.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-[#FAF7F0]/50">
                        No payment transactions yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* REFUNDS */}
          {tab === 'refunds' && (
            <div className={`overflow-x-auto ${CARD_CLS}`}>
              <table className="w-full text-xs text-left">
                <thead className="bg-white/5 text-[11px] text-[#FAF7F0]/60">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Booking PNR</th>
                    <th className="py-2.5 px-3 font-medium">Amount</th>
                    <th className="py-2.5 px-3 font-medium">Reason</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {refundsList.map((r) => {
                    const bk = r.booking as Record<string, unknown> | undefined;
                    return (
                      <tr key={String(r.id)}>
                        <td className="py-2.5 px-3 font-mono-tabular text-[#D4AF37]">
                          {String(bk?.pnr || r.bookingId)}
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular">Rs. {String(r.amount)}</td>
                        <td className="py-2.5 px-3 text-[#FAF7F0]/75">{String(r.reason)}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] capitalize ${statusBadgeCls(
                              String(r.status)
                            )}`}
                          >
                            {String(r.status)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5">
                          {r.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/refunds/${r.id}/process`, {
                                    method: 'POST',
                                    body: JSON.stringify({ status: 'processed' }),
                                  });
                                  setNotice('Refund approved and marked processed.');
                                  await loadTab('refunds');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D4AF37] text-[#09090B] text-[11px] font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/refunds/${r.id}/process`, {
                                    method: 'POST',
                                    body: JSON.stringify({ status: 'rejected' }),
                                  });
                                  setNotice('Refund request rejected.');
                                  await loadTab('refunds');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-500/35 text-red-300 text-[11px] cursor-pointer"
                              >
                                <XCircle className="w-3 h-3" />
                                Reject
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {refundsList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#FAF7F0]/50">
                        No refund requests in queue.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* COUPONS */}
          {tab === 'coupons' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/coupons', {
                    method: 'POST',
                    body: JSON.stringify(couponForm),
                  });
                  setNotice('Coupon created.');
                  setCouponForm({
                    code: '',
                    description: '',
                    discountType: 'flat',
                    discountValue: '100',
                    minAmount: '700',
                  });
                  await loadTab('coupons');
                }}
                className={`${CARD_CLS} p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end`}
              >
                <div>
                  <label className={LABEL_CLS}>Coupon Code</label>
                  <input
                    required
                    placeholder="DIWALI15"
                    value={couponForm.code}
                    onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Description</label>
                  <input
                    placeholder="Festival discount"
                    value={couponForm.description}
                    onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Discount Type</label>
                  <select
                    value={couponForm.discountType}
                    onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                    className={INPUT_CLS}
                  >
                    <option value="flat">Flat (Rs.)</option>
                    <option value="percent">Percent (%)</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Value</label>
                  <input
                    required
                    type="number"
                    value={couponForm.discountValue}
                    onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Coupon
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {couponsList.map((c) => (
                  <div
                    key={String(c.id)}
                    className={`${CARD_CLS} p-3.5 flex items-center justify-between gap-3`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-mono-tabular font-bold text-[#D4AF37]">
                          {String(c.code)}
                        </p>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] ${statusBadgeCls(
                            c.isActive ? 'active' : 'inactive'
                          )}`}
                        >
                          {c.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#FAF7F0]/65 mt-0.5">{String(c.description)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/coupons/${c.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({ isActive: !c.isActive }),
                        });
                        await loadTab('coupons');
                      }}
                      className="px-2.5 py-1 rounded border border-white/15 text-[11px] hover:border-[#D4AF37] cursor-pointer"
                    >
                      {c.isActive ? 'Disable' : 'Activate'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* COUNTERS & STAFF */}
          {tab === 'counters' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/counters', {
                    method: 'POST',
                    body: JSON.stringify(counterForm),
                  });
                  setNotice('Counter created.');
                  setCounterForm({ code: '', name: '', city: '', address: '', phone: '' });
                  await loadTab('counters');
                }}
                className={`${CARD_CLS} p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end`}
              >
                <div>
                  <label className={LABEL_CLS}>Counter Code</label>
                  <input
                    required
                    placeholder="CNT-RJK-01"
                    value={counterForm.code}
                    onChange={(e) => setCounterForm({ ...counterForm, code: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Counter Name</label>
                  <input
                    required
                    placeholder="Rajkot Limda Desk"
                    value={counterForm.name}
                    onChange={(e) => setCounterForm({ ...counterForm, name: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>City</label>
                  <input
                    required
                    placeholder="Rajkot"
                    value={counterForm.city}
                    onChange={(e) => setCounterForm({ ...counterForm, city: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Counter
                </button>
              </form>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/staff', {
                    method: 'POST',
                    body: JSON.stringify(staffForm),
                  });
                  setNotice('Staff member created.');
                  setStaffForm({
                    staffCode: '',
                    name: '',
                    counterId: '',
                    email: '',
                    phone: '',
                    role: 'counter_staff',
                    passcode: '',
                  });
                  await loadTab('counters');
                }}
                className={`${CARD_CLS} p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end`}
              >
                <div>
                  <label className={LABEL_CLS}>Staff Code</label>
                  <input
                    required
                    placeholder="STF-103"
                    value={staffForm.staffCode}
                    onChange={(e) => setStaffForm({ ...staffForm, staffCode: e.target.value })}
                    className={`${INPUT_CLS} font-mono-tabular`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Staff Name</label>
                  <input
                    required
                    placeholder="Operator Name"
                    value={staffForm.name}
                    onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Counter</label>
                  <select
                    value={staffForm.counterId}
                    onChange={(e) => setStaffForm({ ...staffForm, counterId: e.target.value })}
                    className={INPUT_CLS}
                  >
                    <option value="">All Counters</option>
                    {countersList.map((c) => (
                      <option key={String(c.id)} value={String(c.id)}>
                        {String(c.code)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Role</label>
                  <select
                    value={staffForm.role}
                    onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                    className={INPUT_CLS}
                  >
                    <option value="counter_staff">Counter Staff</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Login Passcode</label>
                  <input
                    required
                    type="password"
                    placeholder="Passcode"
                    value={staffForm.passcode}
                    onChange={(e) => setStaffForm({ ...staffForm, passcode: e.target.value })}
                    className={INPUT_CLS}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Staff
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`${CARD_CLS} p-4 space-y-2`}>
                  <h3 className="text-xs font-semibold text-[#D4AF37]">Active Counters</h3>
                  {countersList.map((c) => (
                    <div key={String(c.id)} className="text-xs border-b border-white/10 pb-2">
                      <span className="font-mono-tabular font-semibold">{String(c.code)}</span> ·{' '}
                      {String(c.name)} ({String(c.city)})
                    </div>
                  ))}
                </div>
                <div className={`${CARD_CLS} p-4 space-y-2`}>
                  <h3 className="text-xs font-semibold text-[#D4AF37]">Staff Roster</h3>
                  {staffList.map((s) => (
                    <div
                      key={String(s.id)}
                      className="text-xs border-b border-white/10 pb-2 flex items-center justify-between gap-2"
                    >
                      <span>
                        <strong className="font-mono-tabular">{String(s.staffCode)}</strong> ·{' '}
                        {String(s.name)} ({String(s.role)})
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#FAF7F0]/55">
                          {s.hasPasscode ? 'Passcode Ready' : 'No Passcode'}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/staff/${s.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({ isActive: !s.isActive }),
                            });
                            await loadTab('counters');
                          }}
                          className="px-2 py-0.5 rounded border border-white/15 text-[10px] hover:border-[#D4AF37] cursor-pointer"
                        >
                          {s.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="space-y-3">
              <div className="relative max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#FAF7F0]/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search customers..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className={`${INPUT_CLS} pl-8`}
                />
              </div>

              <div className={`overflow-x-auto ${CARD_CLS}`}>
                <table className="w-full text-xs text-left">
                  <thead className="bg-white/5 text-[11px] text-[#FAF7F0]/60">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Name</th>
                      <th className="py-2.5 px-3 font-medium">Phone / Email</th>
                      <th className="py-2.5 px-3 font-medium">Role</th>
                      <th className="py-2.5 px-3 font-medium">Bookings</th>
                      <th className="py-2.5 px-3 text-right font-medium">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredCustomers.map((c) => (
                      <tr key={String(c.id)}>
                        <td className="py-2.5 px-3 text-[#FAF7F0]">
                          {String(c.fullName || 'Traveler')}
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular">
                          {String(c.phone || c.email)}
                        </td>
                        <td className="py-2.5 px-3 capitalize">{String(c.role)}</td>
                        <td className="py-2.5 px-3 font-mono-tabular">{String(c.bookingsCount)}</td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-[#D4AF37]">
                          Rs. {String(c.totalSpent)}
                        </td>
                      </tr>
                    ))}
                    {filteredCustomers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-[#FAF7F0]/50">
                          No customer profiles found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REPORTS & EXPORTS */}
          {tab === 'reports' && overview && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#FAF7F0]/65">
                  Download revenue and occupancy reports as CSV or formatted PDF.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      triggerCsvDownload(
                        'jay-goga-route-revenue.csv',
                        ['Route Code', 'Route', 'Bookings', 'Revenue (INR)'],
                        overview.reports.routeStats.map((r) => [
                          r.routeCode,
                          r.routeName,
                          r.bookingsCount,
                          r.revenue,
                        ])
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 px-3 py-1.5 text-xs text-[#D4AF37] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadAdminReportPdf(
                        'Route & Bus Occupancy Summary',
                        ['Route', 'Bookings', 'Revenue (INR)'],
                        overview.reports.routeStats.map((r) => [
                          r.routeName,
                          r.bookingsCount,
                          r.revenue,
                        ])
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export PDF
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className={`${CARD_CLS} p-4 space-y-2.5`}>
                  <h3 className="font-semibold text-[#D4AF37] text-xs">Route-Wise Bookings & Revenue</h3>
                  {overview.reports.routeStats.map((r) => (
                    <div
                      key={r.routeCode}
                      className="flex justify-between text-xs border-b border-white/10 pb-2"
                    >
                      <span>{r.routeName}</span>
                      <span className="font-mono-tabular">
                        {r.bookingsCount} bookings · Rs. {r.revenue}
                      </span>
                    </div>
                  ))}
                </div>

                <div className={`${CARD_CLS} p-4 space-y-2.5`}>
                  <h3 className="font-semibold text-[#D4AF37] text-xs">Bus-Wise Occupancy</h3>
                  {overview.reports.busStats.map((b) => (
                    <div
                      key={b.registrationNumber}
                      className="flex justify-between text-xs border-b border-white/10 pb-2"
                    >
                      <span>
                        {b.busName} ({b.registrationNumber})
                      </span>
                      <span className="font-mono-tabular">
                        {b.bookedBerths}/{b.totalBerths} ({b.occupancyPct}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* WEBSITE SETTINGS & SECURITY */}
          {tab === 'cms' && (
            <div className="space-y-4">
              {cmsDraft && (
                <form onSubmit={handleSaveSettings} className={`${CARD_CLS} p-4 space-y-4`}>
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[#FAF7F0]">
                        Company Information & Website CMS
                      </h2>
                      <p className="text-[11px] text-[#FAF7F0]/55">
                        Update public contact info, hero headline, and guest checkout rules
                      </p>
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] text-[#09090B] px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Save Settings
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLS}>Company Name</label>
                      <input
                        value={cmsDraft.companyName}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, companyName: e.target.value })}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Tagline</label>
                      <input
                        value={cmsDraft.tagline}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, tagline: e.target.value })}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Primary Contact Phone</label>
                      <input
                        value={cmsDraft.phonePrimary}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, phonePrimary: e.target.value })}
                        placeholder="Enter official contact number"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>WhatsApp Support Number</label>
                      <input
                        value={cmsDraft.whatsappNumber}
                        onChange={(e) =>
                          setCmsDraft({ ...cmsDraft, whatsappNumber: e.target.value })
                        }
                        placeholder="Enter official WhatsApp number"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Support Email</label>
                      <input
                        value={cmsDraft.email}
                        onChange={(e) => setCmsDraft({ ...cmsDraft, email: e.target.value })}
                        placeholder="Enter official email"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Support Timings</label>
                      <input
                        value={cmsDraft.supportTimings}
                        onChange={(e) =>
                          setCmsDraft({ ...cmsDraft, supportTimings: e.target.value })
                        }
                        placeholder="07:00 AM - 11:30 PM Daily"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={LABEL_CLS}>Hero Headline</label>
                      <input
                        value={cmsDraft.cmsContent.heroTitle}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            cmsContent: { ...cmsDraft.cmsContent, heroTitle: e.target.value },
                          })
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={LABEL_CLS}>Hero Subtitle</label>
                      <textarea
                        rows={2}
                        value={cmsDraft.cmsContent.heroSubtitle}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            cmsContent: { ...cmsDraft.cmsContent, heroSubtitle: e.target.value },
                          })
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                      <input
                        id="cms-guest"
                        type="checkbox"
                        checked={cmsDraft.cmsContent.guestBookingEnabled}
                        onChange={(e) =>
                          setCmsDraft({
                            ...cmsDraft,
                            cmsContent: {
                              ...cmsDraft.cmsContent,
                              guestBookingEnabled: e.target.checked,
                            },
                          })
                        }
                      />
                      <label htmlFor="cms-guest" className="text-xs text-[#FAF7F0]/85">
                        Allow guest checkout without mandatory customer sign-in
                      </label>
                    </div>
                  </div>
                </form>
              )}

              {/* Admin Password Reset Card */}
              <form onSubmit={handleChangeAdminPassword} className={`${CARD_CLS} p-4 space-y-3`}>
                <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
                  <KeyRound className="w-4 h-4 text-[#D4AF37]" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#FAF7F0]">Admin Password Reset</h3>
                    <p className="text-[11px] text-[#FAF7F0]/55">
                      Update password for {actor?.email || 'admin@jaygoga.com'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                  <div>
                    <label className={LABEL_CLS}>Current Password</label>
                    <input
                      type="password"
                      required={actor?.authProvider === 'admin_password'}
                      value={pwdForm.currentPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                      placeholder="Current password"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>New Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={pwdForm.newPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                      placeholder="Min 6 characters"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Confirm New Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={pwdForm.confirmPassword}
                      onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                      placeholder="Re-enter password"
                      className={INPUT_CLS}
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#D4AF37] px-3 py-2 text-xs font-semibold hover:bg-[#D4AF37] hover:text-[#09090B] cursor-pointer"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* AUDIT LOGS */}
          {tab === 'audit' && (
            <div className={`overflow-x-auto ${CARD_CLS}`}>
              <table className="w-full text-xs text-left">
                <thead className="bg-white/5 text-[11px] text-[#FAF7F0]/60">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Timestamp</th>
                    <th className="py-2.5 px-3 font-medium">Actor</th>
                    <th className="py-2.5 px-3 font-medium">Action</th>
                    <th className="py-2.5 px-3 font-medium">Entity</th>
                    <th className="py-2.5 px-3 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {auditList.map((a) => (
                    <tr key={String(a.id)}>
                      <td className="py-2 px-3 font-mono-tabular">
                        {new Date(String(a.createdAt)).toLocaleString()}
                      </td>
                      <td className="py-2 px-3">{String(a.actorEmail || a.actorUid)}</td>
                      <td className="py-2 px-3 font-mono-tabular text-[#D4AF37]">
                        {String(a.action)}
                      </td>
                      <td className="py-2 px-3">
                        {String(a.entityType)} #{String(a.entityId)}
                      </td>
                      <td className="py-2 px-3 font-mono-tabular text-[#FAF7F0]/60">
                        {JSON.stringify(a.details)}
                      </td>
                    </tr>
                  ))}
                  {auditList.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#FAF7F0]/50">
                        No audit logs recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
