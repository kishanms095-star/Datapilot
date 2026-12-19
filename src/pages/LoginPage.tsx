import { useState, type FormEvent } from 'react';
import {
  BarChart3,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  UserPlus,
  LogIn,
  AlertCircle,
  Loader2,
  Database,
  FileSpreadsheet,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react';
import type { SafeUser } from '../types';
import {
  loginUser,
  MIN_PASSWORD_LENGTH,
  registerUser,
  setupAdminAccount,
  validateEmail,
  validatePassword,
} from '../utils/authService';

interface LoginPageProps {
  hasAdmin: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (user: SafeUser, isNewAdmin?: boolean) => void;
}

type AuthMode = 'login' | 'signup' | 'admin-setup';

export function LoginPage({
  hasAdmin,
  theme,
  onToggleTheme,
  onAuthenticated,
}: LoginPageProps) {
  const defaultAdminEmail = (import.meta.env.VITE_ADMIN_EMAIL as string | undefined) ?? '';

  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setPassword('');
    setConfirmPassword('');
    if (next === 'admin-setup' && !email && defaultAdminEmail) {
      setEmail(defaultAdminEmail);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    const passErr = validatePassword(password);
    if (passErr) {
      setError(passErr);
      return;
    }

    if ((mode === 'signup' || mode === 'admin-setup') && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await loginUser(email, password);
        onAuthenticated(user, false);
      } else if (mode === 'signup') {
        const user = await registerUser(email, password, displayName);
        onAuthenticated(user, false);
      } else {
        const admin = await setupAdminAccount(email, password, displayName || 'Admin');
        onAuthenticated(admin, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordValid = password.length >= MIN_PASSWORD_LENGTH;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left Branding Panel */}
      <div className="relative flex flex-col justify-between bg-slate-900 text-white p-8 sm:p-10 lg:w-[46%] xl:w-[42%] overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-lg font-bold tracking-tight">
                  Data<span className="text-blue-400">Pilot</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Intelligent CSV &amp; Excel Analytics
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors lg:hidden"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>

          <h1 className="mt-10 lg:mt-14 text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
            Upload your data. Discover insights. Make better decisions.
          </h1>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-md">
            Sign in to save every uploaded CSV and Excel file, revisit statistical analysis reports anytime,
            clean datasets safely, and monitor platform logins from the Admin console.
          </p>

          <div className="mt-8 space-y-4">
            {[
              {
                icon: FileSpreadsheet,
                title: 'Persistent File Library (CSV & Excel)',
                desc: 'Every uploaded dataset and its cleaned working copy are saved inside your workspace.',
              },
              {
                icon: Database,
                title: 'Instant Statistical Reports',
                desc: 'Open any previous file to view charts, quality scores, insights, or download HTML reports.',
              },
              {
                icon: ShieldCheck,
                title: 'Admin Login Monitoring',
                desc: 'A dedicated Admin account can inspect all registered users, login history, and uploaded files.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{item.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-5 border-t border-slate-800 text-[11.5px] text-slate-400">
          Passwords are salted &amp; hashed locally with SHA-256 (Web Crypto API). No plaintext passwords are stored.
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10 relative">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label="Toggle theme"
          className="hidden lg:flex absolute top-6 right-6 h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        <div className="w-full max-w-md space-y-6 animate-fade-in">
          {/* Tabs */}
          <div className="flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Create Account
            </button>
            {!hasAdmin && (
              <button
                type="button"
                onClick={() => switchMode('admin-setup')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === 'admin-setup'
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Setup
              </button>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {mode === 'login'
                  ? 'Sign in to DataPilot'
                  : mode === 'signup'
                    ? 'Create your account'
                    : 'Configure your Admin account'}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {mode === 'login'
                  ? 'Enter your registered email ID and password (minimum 8 characters).'
                  : mode === 'signup'
                    ? 'Create a personal workspace to save all uploaded CSV & Excel files.'
                    : 'One-time setup: enter your own Gmail ID and an 8+ character password. Never share your real Gmail password — pick a dedicated password for DataPilot.'}
              </p>
            </div>

            {mode === 'admin-setup' && (
              <div className="mb-4 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  This Admin account will have access to the <strong>Admin Panel</strong> showing all registered users, login attempts, and uploaded files.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {(mode === 'signup' || mode === 'admin-setup') && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Full Name {mode === 'admin-setup' ? '(Admin)' : '(Optional)'}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={mode === 'admin-setup' ? 'e.g., Kishan Kumar' : 'Your name'}
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Email ID
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password (min. {MIN_PASSWORD_LENGTH} characters)
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter at least 8 characters"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${
                      passwordValid
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                  <span
                    className={
                      passwordValid
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    At least {MIN_PASSWORD_LENGTH} characters ({password.length}/{MIN_PASSWORD_LENGTH})
                  </span>
                </div>
              </div>

              {(mode === 'signup' || mode === 'admin-setup') && (
                <div>
                  <label
                    htmlFor="auth-confirm"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      id="auth-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={MIN_PASSWORD_LENGTH}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 p-3 text-xs text-rose-800 dark:text-rose-200"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-60 ${
                  mode === 'admin-setup'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Please wait...
                  </>
                ) : mode === 'login' ? (
                  <>
                    <LogIn className="h-4 w-4" />
                    Sign In
                  </>
                ) : mode === 'signup' ? (
                  <>
                    <UserPlus className="h-4 w-4" />
                    Create Account
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Create Admin Account
                  </>
                )}
              </button>
            </form>

            {!hasAdmin && mode !== 'admin-setup' && (
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
                <button
                  type="button"
                  onClick={() => switchMode('admin-setup')}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  First time here? Set up your Admin account →
                </button>
              </div>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Local Browser Mode: accounts, login logs, and uploaded files are stored inside this browser&apos;s IndexedDB.
            For multi-device centralized logins across the internet, connect a backend database (e.g., Supabase).
          </p>
        </div>
      </div>
    </div>
  );
}
