import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Plus,
  Star,
  Store,
  Users,
  X,
} from 'lucide-react';
import {
  api,
  ApiError,
  type AdminStats,
  type AdminStoreRow,
  type AdminUserDetails,
  type AdminUserRow,
  type UserProfile,
} from '../lib/api.ts';
import {
  getPasswordChecks,
  ROLE_LABELS,
  validateAddress,
  validateEmail,
  validateName,
  validatePassword,
  VALIDATION_RULES,
  type UserRole,
} from '../shared/validation.ts';
import { SortableHeader } from './SortableHeader.tsx';
import { StarRatingDisplay } from './StarRating.tsx';
import { PasswordModal } from './PasswordModal.tsx';

interface AdminDashboardProps {
  user: UserProfile;
  onLogout: () => void;
}

type AdminSection = 'overview' | 'stores' | 'users';

export function AdminDashboard({ user, onLogout }: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);

  // Stores state
  const [stores, setStores] = useState<AdminStoreRow[]>([]);
  const [storesLoading, setStoresLoading] = useState(true);
  const [storeFilterName, setStoreFilterName] = useState('');
  const [storeFilterEmail, setStoreFilterEmail] = useState('');
  const [storeFilterAddress, setStoreFilterAddress] = useState('');
  const [storeFilterMinRating, setStoreFilterMinRating] = useState('');
  const [storeSortBy, setStoreSortBy] = useState('name');
  const [storeSortDir, setStoreSortDir] = useState<'asc' | 'desc'>('asc');

  // Users state
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [storeOwners, setStoreOwners] = useState<AdminUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [userFilterName, setUserFilterName] = useState('');
  const [userFilterEmail, setUserFilterEmail] = useState('');
  const [userFilterAddress, setUserFilterAddress] = useState('');
  const [userFilterRole, setUserFilterRole] = useState('');
  const [userSortBy, setUserSortBy] = useState('name');
  const [userSortDir, setUserSortDir] = useState<'asc' | 'desc'>('asc');

  const [error, setError] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);

  // Modals
  const [showAddUser, setShowAddUser] = useState(false);
  const [showAddStore, setShowAddStore] = useState(false);
  const [selectedUserDetails, setSelectedUserDetails] = useState<AdminUserDetails | null>(null);
  const [loadingUserDetails, setLoadingUserDetails] = useState(false);

  // Add User Form
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserAddress, setNewUserAddress] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('user');
  const [showNewUserPass, setShowNewUserPass] = useState(false);
  const [userSubmitError, setUserSubmitError] = useState<string | null>(null);
  const [submittingUser, setSubmittingUser] = useState(false);

  // Add Store Form
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreEmail, setNewStoreEmail] = useState('');
  const [newStoreAddress, setNewStoreAddress] = useState('');
  const [ownerMode, setOwnerMode] = useState<'none' | 'existing' | 'create'>('existing');
  const [selectedOwnerId, setSelectedOwnerId] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerAddress, setOwnerAddress] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showOwnerPass, setShowOwnerPass] = useState(false);
  const [storeSubmitError, setStoreSubmitError] = useState<string | null>(null);
  const [submittingStore, setSubmittingStore] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const data = await api.getAdminStats();
      setStats(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load dashboard stats.');
    }
  }, []);

  const loadStoreOwners = useCallback(async () => {
    try {
      const res = await api.getAdminUsers({ role: 'store_owner', sortBy: 'name', sortDir: 'asc' });
      setStoreOwners(res.users);
    } catch {
      // Handled via main error banner if needed
    }
  }, []);

  const loadStores = useCallback(async () => {
    setStoresLoading(true);
    try {
      const res = await api.getAdminStores({
        name: storeFilterName.trim() || undefined,
        email: storeFilterEmail.trim() || undefined,
        address: storeFilterAddress.trim() || undefined,
        minRating: storeFilterMinRating || undefined,
        sortBy: storeSortBy,
        sortDir: storeSortDir,
      });
      setStores(res.stores);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load stores.');
    } finally {
      setStoresLoading(false);
    }
  }, [
    storeFilterName,
    storeFilterEmail,
    storeFilterAddress,
    storeFilterMinRating,
    storeSortBy,
    storeSortDir,
  ]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await api.getAdminUsers({
        name: userFilterName.trim() || undefined,
        email: userFilterEmail.trim() || undefined,
        address: userFilterAddress.trim() || undefined,
        role: userFilterRole || undefined,
        sortBy: userSortBy,
        sortDir: userSortDir,
      });
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load users.');
    } finally {
      setUsersLoading(false);
    }
  }, [userFilterName, userFilterEmail, userFilterAddress, userFilterRole, userSortBy, userSortDir]);

  useEffect(() => {
    loadStats();
    loadStoreOwners();
  }, [loadStats, loadStoreOwners]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadStores();
    }, 150);
    return () => clearTimeout(t);
  }, [loadStores]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadUsers();
    }, 150);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const handleStoreSort = (field: string) => {
    if (storeSortBy === field) {
      setStoreSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setStoreSortBy(field);
      setStoreSortDir('asc');
    }
  };

  const handleUserSort = (field: string) => {
    if (userSortBy === field) {
      setUserSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setUserSortBy(field);
      setUserSortDir('asc');
    }
  };

  const openUserDetails = async (userId: number) => {
    setLoadingUserDetails(true);
    setSelectedUserDetails(null);
    try {
      const res = await api.getAdminUserDetails(userId);
      setSelectedUserDetails(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load user details.');
    } finally {
      setLoadingUserDetails(false);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setUserSubmitError(null);

    const nameErr = validateName(newUserName);
    const emailErr = validateEmail(newUserEmail);
    const addressErr = validateAddress(newUserAddress);
    const passErr = validatePassword(newUserPassword);

    if (nameErr || emailErr || addressErr || passErr) {
      setUserSubmitError(nameErr || emailErr || addressErr || passErr);
      return;
    }

    setSubmittingUser(true);
    try {
      await api.createAdminUser({
        name: newUserName.trim(),
        email: newUserEmail.trim(),
        address: newUserAddress.trim(),
        password: newUserPassword,
        role: newUserRole,
      });
      setShowAddUser(false);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserAddress('');
      setNewUserPassword('');
      setNewUserRole('user');
      await Promise.all([loadStats(), loadUsers(), loadStoreOwners()]);
    } catch (err) {
      setUserSubmitError(err instanceof ApiError ? err.message : 'Failed to create user.');
    } finally {
      setSubmittingUser(false);
    }
  };

  const handleCreateStore = async (e: FormEvent) => {
    e.preventDefault();
    setStoreSubmitError(null);

    const nameErr = validateName(newStoreName);
    const emailErr = validateEmail(newStoreEmail);
    const addressErr = validateAddress(newStoreAddress);
    if (nameErr || emailErr || addressErr) {
      setStoreSubmitError(nameErr || emailErr || addressErr);
      return;
    }

    let createOwnerPayload: {
      name: string;
      email: string;
      address: string;
      password: string;
    } | null = null;

    if (ownerMode === 'create') {
      const oNameErr = validateName(ownerName);
      const oEmailErr = validateEmail(ownerEmail);
      const oAddressErr = validateAddress(ownerAddress);
      const oPassErr = validatePassword(ownerPassword);
      if (oNameErr || oEmailErr || oAddressErr || oPassErr) {
        setStoreSubmitError(
          `Store Owner error: ${oNameErr || oEmailErr || oAddressErr || oPassErr}`,
        );
        return;
      }
      createOwnerPayload = {
        name: ownerName.trim(),
        email: ownerEmail.trim(),
        address: ownerAddress.trim(),
        password: ownerPassword,
      };
    }

    setSubmittingStore(true);
    try {
      await api.createAdminStore({
        name: newStoreName.trim(),
        email: newStoreEmail.trim(),
        address: newStoreAddress.trim(),
        ownerId: ownerMode === 'existing' && selectedOwnerId ? Number(selectedOwnerId) : null,
        createOwner: createOwnerPayload,
      });
      setShowAddStore(false);
      setNewStoreName('');
      setNewStoreEmail('');
      setNewStoreAddress('');
      setSelectedOwnerId('');
      setOwnerName('');
      setOwnerEmail('');
      setOwnerAddress('');
      setOwnerPassword('');
      await Promise.all([loadStats(), loadStores(), loadUsers(), loadStoreOwners()]);
    } catch (err) {
      setStoreSubmitError(err instanceof ApiError ? err.message : 'Failed to create store.');
    } finally {
      setSubmittingStore(false);
    }
  };

  const sectionLabel =
    section === 'overview'
      ? 'Overview'
      : section === 'stores'
        ? 'Stores Directory'
        : 'Users Directory';

  const newUserPassChecks = getPasswordChecks(newUserPassword);
  const ownerPassChecks = getPasswordChecks(ownerPassword);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="border-b border-slate-200 bg-white lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="pb-5 border-b border-slate-200">
              <span className="font-display text-lg font-bold tracking-tight text-slate-950">
                Meridian Store Ratings
              </span>
              <p className="mt-1 text-xs text-slate-500">System Administration</p>
            </div>

            <nav className="mt-5 flex gap-2 overflow-x-auto lg:flex-col" aria-label="Admin sections">
              <button
                type="button"
                onClick={() => setSection('overview')}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  section === 'overview'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Overview</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('stores')}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  section === 'stores'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                <Store className="h-4 w-4" />
                <span>Stores Directory</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('users')}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  section === 'users'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                <Users className="h-4 w-4" />
                <span>Users Directory</span>
              </button>
            </nav>
          </div>

          <div className="hidden lg:block border-t border-slate-200 pt-4">
            <p className="text-xs font-medium text-slate-900 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <span>Administration</span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-slate-950">{sectionLabel}</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setStoreSubmitError(null);
                  setShowAddStore(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Store</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserSubmitError(null);
                  setShowAddUser(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add User</span>
              </button>
              <button
                type="button"
                onClick={() => setPasswordOpen(true)}
                aria-label="Update Password"
                title="Update Password"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Password</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {error && (
            <div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {section === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
                  Platform Overview
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Monitor total registered users, stores, and submitted ratings across the platform.
                </p>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Users</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-slate-950 tabular-nums">
                    {stats?.totalUsers ?? 0}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Admins, store owners, and normal users
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Stores</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-slate-950 tabular-nums">
                    {stats?.totalStores ?? 0}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">Active registered storefronts</p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Submitted Ratings</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-slate-950 tabular-nums">
                    {stats?.totalRatings ?? 0}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">Verified 1-to-5 user ratings</p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Platform Average Rating</p>
                  <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                    <span className="font-mono text-3xl font-bold text-slate-950">
                      {stats?.averagePlatformRating !== null &&
                      stats?.averagePlatformRating !== undefined
                        ? stats.averagePlatformRating.toFixed(2)
                        : '—'}
                    </span>
                    <span className="text-xs text-slate-500">/ 5.00</span>
                  </div>
                  <div className="mt-1.5">
                    <StarRatingDisplay rating={stats?.averagePlatformRating ?? null} />
                  </div>
                </div>
              </div>

              {/* Preview Tables */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <h2 className="text-sm font-semibold text-slate-950">Registered Stores</h2>
                    <button
                      type="button"
                      onClick={() => setSection('stores')}
                      className="text-xs font-medium text-slate-600 hover:text-slate-950"
                    >
                      View all stores
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {stores.slice(0, 5).map((store) => (
                      <div
                        key={store.id}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-950 truncate">{store.name}</p>
                          <p className="text-xs text-slate-500 truncate">{store.address}</p>
                        </div>
                        <StarRatingDisplay rating={store.rating} count={store.ratingCount} />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <h2 className="text-sm font-semibold text-slate-950">Registered Users</h2>
                    <button
                      type="button"
                      onClick={() => setSection('users')}
                      className="text-xs font-medium text-slate-600 hover:text-slate-950"
                    >
                      View all users
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {users.slice(0, 5).map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => openUserDetails(u.id)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-sm hover:bg-slate-50 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-950 truncate">{u.name}</p>
                          <p className="text-xs text-slate-500 truncate">{u.email}</p>
                        </div>
                        <span className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
                          {ROLE_LABELS[u.role]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {section === 'stores' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
                    Stores Directory
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Filter registered stores by name, email, address, or rating and sort any column.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStoreSubmitError(null);
                    setShowAddStore(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add New Store</span>
                </button>
              </div>

              {/* Filter Bar */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  type="text"
                  value={storeFilterName}
                  onChange={(e) => setStoreFilterName(e.target.value)}
                  placeholder="Filter by store name..."
                  aria-label="Filter stores by name"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={storeFilterEmail}
                  onChange={(e) => setStoreFilterEmail(e.target.value)}
                  placeholder="Filter by email..."
                  aria-label="Filter stores by email"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={storeFilterAddress}
                  onChange={(e) => setStoreFilterAddress(e.target.value)}
                  placeholder="Filter by address..."
                  aria-label="Filter stores by address"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <select
                  value={storeFilterMinRating}
                  onChange={(e) => setStoreFilterMinRating(e.target.value)}
                  aria-label="Filter stores by minimum rating"
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">All Ratings</option>
                  <option value="4">4.0+ Stars</option>
                  <option value="3">3.0+ Stars</option>
                  <option value="2">2.0+ Stars</option>
                  <option value="1">1.0+ Stars</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setStoreFilterName('');
                    setStoreFilterEmail('');
                    setStoreFilterAddress('');
                    setStoreFilterMinRating('');
                  }}
                  className="rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  Clear Filters
                </button>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left">
                    <thead className="bg-slate-50">
                      <tr>
                        <SortableHeader
                          label="Name"
                          field="name"
                          currentSortBy={storeSortBy}
                          currentSortDir={storeSortDir}
                          onSort={handleStoreSort}
                        />
                        <SortableHeader
                          label="Email"
                          field="email"
                          currentSortBy={storeSortBy}
                          currentSortDir={storeSortDir}
                          onSort={handleStoreSort}
                        />
                        <SortableHeader
                          label="Address"
                          field="address"
                          currentSortBy={storeSortBy}
                          currentSortDir={storeSortDir}
                          onSort={handleStoreSort}
                        />
                        <SortableHeader
                          label="Rating"
                          field="rating"
                          currentSortBy={storeSortBy}
                          currentSortDir={storeSortDir}
                          onSort={handleStoreSort}
                        />
                        <th
                          scope="col"
                          className="px-4 py-3 text-left text-xs font-semibold tracking-wide text-slate-600"
                        >
                          Owner
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {storesLoading ? (
                        Array.from({ length: 4 }).map((_, idx) => (
                          <tr key={idx}>
                            <td colSpan={5} className="px-4 py-4">
                              <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                            </td>
                          </tr>
                        ))
                      ) : stores.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center">
                            <Store className="mx-auto h-8 w-8 text-slate-300" />
                            <p className="mt-2 text-sm font-medium text-slate-900">
                              No stores match your filters
                            </p>
                          </td>
                        </tr>
                      ) : (
                        stores.map((store) => (
                          <tr key={store.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3.5 font-medium text-slate-950">{store.name}</td>
                            <td className="px-4 py-3.5 text-slate-600">{store.email}</td>
                            <td className="px-4 py-3.5 text-slate-600 max-w-xs">{store.address}</td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <StarRatingDisplay rating={store.rating} count={store.ratingCount} />
                            </td>
                            <td className="px-4 py-3.5 text-slate-600">
                              {store.ownerName || (
                                <span className="text-xs text-slate-400">Unassigned</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'users' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
                    Users Directory
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Filter users by name, email, address, and role. Select any user to view full details.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserSubmitError(null);
                    setShowAddUser(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add New User</span>
                </button>
              </div>

              {/* Filter Bar */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  type="text"
                  value={userFilterName}
                  onChange={(e) => setUserFilterName(e.target.value)}
                  placeholder="Filter by name..."
                  aria-label="Filter users by name"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={userFilterEmail}
                  onChange={(e) => setUserFilterEmail(e.target.value)}
                  placeholder="Filter by email..."
                  aria-label="Filter users by email"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={userFilterAddress}
                  onChange={(e) => setUserFilterAddress(e.target.value)}
                  placeholder="Filter by address..."
                  aria-label="Filter users by address"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <select
                  value={userFilterRole}
                  onChange={(e) => setUserFilterRole(e.target.value)}
                  aria-label="Filter users by role"
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">All Roles</option>
                  <option value="user">Normal User</option>
                  <option value="admin">System Administrator</option>
                  <option value="store_owner">Store Owner</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setUserFilterName('');
                    setUserFilterEmail('');
                    setUserFilterAddress('');
                    setUserFilterRole('');
                  }}
                  className="rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  Clear Filters
                </button>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left">
                    <thead className="bg-slate-50">
                      <tr>
                        <SortableHeader
                          label="Name"
                          field="name"
                          currentSortBy={userSortBy}
                          currentSortDir={userSortDir}
                          onSort={handleUserSort}
                        />
                        <SortableHeader
                          label="Email"
                          field="email"
                          currentSortBy={userSortBy}
                          currentSortDir={userSortDir}
                          onSort={handleUserSort}
                        />
                        <SortableHeader
                          label="Address"
                          field="address"
                          currentSortBy={userSortBy}
                          currentSortDir={userSortDir}
                          onSort={handleUserSort}
                        />
                        <SortableHeader
                          label="Role"
                          field="role"
                          currentSortBy={userSortBy}
                          currentSortDir={userSortDir}
                          onSort={handleUserSort}
                        />
                        <SortableHeader
                          label="Store Rating"
                          field="rating"
                          currentSortBy={userSortBy}
                          currentSortDir={userSortDir}
                          onSort={handleUserSort}
                        />
                        <th
                          scope="col"
                          className="px-4 py-3 text-right text-xs font-semibold tracking-wide text-slate-600"
                        >
                          Details
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {usersLoading ? (
                        Array.from({ length: 4 }).map((_, idx) => (
                          <tr key={idx}>
                            <td colSpan={6} className="px-4 py-4">
                              <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                            </td>
                          </tr>
                        ))
                      ) : users.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-6 py-12 text-center">
                            <Users className="mx-auto h-8 w-8 text-slate-300" />
                            <p className="mt-2 text-sm font-medium text-slate-900">
                              No users match your filters
                            </p>
                          </td>
                        </tr>
                      ) : (
                        users.map((u) => (
                          <tr
                            key={u.id}
                            onClick={() => openUserDetails(u.id)}
                            className="cursor-pointer hover:bg-slate-50/70 transition-colors"
                          >
                            <td className="px-4 py-3.5 font-medium text-slate-950">{u.name}</td>
                            <td className="px-4 py-3.5 text-slate-600">{u.email}</td>
                            <td className="px-4 py-3.5 text-slate-600 max-w-xs">{u.address}</td>
                            <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                              {ROLE_LABELS[u.role]}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              {u.role === 'store_owner' ? (
                                <StarRatingDisplay
                                  rating={u.storeRating}
                                  count={u.storeRatingCount}
                                  emptyLabel="No store ratings"
                                />
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openUserDetails(u.id);
                                }}
                                className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add User Modal */}
      {showAddUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-user-title"
        >
          <div className="my-8 w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 id="add-user-title" className="text-lg font-semibold text-slate-950">
                  Add New User
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Create a Normal User, System Administrator, or Store Owner account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUser(false)}
                aria-label="Close modal"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="mt-5 space-y-4">
              {userSubmitError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  {userSubmitError}
                </div>
              )}

              <div>
                <label htmlFor="add-user-role" className="block text-sm font-medium text-slate-700">
                  User Role
                </label>
                <select
                  id="add-user-role"
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                  className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="user">Normal User</option>
                  <option value="admin">System Administrator</option>
                  <option value="store_owner">Store Owner</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="add-user-name" className="block text-sm font-medium text-slate-700">
                    Full Name
                  </label>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {newUserName.trim().length} / {VALIDATION_RULES.NAME_MIN}–{VALIDATION_RULES.NAME_MAX}
                  </span>
                </div>
                <input
                  id="add-user-name"
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  maxLength={VALIDATION_RULES.NAME_MAX}
                  placeholder="20 to 60 characters"
                  required
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-user-email" className="block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="add-user-email"
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="user@example.com"
                  required
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="add-user-address" className="block text-sm font-medium text-slate-700">
                    Address
                  </label>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {newUserAddress.trim().length} / {VALIDATION_RULES.ADDRESS_MAX}
                  </span>
                </div>
                <textarea
                  id="add-user-address"
                  rows={2}
                  value={newUserAddress}
                  onChange={(e) => setNewUserAddress(e.target.value)}
                  maxLength={VALIDATION_RULES.ADDRESS_MAX}
                  required
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-user-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="add-user-password"
                    type={showNewUserPass ? 'text' : 'password'}
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    maxLength={VALIDATION_RULES.PASSWORD_MAX}
                    required
                    className="w-full rounded-md border border-slate-300 px-3 py-2 pr-10 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewUserPass((v) => !v)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                  >
                    {showNewUserPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-slate-600 sm:grid-cols-3">
                  <li className={`flex items-center gap-1 ${newUserPassChecks.lengthValid ? 'text-emerald-700' : ''}`}>
                    <Check className={`h-3.5 w-3.5 ${newUserPassChecks.lengthValid ? 'opacity-100' : 'opacity-30'}`} />
                    <span>8–16 chars</span>
                  </li>
                  <li className={`flex items-center gap-1 ${newUserPassChecks.hasUppercase ? 'text-emerald-700' : ''}`}>
                    <Check className={`h-3.5 w-3.5 ${newUserPassChecks.hasUppercase ? 'opacity-100' : 'opacity-30'}`} />
                    <span>1 uppercase</span>
                  </li>
                  <li className={`flex items-center gap-1 ${newUserPassChecks.hasSpecialChar ? 'text-emerald-700' : ''}`}>
                    <Check className={`h-3.5 w-3.5 ${newUserPassChecks.hasSpecialChar ? 'opacity-100' : 'opacity-30'}`} />
                    <span>1 special char</span>
                  </li>
                </ul>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingUser}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {submittingUser ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Store Modal */}
      {showAddStore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-store-title"
        >
          <div className="my-8 w-full max-w-xl rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 id="add-store-title" className="text-lg font-semibold text-slate-950">
                  Register New Store
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Add a storefront to the directory and optionally link or create a Store Owner account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddStore(false)}
                aria-label="Close modal"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateStore} className="mt-5 space-y-4">
              {storeSubmitError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  {storeSubmitError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="add-store-name" className="block text-sm font-medium text-slate-700">
                    Store Name
                  </label>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {newStoreName.trim().length} / {VALIDATION_RULES.NAME_MIN}–{VALIDATION_RULES.NAME_MAX}
                  </span>
                </div>
                <input
                  id="add-store-name"
                  type="text"
                  value={newStoreName}
                  onChange={(e) => setNewStoreName(e.target.value)}
                  maxLength={VALIDATION_RULES.NAME_MAX}
                  placeholder="Store name (20 to 60 characters)"
                  required
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-store-email" className="block text-sm font-medium text-slate-700">
                  Store Email
                </label>
                <input
                  id="add-store-email"
                  type="email"
                  value={newStoreEmail}
                  onChange={(e) => setNewStoreEmail(e.target.value)}
                  placeholder="contact@storefront.com"
                  required
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="add-store-address" className="block text-sm font-medium text-slate-700">
                    Store Address
                  </label>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {newStoreAddress.trim().length} / {VALIDATION_RULES.ADDRESS_MAX}
                  </span>
                </div>
                <textarea
                  id="add-store-address"
                  rows={2}
                  value={newStoreAddress}
                  onChange={(e) => setNewStoreAddress(e.target.value)}
                  maxLength={VALIDATION_RULES.ADDRESS_MAX}
                  required
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              {/* Store Owner Assignment */}
              <div className="border-t border-slate-200 pt-4">
                <p className="text-sm font-medium text-slate-900">Store Owner Assignment</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setOwnerMode('existing')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium border ${
                      ownerMode === 'existing'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Existing Owner
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnerMode('create')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium border ${
                      ownerMode === 'create'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Create New Owner Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnerMode('none')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium border ${
                      ownerMode === 'none'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Unassigned
                  </button>
                </div>

                {ownerMode === 'existing' && (
                  <div className="mt-3">
                    <select
                      value={selectedOwnerId}
                      onChange={(e) => setSelectedOwnerId(e.target.value)}
                      aria-label="Select existing Store Owner"
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="">Select a Store Owner...</option>
                      {storeOwners.map((owner) => (
                        <option key={owner.id} value={owner.id}>
                          {owner.name} ({owner.email})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {ownerMode === 'create' && (
                  <div className="mt-3 space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="owner-name" className="block text-xs font-medium text-slate-700">
                          Owner Full Name
                        </label>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {ownerName.trim().length} / {VALIDATION_RULES.NAME_MIN}–{VALIDATION_RULES.NAME_MAX}
                        </span>
                      </div>
                      <input
                        id="owner-name"
                        type="text"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        maxLength={VALIDATION_RULES.NAME_MAX}
                        placeholder="Owner name (20–60 chars)"
                        required
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="owner-email" className="block text-xs font-medium text-slate-700">
                        Owner Login Email
                      </label>
                      <input
                        id="owner-email"
                        type="email"
                        value={ownerEmail}
                        onChange={(e) => setOwnerEmail(e.target.value)}
                        placeholder="owner@storefront.com"
                        required
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="owner-address" className="block text-xs font-medium text-slate-700">
                        Owner Address
                      </label>
                      <input
                        id="owner-address"
                        type="text"
                        value={ownerAddress}
                        onChange={(e) => setOwnerAddress(e.target.value)}
                        maxLength={VALIDATION_RULES.ADDRESS_MAX}
                        required
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="owner-password" className="block text-xs font-medium text-slate-700">
                        Owner Login Password
                      </label>
                      <div className="relative mt-1">
                        <input
                          id="owner-password"
                          type={showOwnerPass ? 'text' : 'password'}
                          value={ownerPassword}
                          onChange={(e) => setOwnerPassword(e.target.value)}
                          maxLength={VALIDATION_RULES.PASSWORD_MAX}
                          required
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 pr-9 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOwnerPass((v) => !v)}
                          className="absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-400 hover:text-slate-700"
                        >
                          {showOwnerPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      <ul className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-600">
                        <li className={ownerPassChecks.lengthValid ? 'text-emerald-700' : ''}>
                          8–16 chars
                        </li>
                        <li className={ownerPassChecks.hasUppercase ? 'text-emerald-700' : ''}>
                          1 uppercase
                        </li>
                        <li className={ownerPassChecks.hasSpecialChar ? 'text-emerald-700' : ''}>
                          1 special char
                        </li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddStore(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingStore}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {submittingStore ? 'Registering...' : 'Register Store'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Details Modal */}
      {(selectedUserDetails || loadingUserDetails) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-details-title"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 id="user-details-title" className="text-lg font-semibold text-slate-950">
                  User Profile Details
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Complete account information and role-specific metrics.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserDetails(null)}
                aria-label="Close user details"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {loadingUserDetails || !selectedUserDetails ? (
              <div className="py-8 space-y-3">
                <div className="h-5 w-2/3 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
                <div className="h-12 w-full animate-pulse rounded bg-slate-100" />
              </div>
            ) : (
              <div className="mt-5 space-y-4 text-sm">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Full Name</p>
                    <p className="mt-1 font-medium text-slate-950">{selectedUserDetails.name}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Role</p>
                    <p className="mt-1 font-medium text-slate-950">
                      {ROLE_LABELS[selectedUserDetails.role]}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Email</p>
                    <p className="mt-1 text-slate-700">{selectedUserDetails.email}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Member Since</p>
                    <p className="mt-1 font-mono text-xs text-slate-700 tabular-nums">
                      {selectedUserDetails.createdAt.slice(0, 10)}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500">Address</p>
                  <p className="mt-1 text-slate-700">{selectedUserDetails.address}</p>
                </div>

                {selectedUserDetails.role === 'store_owner' && (
                  <div className="border-t border-slate-200 pt-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-slate-500">Store Owner Rating</p>
                      <div className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-slate-950 tabular-nums">
                        <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                        <span>
                          {selectedUserDetails.storeRating !== null
                            ? `${selectedUserDetails.storeRating.toFixed(2)} / 5.00`
                            : 'No ratings yet'}
                        </span>
                        <span className="text-xs font-normal text-slate-500">
                          ({selectedUserDetails.totalStoreRatings})
                        </span>
                      </div>
                    </div>

                    {selectedUserDetails.stores.length > 0 && (
                      <div className="mt-3 space-y-2">
                        <p className="text-xs font-medium text-slate-500">Managed Storefronts</p>
                        <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                          {selectedUserDetails.stores.map((st) => (
                            <div
                              key={st.id}
                              className="flex items-center justify-between gap-3 px-3 py-2.5"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 truncate">{st.name}</p>
                                <p className="text-xs text-slate-500 truncate">{st.address}</p>
                              </div>
                              <StarRatingDisplay
                                rating={st.averageRating}
                                count={st.ratingCount}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => setSelectedUserDetails(null)}
                    className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <PasswordModal isOpen={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
