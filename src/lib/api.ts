import type { UserRole } from '../shared/validation.ts';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  address: string;
  role: UserRole;
  createdAt: string;
}

export interface BootstrapStatus {
  needsAdminSetup: boolean;
  envAdminConfigured: boolean;
}

export interface AdminStats {
  totalUsers: number;
  totalStores: number;
  totalRatings: number;
  averagePlatformRating: number | null;
}

export interface AdminUserRow extends UserProfile {
  hasLogin: number;
  storeRating: number | null;
  storeRatingCount: number;
  storeCount: number;
}

export interface AdminUserDetails extends UserProfile {
  hasLogin: number;
  storeRating: number | null;
  totalStoreRatings: number;
  stores: Array<{
    id: number;
    name: string;
    email: string;
    address: string;
    averageRating: number | null;
    ratingCount: number;
  }>;
}

export interface AdminStoreRow {
  id: number;
  name: string;
  email: string;
  address: string;
  ownerId: number | null;
  ownerName: string | null;
  ownerEmail: string | null;
  rating: number | null;
  ratingCount: number;
  createdAt: string;
}

export interface DirectoryStoreRow {
  id: number;
  name: string;
  address: string;
  overallRating: number | null;
  ratingCount: number;
  userRating: number | null;
  userRatedAt: string | null;
}

export interface OwnerDashboardData {
  stores: Array<{
    id: number;
    name: string;
    email: string;
    address: string;
    averageRating: number | null;
    ratingCount: number;
  }>;
  averageRating: number | null;
  totalRatings: number;
  distribution: Record<number, number>;
  raters: Array<{
    ratingId: number;
    userId: number;
    userName: string;
    userEmail: string;
    userAddress: string;
    storeId: number;
    storeName: string;
    rating: number;
    createdAt: string;
    updatedAt: string;
  }>;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string | null>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string | null>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data?.error || 'Request failed. Please try again.',
      res.status,
      data?.fieldErrors,
    );
  }
  return data as T;
}

export const api = {
  getBootstrapStatus: () => request<BootstrapStatus>('/api/auth/bootstrap-status'),

  bootstrapAdmin: (payload: {
    name: string;
    email: string;
    address: string;
    password: string;
  }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    name: string;
    email: string;
    address: string;
    password: string;
  }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: UserProfile }>('/api/auth/me'),

  updatePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ message: string }>('/api/auth/password', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Admin
  getAdminStats: () => request<AdminStats>('/api/admin/stats'),

  getAdminUsers: (params: {
    name?: string;
    email?: string;
    address?: string;
    role?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return request<{ users: AdminUserRow[] }>(`/api/admin/users?${qs.toString()}`);
  },

  getAdminUserDetails: (id: number) =>
    request<{ user: AdminUserDetails }>(`/api/admin/users/${id}`),

  createAdminUser: (payload: {
    name: string;
    email: string;
    address: string;
    password: string;
    role: UserRole;
  }) =>
    request<{ user: AdminUserRow }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminStores: (params: {
    name?: string;
    email?: string;
    address?: string;
    minRating?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return request<{ stores: AdminStoreRow[] }>(`/api/admin/stores?${qs.toString()}`);
  },

  createAdminStore: (payload: {
    name: string;
    email: string;
    address: string;
    ownerId?: number | null;
    createOwner?: {
      name: string;
      email: string;
      address: string;
      password: string;
    } | null;
  }) =>
    request<{ store: AdminStoreRow }>('/api/admin/stores', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Normal User
  getStores: (params: {
    search?: string;
    name?: string;
    address?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return request<{ stores: DirectoryStoreRow[] }>(`/api/stores?${qs.toString()}`);
  },

  submitRating: (storeId: number, rating: number) =>
    request<{
      store: {
        id: number;
        overallRating: number | null;
        ratingCount: number;
        userRating: number;
        userRatedAt: string;
      };
    }>(`/api/stores/${storeId}/rating`, {
      method: 'PUT',
      body: JSON.stringify({ rating }),
    }),

  // Store Owner
  getOwnerDashboard: (params: {
    search?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return request<OwnerDashboardData>(`/api/owner/dashboard?${qs.toString()}`);
  },
};
