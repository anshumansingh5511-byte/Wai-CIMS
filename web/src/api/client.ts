import type {
  CityHealth,
  CityStatus,
  Complaint,
  OpsCamera,
  OpsEvent,
  OpsStats,
  PublicAlert,
  PublicMapZone,
  SystemSettings,
  TokenResponse,
  User,
} from './types';

import { demoRequest } from './demoStore';

const CONFIGURED_API_BASE = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE = CONFIGURED_API_BASE ? CONFIGURED_API_BASE.replace(/\/$/, '') : '/api/v1';

export function isDemoMode(): boolean {
  if (CONFIGURED_API_BASE) return false;
  if (import.meta.env.VITE_DEMO_MODE === 'true') return true;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')) {
    return true;
  }
  return false;
}

export const TOKEN_STORAGE_KEY = 'wai_cims_tokens';

export interface StoredTokens {
  access_token: string;
  refresh_token: string;
  user: User;
}

export function getStoredTokens(): StoredTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredTokens) : null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens: StoredTokens | null): void {
  if (!tokens) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return;
  }
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

let refreshInFlight: Promise<string | null> | null = null;

async function tryRefreshToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  const stored = getStoredTokens();
  if (!stored?.refresh_token) return null;

  refreshInFlight = (async () => {
    try {
      const resp = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: stored.refresh_token }),
      });
      if (!resp.ok) {
        setStoredTokens(null);
        return null;
      }
      const data = (await resp.json()) as TokenResponse;
      setStoredTokens({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        user: data.user,
      });
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  if (isDemoMode()) {
    return demoRequest<T>(path, options);
  }
  const { auth = true, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);
  if (!(rest.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const stored = getStoredTokens();
  if (auth && stored?.access_token) {
    headers.set('Authorization', `Bearer ${stored.access_token}`);
  }

  let response = await fetch(`${API_BASE}${path}`, { ...rest, headers });

  if (response.status === 401 && auth && stored?.refresh_token) {
    const newAccess = await tryRefreshToken();
    if (newAccess) {
      headers.set('Authorization', `Bearer ${newAccess}`);
      response = await fetch(`${API_BASE}${path}`, { ...rest, headers });
    }
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (typeof body?.detail === 'string') {
        detail = body.detail;
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

export const api = {
  // Auth
  requestOtp: (phone: string) =>
    apiRequest<{ message: string; expires_in_seconds: number; dev_otp_hint?: string }>(
      '/auth/otp/request',
      { method: 'POST', auth: false, body: JSON.stringify({ phone }) },
    ),
  verifyOtp: (phone: string, otp: string, name?: string) =>
    apiRequest<TokenResponse>('/auth/otp/verify', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ phone, otp, name }),
    }),
  loginStaff: (email: string, password: string) =>
    apiRequest<TokenResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password }),
    }),
  getMe: () => apiRequest<User>('/auth/me'),
  updateMe: (payload: Partial<Pick<User, 'name' | 'preferred_language' | 'notifications_enabled'>>) =>
    apiRequest<User>('/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }),

  // Citizen public
  getCityStatus: () => apiRequest<CityStatus>('/public/city-status', { auth: false }),
  getPublicAlerts: (category?: string) => {
    const q = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
    return apiRequest<PublicAlert[]>(`/public/alerts${q}`, { auth: false });
  },
  getPublicAlert: (id: string) => apiRequest<PublicAlert>(`/public/alerts/${id}`, { auth: false }),
  getPublicMap: () => apiRequest<PublicMapZone[]>('/public/map', { auth: false }),
  getCityHealth: () => apiRequest<CityHealth>('/public/health', { auth: false }),

  // Complaints
  createComplaint: (formData: FormData) =>
    apiRequest<Complaint>('/complaints', { method: 'POST', body: formData }),
  getMyComplaints: () => apiRequest<Complaint[]>('/complaints/mine'),
  getComplaint: (id: string) => apiRequest<Complaint>(`/complaints/${id}`),

  // Command center ops
  getOpsStats: () => apiRequest<OpsStats>('/ops/stats'),
  getOpsEvents: (params?: { status?: string; q?: string }) => {
    const search = new URLSearchParams();
    if (params?.status) search.set('status', params.status);
    if (params?.q) search.set('q', params.q);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return apiRequest<OpsEvent[]>(`/ops/events${qs}`);
  },
  confirmOpsEvent: (id: string) =>
    apiRequest<OpsEvent>(`/ops/events/${id}/confirm`, { method: 'POST' }),
  dismissOpsEvent: (id: string) =>
    apiRequest<OpsEvent>(`/ops/events/${id}/dismiss`, { method: 'POST' }),
  assignOpsEvent: (id: string, assigned_team: string) =>
    apiRequest<OpsEvent>(`/ops/events/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ assigned_team }),
    }),
  publishOpsEvent: (id: string) =>
    apiRequest<OpsEvent>(`/ops/events/${id}/publish`, { method: 'POST' }),

  getOpsCameras: (params?: { status?: string; uplink?: string; q?: string }) => {
    const search = new URLSearchParams();
    if (params?.status) search.set('status', params.status);
    if (params?.uplink) search.set('uplink', params.uplink);
    if (params?.q) search.set('q', params.q);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return apiRequest<OpsCamera[]>(`/ops/cameras${qs}`);
  },
  createCamera: (payload: {
    id: string;
    name: string;
    area: string;
    ward: string;
    uplink_type: string;
    stream_url: string;
  }) => apiRequest<OpsCamera>('/ops/cameras', { method: 'POST', body: JSON.stringify(payload) }),
  updateCamera: (id: string, payload: Partial<OpsCamera>) =>
    apiRequest<OpsCamera>(`/ops/cameras/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getOpsComplaints: (params?: { q?: string; status?: string }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set('q', params.q);
    if (params?.status) search.set('status', params.status);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return apiRequest<Complaint[]>(`/ops/complaints${qs}`);
  },
  respondOpsComplaint: (
    id: string,
    payload: { message: string; status?: string; assigned_desk?: string },
  ) =>
    apiRequest<Complaint>(`/ops/complaints/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getOpsSettings: () => apiRequest<SystemSettings>('/ops/settings'),
  updateOpsSettings: (payload: {
    snapshot_interval_seconds: number;
    retention_days: number;
    camera_protocol?: string;
    vpn_mode?: string;
  }) => apiRequest<SystemSettings>('/ops/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  getOpsUsers: () => apiRequest<User[]>('/ops/users'),
  createOpsUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'operator' | 'admin';
    title?: string;
  }) => apiRequest<User>('/ops/users', { method: 'POST', body: JSON.stringify(payload) }),
};
