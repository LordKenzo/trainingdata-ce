/**
 * TanStack Query hooks for the backend API.
 */

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './client';
import {
  mapClient, mapClientDetail, mapSession, mapExercise,
} from './mappers';
import type { Client, Session, Exercise, QuotaResponse, MuscleGroup, LookupItem, MuscleRoleMeta } from '../types';

export const qk = {
  health: ['health'] as const,
  subscription: ['subscription'] as const,
  quota: ['quota', 'me'] as const,
  publicTiers: ['public-tiers'] as const,
  clients: ['clients'] as const,
  client: (slug: string) => ['clients', slug] as const,
  clientSessions: (slug: string) => ['clients', slug, 'sessions'] as const,
  clientSession: (slug: string, sessionSlug: string) => ['clients', slug, 'sessions', sessionSlug] as const,
  clientStrength: (slug: string) => ['clients', slug, 'strength'] as const,
  session: (id: string) => ['sessions', id] as const,
  exercises: (discipline?: string) => ['exercises', discipline ?? 'all'] as const,
  muscleGroups: () => ['muscle-groups'] as const,
  equipmentLookup: () => ['lookups', 'equipments'] as const,
  muscleRolesLookup: () => ['lookups', 'muscle-roles'] as const,
  dashboardSummary: ['dashboard', 'summary'] as const,
};

export interface DashboardSummary {
  kpi: {
    activeClients: number;
    sessionsLast30: number;
    topClient: { name: string; sessions: number } | null;
    topExercises: { name: string; count: number }[];
  };
  weekly: { label: string; done: number; scheduled: number }[];
  clientDistribution: { name: string; value: number }[];
  today: string;
}

export function useDashboardSummary() {
  return useQuery({
    queryKey: qk.dashboardSummary,
    queryFn: () => apiFetch<DashboardSummary>('/api/dashboard/summary'),
  });
}

export function useHealth() {
  return useQuery({
    queryKey: qk.health,
    queryFn: () => apiFetch<{ status: string; db: string; time: string }>('/api/health'),
  });
}

export function useMyQuota() {
  return useQuery<QuotaResponse>({
    queryKey: qk.quota,
    queryFn: () => apiFetch<QuotaResponse>('/api/me/quota'),
    staleTime: 60 * 1000, // 60 secondi
  });
}

export function useClients() {
  return useQuery({
    queryKey: qk.clients,
    queryFn: async () => {
      const raw = await apiFetch<Record<string, unknown>[]>('/api/clients');
      return raw.map(mapClient) as Client[];
    },
    staleTime: 60_000,
  });
}

export function useClient(slug: string | undefined) {
  return useQuery({
    queryKey: qk.client(slug ?? ''),
    enabled: !!slug,
    queryFn: async () => {
      const raw = await apiFetch<Record<string, unknown>>(`/api/clients/${slug}`);
      return mapClientDetail(raw);
    },
    staleTime: 30_000,
  });
}

export function useSession(id: string | undefined) {
  return useQuery({
    queryKey: qk.session(id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      const raw = await apiFetch<Record<string, unknown>>(`/api/sessions/${id}`);
      return mapSession(raw) as Session;
    },
  });
}

export function useClientSession(clientSlug: string | undefined, sessionSlug: string | undefined) {
  return useQuery({
    queryKey: qk.clientSession(clientSlug ?? '', sessionSlug ?? ''),
    enabled: !!clientSlug && !!sessionSlug,
    queryFn: async () => {
      const raw = await apiFetch<Record<string, unknown>>(
        `/api/clients/${clientSlug}/sessions/${sessionSlug}`,
      );
      return mapSession(raw) as Session;
    },
  });
}

export function useExercises(discipline?: string, enabled = true) {
  return useQuery({
    queryKey: qk.exercises(discipline),
    enabled,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (discipline) params.set('discipline', discipline);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const raw = await apiFetch<Record<string, unknown>[]>(`/api/exercises${qs}`);
      return raw.map(mapExercise) as Exercise[];
    },
    staleTime: 5 * 60_000,
  });
}

export function useExercise(id: string | undefined) {
  return useQuery({
    queryKey: ['exercise', id ?? ''],
    enabled: !!id,
    queryFn: async () => {
      const raw = await apiFetch<Record<string, unknown>>(`/api/exercises/${id}`);
      return mapExercise(raw) as Exercise;
    },
  });
}

export function useMuscleGroups() {
  return useQuery({
    queryKey: qk.muscleGroups(),
    queryFn: async () => {
      return apiFetch<MuscleGroup[]>('/api/muscle-groups');
    },
    staleTime: Infinity // catalogo fisso,
  });
}

export function useEquipmentLookup() {
  return useQuery({
    queryKey: qk.equipmentLookup(),
    queryFn: async () => {
      return apiFetch<LookupItem[]>('/api/lookups/equipments');
    },
    staleTime: Infinity // lookup admin-managed,
  });
}

export function useMuscleRoles() {
  return useQuery({
    queryKey: qk.muscleRolesLookup(),
    queryFn: async () => {
      return apiFetch<MuscleRoleMeta[]>('/api/lookups/muscle-roles');
    },
    staleTime: Infinity,
  });
}

// ── Note Max Length Helper ───────────────────────────────────────────────
/**
 * Lunghezza massima permessa per un campo note nel tier corrente.
 * @param field 'session' (default) | 'client_medical'
 * @returns numero di caratteri max, o undefined se illimitato/quota non caricata
 */
export function useNoteMaxLength(field: 'session' | 'client_medical' = 'session'): number | undefined {
  const { data } = useMyQuota();
  const bag = data?.limits?.note_max_lengths;
  if (!bag) return undefined;
  const candidate = bag[field] ?? bag.default ?? null;
  if (candidate === null || candidate === undefined) return undefined;
  return candidate;
}

export function useAdminTrainerList(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'trainer-list'],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const raw = await apiFetch<{ id: string; name: string; email: string }[]>('/api/admin/trainers');
      return (raw as { id: string; name: string; email: string }[]).map(t => ({ id: t.id, name: t.name, email: t.email }));
    },
  });
}
