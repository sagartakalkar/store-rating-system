import { useCallback, useEffect, useState } from 'react';
import { KeyRound, LogOut, Search, Store, X } from 'lucide-react';
import { api, ApiError, type DirectoryStoreRow, type UserProfile } from '../lib/api.ts';
import { SortableHeader } from './SortableHeader.tsx';
import { StarRatingDisplay, StarRatingInput } from './StarRating.tsx';
import { PasswordModal } from './PasswordModal.tsx';

interface UserDashboardProps {
  user: UserProfile;
  onLogout: () => void;
}

export function UserDashboard({ user, onLogout }: UserDashboardProps) {
  const [stores, setStores] = useState<DirectoryStoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [ratingTarget, setRatingTarget] = useState<DirectoryStoreRow | null>(null);
  const [selectedScore, setSelectedScore] = useState<number>(5);
  const [savingRating, setSavingRating] = useState(false);
  const [ratingError, setRatingError] = useState<string | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);

  const loadStores = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getStores({
        search: search.trim() || undefined,
        sortBy,
        sortDir,
      });
      setStores(res.stores);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load stores.');
    } finally {
      setLoading(false);
    }
  }, [search, sortBy, sortDir]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStores();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadStores]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const openRatingModal = (store: DirectoryStoreRow) => {
    setRatingTarget(store);
    setSelectedScore(store.userRating ?? 5);
    setRatingError(null);
  };

  const handleSaveRating = async () => {
    if (!ratingTarget) return;
    setSavingRating(true);
    setRatingError(null);
    try {
      const res = await api.submitRating(ratingTarget.id, selectedScore);
      setStores((prev) =>
        prev.map((s) =>
          s.id === ratingTarget.id
            ? {
                ...s,
                overallRating: res.store.overallRating,
                ratingCount: res.store.ratingCount,
                userRating: res.store.userRating,
                userRatedAt: res.store.userRatedAt,
              }
            : s,
        ),
      );
      setRatingTarget(null);
    } catch (err) {
      setRatingError(err instanceof ApiError ? err.message : 'Unable to submit rating.');
    } finally {
      setSavingRating(false);
    }
  };

  const handleInlineRating = async (store: DirectoryStoreRow, score: number) => {
    try {
      const res = await api.submitRating(store.id, score);
      setStores((prev) =>
        prev.map((s) =>
          s.id === store.id
            ? {
                ...s,
                overallRating: res.store.overallRating,
                ratingCount: res.store.ratingCount,
                userRating: res.store.userRating,
                userRatedAt: res.store.userRatedAt,
              }
            : s,
        ),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit rating.');
    }
  };

  const ratedCount = stores.filter((s) => s.userRating !== null).length;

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
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Store Directory</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-950">
              Registered Stores
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse registered storefronts, search by name or address, and submit or update your 1–5 rating.
            </p>
          </div>

          <div className="flex items-center gap-6 text-sm text-slate-600 tabular-nums">
            <div>
              <span className="text-slate-500">Available Stores: </span>
              <span className="font-mono font-semibold text-slate-950">{stores.length}</span>
            </div>
            <span aria-hidden="true" className="text-slate-300">
              |
            </span>
            <div>
              <span className="text-slate-500">Rated by You: </span>
              <span className="font-mono font-semibold text-slate-950">{ratedCount}</span>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stores by store name or street address..."
              aria-label="Search stores by name or address"
              className="w-full rounded-md border border-slate-300 bg-white py-2.5 pl-10 pr-20 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Store Listings Table */}
        <div className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left">
              <thead className="bg-slate-50">
                <tr>
                  <SortableHeader
                    label="Store Name"
                    field="name"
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
                    label="Overall Rating"
                    field="overallRating"
                    currentSortBy={sortBy}
                    currentSortDir={sortDir}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    label="Your Rating"
                    field="userRating"
                    currentSortBy={sortBy}
                    currentSortDir={sortDir}
                    onSort={handleSort}
                  />
                  <th
                    scope="col"
                    className="px-4 py-3 text-right text-xs font-semibold tracking-wide text-slate-600"
                  >
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {loading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-4" colSpan={5}>
                        <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : stores.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <Store className="mx-auto h-8 w-8 text-slate-300" />
                      <p className="mt-2 text-sm font-medium text-slate-900">No stores match your search</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try adjusting your search keywords for store name or address.
                      </p>
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          className="mt-4 rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Reset Search
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  stores.map((store) => (
                    <tr key={store.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-medium text-slate-950">{store.name}</td>
                      <td className="px-4 py-3.5 text-slate-600 max-w-xs">{store.address}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StarRatingDisplay rating={store.overallRating} count={store.ratingCount} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <StarRatingInput
                            size="sm"
                            value={store.userRating}
                            onChange={(val) => handleInlineRating(store, val)}
                          />
                          <span className="font-mono text-xs text-slate-600 tabular-nums">
                            {store.userRating !== null ? `${store.userRating}/5` : 'Not rated'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openRatingModal(store)}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            store.userRating !== null
                              ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                              : 'bg-slate-900 text-white hover:bg-slate-800'
                          }`}
                        >
                          {store.userRating !== null ? 'Modify Rating' : 'Submit Rating'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Rating Modal */}
      {ratingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rate-store-title"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 id="rate-store-title" className="text-lg font-semibold text-slate-950">
                  {ratingTarget.userRating !== null ? 'Modify Store Rating' : 'Submit Store Rating'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{ratingTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                aria-label="Close modal"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {ratingError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {ratingError}
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-slate-500">Address</p>
                <p className="mt-1 text-sm text-slate-700">{ratingTarget.address}</p>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-medium text-slate-800">Select your rating (1 to 5)</p>
                <div className="mt-3 flex items-center justify-between">
                  <StarRatingInput value={selectedScore} onChange={setSelectedScore} />
                  <span className="font-mono text-lg font-semibold text-slate-950 tabular-nums">
                    {selectedScore} / 5
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingRating}
                onClick={handleSaveRating}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {savingRating
                  ? 'Saving...'
                  : ratingTarget.userRating !== null
                    ? 'Update Rating'
                    : 'Submit Rating'}
              </button>
            </div>
          </div>
        </div>
      )}

      <PasswordModal isOpen={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
