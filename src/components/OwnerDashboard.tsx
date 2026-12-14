import { useCallback, useEffect, useState } from 'react';
import { KeyRound, LogOut, Search, Star, Store, Users } from 'lucide-react';
import { api, ApiError, type OwnerDashboardData, type UserProfile } from '../lib/api.ts';
import { SortableHeader } from './SortableHeader.tsx';
import { StarRatingDisplay } from './StarRating.tsx';
import { PasswordModal } from './PasswordModal.tsx';

interface OwnerDashboardProps {
  user: UserProfile;
  onLogout: () => void;
}

export function OwnerDashboard({ user, onLogout }: OwnerDashboardProps) {
  const [data, setData] = useState<OwnerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [passwordOpen, setPasswordOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getOwnerDashboard({
        search: search.trim() || undefined,
        sortBy,
        sortDir,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load store dashboard.');
    } finally {
      setLoading(false);
    }
  }, [search, sortBy, sortDir]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDashboard();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            Meridian Store Ratings
          </span>
          <div className="flex items-center gap-6 text-sm text-slate-600">
            <span className="hidden sm:inline truncate max-w-[260px]">
              {user.name}
            </span>
            <button
              type="button"
              onClick={() => setPasswordOpen(true)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-950 whitespace-nowrap shrink-0"
            >
              <KeyRound className="h-4 w-4" />
              <span>Update Password</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div>
          <p className="text-xs font-medium text-slate-500">Store Owner Workspace</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-950">
            Store Performance & Customer Ratings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your average store rating and see every user who submitted feedback for your store.
          </p>
        </div>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* KPI & Distribution Row */}
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Average Store Rating</p>
              <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                <span className="font-mono text-3xl font-bold text-slate-950">
                  {data?.averageRating !== null && data?.averageRating !== undefined
                    ? data.averageRating.toFixed(2)
                    : '—'}
                </span>
                <span className="text-xs text-slate-500">/ 5.00</span>
              </div>
              <div className="mt-2">
                <StarRatingDisplay rating={data?.averageRating ?? null} />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Submitted Ratings</p>
              <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                <span className="font-mono text-3xl font-bold text-slate-950">
                  {data?.totalRatings ?? 0}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500">Total customer reviews received</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Assigned Stores</p>
              <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                <span className="font-mono text-3xl font-bold text-slate-950">
                  {data?.stores.length ?? 0}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 truncate">
                {data?.stores[0]?.name ?? 'No store linked yet'}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
            <p className="text-xs font-medium text-slate-500">Rating Distribution</p>
            <div className="mt-3 space-y-2">
              {[5, 4, 3, 2, 1].map((score) => {
                const count = data?.distribution[score] ?? 0;
                const total = data?.totalRatings ?? 0;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={score} className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="inline-flex w-10 items-center gap-1 font-mono font-medium text-slate-700">
                      <span>{score}</span>
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-slate-900 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-slate-600">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Assigned Stores Breakdown (if 1+ stores) */}
        {data && data.stores.length > 0 && (
          <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Your Storefronts</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {data.stores.map((store) => (
                <div
                  key={store.id}
                  className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-slate-950">{store.name}</p>
                    <p className="text-xs text-slate-500">
                      {store.email} · {store.address}
                    </p>
                  </div>
                  <StarRatingDisplay rating={store.averageRating} count={store.ratingCount} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Users Who Submitted Ratings */}
        <div className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold text-slate-950">
              Users Who Submitted Ratings
            </h2>
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter raters by name, email, or address..."
                className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left">
                <thead className="bg-slate-50">
                  <tr>
                    <SortableHeader
                      label="User Name"
                      field="name"
                      currentSortBy={sortBy}
                      currentSortDir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHeader
                      label="Email"
                      field="email"
                      currentSortBy={sortBy}
                      currentSortDir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHeader
                      label="Address"
                      field="address"
                      currentSortBy={sortBy}
                      currentSortDir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHeader
                      label="Store"
                      field="storeName"
                      currentSortBy={sortBy}
                      currentSortDir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHeader
                      label="Rating"
                      field="rating"
                      currentSortBy={sortBy}
                      currentSortDir={sortDir}
                      onSort={handleSort}
                    />
                    <SortableHeader
                      label="Last Updated"
                      field="updatedAt"
                      currentSortBy={sortBy}
                      currentSortDir={sortDir}
                      onSort={handleSort}
                    />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {loading ? (
                    Array.from({ length: 3 }).map((_, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-4" colSpan={6}>
                          <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                        </td>
                      </tr>
                    ))
                  ) : !data || data.stores.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <Store className="mx-auto h-8 w-8 text-slate-300" />
                        <p className="mt-2 text-sm font-medium text-slate-900">
                          No store assigned to your account yet
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Ask a System Administrator to assign your storefront to see customer ratings.
                        </p>
                      </td>
                    </tr>
                  ) : data.raters.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <Users className="mx-auto h-8 w-8 text-slate-300" />
                        <p className="mt-2 text-sm font-medium text-slate-900">
                          No customer ratings found
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Ratings submitted by users for your store will appear here.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    data.raters.map((rater) => (
                      <tr key={rater.ratingId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 font-medium text-slate-950">{rater.userName}</td>
                        <td className="px-4 py-3.5 text-slate-600">{rater.userEmail}</td>
                        <td className="px-4 py-3.5 text-slate-600 max-w-xs">{rater.userAddress}</td>
                        <td className="px-4 py-3.5 text-slate-700">{rater.storeName}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StarRatingDisplay rating={rater.rating} />
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {rater.updatedAt.slice(0, 10)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      <PasswordModal isOpen={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
