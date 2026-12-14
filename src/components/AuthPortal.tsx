import { useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, ShieldCheck, Store, UserCheck } from 'lucide-react';
import { api, ApiError, type BootstrapStatus, type UserProfile } from '../lib/api.ts';
import {
  getPasswordChecks,
  validateAddress,
  validateEmail,
  validateName,
  validatePassword,
  VALIDATION_RULES,
} from '../shared/validation.ts';

interface AuthPortalProps {
  bootstrapStatus: BootstrapStatus | null;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onBootstrapComplete: () => void;
}

type AuthTab = 'login' | 'register' | 'admin-setup';

export function AuthPortal({
  bootstrapStatus,
  onAuthenticated,
  onBootstrapComplete,
}: AuthPortalProps) {
  const needsAdminSetup = Boolean(bootstrapStatus?.needsAdminSetup);
  const [activeTab, setActiveTab] = useState<AuthTab>('login');

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register / Admin Setup state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setError(null);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const emailErr = validateEmail(loginEmail);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (!loginPassword) {
      setError('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login({ email: loginEmail.trim(), password: loginPassword });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterOrBootstrap = async (e: FormEvent, isAdminBootstrap: boolean) => {
    e.preventDefault();
    setError(null);

    const nameErr = validateName(name);
    const emailErr = validateEmail(email);
    const addressErr = validateAddress(address);
    const passwordErr = validatePassword(password);

    if (nameErr || emailErr || addressErr || passwordErr) {
      setError(nameErr || emailErr || addressErr || passwordErr);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        address: address.trim(),
        password,
      };
      if (isAdminBootstrap) {
        const res = await api.bootstrapAdmin(payload);
        onBootstrapComplete();
        onAuthenticated(res.token, res.user);
      } else {
        const res = await api.register(payload);
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const trimmedNameLength = name.trim().length;
  const trimmedAddressLength = address.trim().length;
  const passwordChecks = getPasswordChecks(password);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            Meridian Store Ratings
          </span>
          <div className="flex items-center gap-4 text-sm text-slate-600">
            <button
              type="button"
              onClick={() => switchTab('login')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'login' ? 'font-semibold text-slate-950' : 'hover:text-slate-950'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'register' ? 'font-semibold text-slate-950' : 'hover:text-slate-950'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-12">
        <div className="grid w-full grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left Editorial Column */}
          <div className="lg:col-span-5 lg:pt-4">
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl [text-wrap:balance]">
              Verified store ratings built for transparent commerce.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              One unified sign-in routes System Administrators, Store Owners, and Normal Users directly to their dedicated workspace.
            </p>

            <div className="mt-8 space-y-5 border-t border-slate-200 pt-6">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 rounded-md border border-slate-200 bg-white p-2 text-slate-700">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">System Administrator</h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Manage registered stores and users, inspect multi-criteria listings, and track platform rating totals.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 rounded-md border border-slate-200 bg-white p-2 text-slate-700">
                  <Store className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Store Owner</h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Monitor average store rating, rating distribution, and customer feedback submitted for your storefronts.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 rounded-md border border-slate-200 bg-white p-2 text-slate-700">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Normal User</h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Search stores by name or address and submit or update 1-to-5 ratings at any time.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-7">
            <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
              {needsAdminSetup && activeTab !== 'admin-setup' && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <span>
                    First-run setup: claim the initial System Administrator account before sharing.
                  </span>
                  <button
                    type="button"
                    onClick={() => switchTab('admin-setup')}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Setup Admin Account
                  </button>
                </div>
              )}

              {/* Segmented Tabs */}
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className={`flex-1 rounded px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'login'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className={`flex-1 rounded px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'register'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Normal User Sign Up
                </button>
                {needsAdminSetup && (
                  <button
                    type="button"
                    onClick={() => switchTab('admin-setup')}
                    className={`flex-1 rounded px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      activeTab === 'admin-setup'
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    Admin Setup
                  </button>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {activeTab === 'login' ? (
                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-950">Sign in to your account</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Access your System Administrator, Store Owner, or Normal User workspace.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        required
                        className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                      >
                        {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                  >
                    {submitting ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={(e) => handleRegisterOrBootstrap(e, activeTab === 'admin-setup')}
                  className="mt-6 space-y-4"
                >
                  <div>
                    <h2 className="text-lg font-semibold text-slate-950">
                      {activeTab === 'admin-setup'
                        ? 'Claim System Administrator Account'
                        : 'Register as a Normal User'}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {activeTab === 'admin-setup'
                        ? 'One-time setup to initialize the platform administrator credentials.'
                        : 'Create your account to browse registered stores and submit ratings.'}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
                        Full Name
                      </label>
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          trimmedNameLength >= VALIDATION_RULES.NAME_MIN &&
                          trimmedNameLength <= VALIDATION_RULES.NAME_MAX
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {trimmedNameLength} / {VALIDATION_RULES.NAME_MIN}–{VALIDATION_RULES.NAME_MAX} chars
                      </span>
                    </div>
                    <input
                      id="reg-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={VALIDATION_RULES.NAME_MAX}
                      placeholder="Full legal name (20 to 60 characters)"
                      required
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      required
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="reg-address" className="block text-sm font-medium text-slate-700">
                        Address
                      </label>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {trimmedAddressLength} / {VALIDATION_RULES.ADDRESS_MAX} chars
                      </span>
                    </div>
                    <textarea
                      id="reg-address"
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      maxLength={VALIDATION_RULES.ADDRESS_MAX}
                      placeholder="Street address, city, state, postal code"
                      required
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        maxLength={VALIDATION_RULES.PASSWORD_MAX}
                        placeholder="8–16 characters"
                        required
                        className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-slate-600 sm:grid-cols-3">
                      <li
                        className={`flex items-center gap-1.5 ${
                          passwordChecks.lengthValid ? 'text-emerald-700' : ''
                        }`}
                      >
                        <Check
                          className={`h-3.5 w-3.5 ${
                            passwordChecks.lengthValid ? 'opacity-100' : 'opacity-30'
                          }`}
                        />
                        <span>8–16 characters</span>
                      </li>
                      <li
                        className={`flex items-center gap-1.5 ${
                          passwordChecks.hasUppercase ? 'text-emerald-700' : ''
                        }`}
                      >
                        <Check
                          className={`h-3.5 w-3.5 ${
                            passwordChecks.hasUppercase ? 'opacity-100' : 'opacity-30'
                          }`}
                        />
                        <span>1 uppercase letter</span>
                      </li>
                      <li
                        className={`flex items-center gap-1.5 ${
                          passwordChecks.hasSpecialChar ? 'text-emerald-700' : ''
                        }`}
                      >
                        <Check
                          className={`h-3.5 w-3.5 ${
                            passwordChecks.hasSpecialChar ? 'opacity-100' : 'opacity-30'
                          }`}
                        />
                        <span>1 special character</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                  >
                    {submitting
                      ? 'Creating account...'
                      : activeTab === 'admin-setup'
                        ? 'Complete Admin Setup'
                        : 'Create Account'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
