import { cache } from 'react';
import type { AdminIdentity } from '../components/AdminShell';

export type AdminStatsPayload = {
  user: AdminIdentity;
  site_title: string;
  counts: Record<string, number>;
  messages: {
    id: number;
    full_name: string;
    email: string;
    phone: string;
    subject: string;
    sent_date: string;
  }[];
};

export async function fetchAdminJson<T>(
  path: string,
  cookie: string,
): Promise<{ status: number; ok: boolean; data: T | null }> {
  const origin = process.env.DJANGO_ORIGIN || 'http://127.0.0.1:8000';
  try {
    const response = await fetch(`${origin}${path}`, {
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
      headers: { cookie },
    });
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.includes('application/json')) {
      if (response.status >= 400 || (response.ok && !contentType.includes('application/json'))) {
        console.error(`Admin API unexpected response for ${path}: status=${response.status} contentType=${contentType}`);
      }
      return { status: response.status, ok: false, data: null };
    }
    return {
      status: response.status,
      ok: true,
      data: (await response.json()) as T,
    };
  } catch (error) {
    console.error(`Admin API request failed for ${path} (DJANGO_ORIGIN=${origin}):`, error);
    return { status: 502, ok: false, data: null };
  }
}

export const getAdminStats = cache((cookie: string) =>
  fetchAdminJson<AdminStatsPayload>('/api/frontend/admin-stats/', cookie),
);
