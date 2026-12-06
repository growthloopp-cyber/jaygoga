import { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Eye, EyeOff, KeyRound, Phone, ShieldCheck, X } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { SessionActor } from '../types/travel';

interface AuthModalProps {
  open: boolean;
  initialTab?: 'customer' | 'staff' | 'admin';
  onClose: () => void;
  onAuthenticated: (token: string, actor: SessionActor) => void;
}

export function AuthModal({
  open,
  initialTab = 'customer',
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [tab, setTab] = useState<'customer' | 'staff' | 'admin'>(initialTab);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Mobile OTP state
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [previewOtp, setPreviewOtp] = useState('');
  const [otpCode, setOtpCode] = useState('');

  // Counter Staff Passcode state
  const [staffCode, setStaffCode] = useState('STF-101');
  const [passcode, setPasscode] = useState('');

  // Admin Username / Password state
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  useEffect(() => {
    setTab(initialTab);
    setError('');
  }, [initialTab, open]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError('');
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Account sync failed');
      onAuthenticated(idToken, data.actor);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send OTP');
      setOtpSent(true);
      setPreviewOtp(data.previewOtp || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: otpCode, fullName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OTP verification failed');
      onAuthenticated(data.token, data.actor);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/staff-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffCode, passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid credentials');
      onAuthenticated(data.token, data.actor);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: adminUsername, password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid admin credentials');
      onAuthenticated(data.token, data.actor);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account Sign In"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#C9B294]/35 bg-[#F4EFEA] text-[#161310] overflow-hidden">
        <div className="bg-[#161310] text-[#F4EFEA] px-5 py-4 flex items-center justify-between border-b border-[#EAE0D5]/10">
          <div>
            <p className="text-[11px] text-[#C9B294]">Jay Goga Travels</p>
            <h3 className="text-base font-bold">Account Sign In</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 rounded-full text-[#A69B8F] hover:text-[#F4EFEA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#E5DDD2]">
            <button
              type="button"
              onClick={() => {
                setTab('customer');
                setError('');
              }}
              className={`py-1.5 text-xs font-semibold rounded-full cursor-pointer ${
                tab === 'customer' ? 'bg-[#161310] text-[#C9B294]' : 'text-[#161310]/70'
              }`}
            >
              Passenger
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('staff');
                setError('');
              }}
              className={`py-1.5 text-xs font-semibold rounded-full cursor-pointer ${
                tab === 'staff' ? 'bg-[#161310] text-[#C9B294]' : 'text-[#161310]/70'
              }`}
            >
              Counter Staff
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('admin');
                setError('');
              }}
              className={`py-1.5 text-xs font-semibold rounded-full cursor-pointer ${
                tab === 'admin' ? 'bg-[#161310] text-[#C9B294]' : 'text-[#161310]/70'
              }`}
            >
              Admin
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {tab === 'customer' && (
            <div className="space-y-3.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full rounded-full bg-[#161310] text-[#C9B294] py-2.5 px-4 text-xs font-semibold hover:bg-[#241E19] cursor-pointer"
              >
                Continue with Google
              </button>

              <div className="relative py-1 text-center text-[11px] text-[#161310]/55">
                <span className="bg-[#F4EFEA] px-2 relative z-10">or mobile OTP</span>
                <div className="absolute inset-x-0 top-1/2 h-px bg-[#161310]/15" />
              </div>

              {!otpSent ? (
                <form onSubmit={handleRequestOtp} className="space-y-2.5">
                  <div>
                    <label htmlFor="otp-name" className="block text-xs font-medium mb-1">
                      Full Name (Optional)
                    </label>
                    <input
                      id="otp-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your Name"
                      className="w-full rounded-lg border border-[#09090B]/20 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="otp-phone" className="block text-xs font-medium mb-1">
                      10-Digit Mobile Number
                    </label>
                    <input
                      id="otp-phone"
                      type="tel"
                      required
                      pattern="[0-9]{10}"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="9876543210"
                      className="w-full rounded-lg border border-[#09090B]/20 bg-white px-3 py-2 text-xs font-mono-tabular"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#09090B]/25 bg-white text-[#09090B] py-2 text-xs font-semibold hover:bg-neutral-50 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {busy ? 'Sending OTP...' : 'Send Mobile OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-2.5">
                  {previewOtp && (
                    <div className="rounded-lg border border-[#D4AF37]/50 bg-[#F3EDE0] p-2.5 text-xs">
                      Preview verification code:{' '}
                      <strong className="font-mono-tabular text-xs">{previewOtp}</strong>
                    </div>
                  )}
                  <div>
                    <label htmlFor="otp-code" className="block text-xs font-medium mb-1">
                      Enter 6-Digit OTP for {phone}
                    </label>
                    <input
                      id="otp-code"
                      type="text"
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full rounded-lg border border-[#09090B]/20 bg-white px-3 py-2 text-xs font-mono-tabular"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOtpSent(false)}
                      className="px-3 py-2 rounded-lg border border-[#09090B]/20 text-xs font-semibold cursor-pointer"
                    >
                      Change Number
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex-1 rounded-lg bg-[#09090B] text-[#D4AF37] py-2 text-xs font-semibold cursor-pointer"
                    >
                      Verify & Sign In
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {tab === 'staff' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#D4AF37]/40 bg-[#F3EDE0] p-2.5 text-xs text-[#09090B]/80">
                Counter desk operator sign-in. Enter your assigned staff code and passcode.
              </div>
              <form onSubmit={handleStaffLogin} className="space-y-2.5">
                <div>
                  <label htmlFor="staff-code" className="block text-xs font-medium mb-1">
                    Counter Staff Code
                  </label>
                  <input
                    id="staff-code"
                    type="text"
                    required
                    value={staffCode}
                    onChange={(e) => setStaffCode(e.target.value.toUpperCase())}
                    placeholder="STF-101"
                    className="w-full rounded-lg border border-[#09090B]/20 bg-white px-3 py-2 text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label htmlFor="staff-pass" className="block text-xs font-medium mb-1">
                    Passcode
                  </label>
                  <input
                    id="staff-pass"
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full rounded-lg border border-[#09090B]/20 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#161310] text-[#C9B294] py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Sign In to Counter Desk
                </button>
              </form>
            </div>
          )}

          {tab === 'admin' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#C9B294]/40 bg-[#EAE2D6] p-2.5 text-xs text-[#161310]/85">
                Administrator login for fleet, schedules, bookings, finance, and website settings.
              </div>
              <form onSubmit={handleAdminLogin} className="space-y-2.5">
                <div>
                  <label htmlFor="modal-admin-email" className="block text-xs font-medium mb-1">
                    Admin Username / Email
                  </label>
                  <input
                    id="modal-admin-email"
                    type="email"
                    required
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="admin@jaygoga.com"
                    className="w-full rounded-xl border border-[#161310]/20 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="modal-admin-pass" className="block text-xs font-medium mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="modal-admin-pass"
                      type={showAdminPassword ? 'text' : 'password'}
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full rounded-xl border border-[#161310]/20 bg-white px-3 py-2 pr-9 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword((p) => !p)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#161310]/50 hover:text-[#161310] cursor-pointer"
                    >
                      {showAdminPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#161310] text-[#C9B294] py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {busy ? 'Signing In...' : 'Sign In to Admin Panel'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
