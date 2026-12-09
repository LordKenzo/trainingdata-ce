/**
 * TanStack Query mutation hooks for write operations.
 * Each mutation invalidates the relevant query caches on success.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiError } from './client';
import { mapClientDetail, mapSession, mapExercise } from './mappers';
import { qk } from './queries';
import type { Client, Session, Exercise, MuscleRole } from '../types';

// =====================================================================
// CLIENTS
// =====================================================================

export interface CreateClientInput {
  name: string;
  /** Solo in creazione: consensi già raccolti (in modifica si usano i PATCH dedicati). */
  slug?: string;
  start_date: string; // yyyy-mm-dd
  birthdate?: string;
  age?: number;
  gender?: 'F' | 'M' | 'X';
  height?: number;
  initial_weight?: number;
  frequency?: string;
  level?: string;
  status?: string;
  sport_history?: string;
  injuries?: string;
  medical_notes?: string;
  notes?: string;
  goals?: string[];
  critical_points?: string[];
}

export type UpdateClientInput = Partial<CreateClientInput>;

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateClientInput) => {
      const raw = await apiFetch<Record<string, unknown>>('/api/clients', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return mapClientDetail(raw) as Client;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.clients });
      qc.invalidateQueries({ queryKey: qk.quota });
    },
  });
}

export function useUpdateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ slug, input }: { slug: string; input: UpdateClientInput }) => {
      const raw = await apiFetch<Record<string, unknown>>(`/api/clients/${slug}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      return mapClientDetail(raw) as Client;
    },
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: qk.clients });
      qc.invalidateQueries({ queryKey: qk.client(vars.slug) });
      if (data.slug !== vars.slug) qc.invalidateQueries({ queryKey: qk.client(data.slug) });
    },
  });
}

export function useDeleteClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ slug }: { slug: string }) => {
      await apiFetch<{ deleted: boolean }>(`/api/clients/${slug}`, { method: 'DELETE' });
      return { slug };
    },
    onSuccess: ({ slug }) => {
      qc.invalidateQueries({ queryKey: qk.clients });
      qc.invalidateQueries({ queryKey: qk.quota });
      qc.removeQueries({ queryKey: qk.client(slug) });
    },
  });
}

// =====================================================================
// SESSIONS
// =====================================================================

export interface SessionGroupExerciseInput {
  distance_m?: number;
  pace_sec_km?: number;
  exercise_id: string;
  order_index?: number;
  load_type: 'duration' | 'interval' | 'load' | 'laps' | '1rm_percent' | 'distance';
  duration_sec?: number;
  work_sec?: number;
  rest_sec?: number;
  sets?: number;
  reps?: number;
  laps?: number;
  intensity_pct?: number;
  load_percent?: number;
  weight_kg?: number;
  load_text?: string;
  status?: 'ok' | 'warning' | 'fail';
  is_new?: boolean;
  feedback_text?: string;
  rpe_target?: number;
  rpe_actual?: number;
}

export interface SessionPairingInput {
  pairing_type: 'superset' | 'triset' | 'complex';
  order_index?: number;
  rounds?: number;
  rest_sec?: number;
  exercises: SessionGroupExerciseInput[];
}

export interface SessionGroupInput {
  order_index?: number;
  rounds?: number;
  rest_between_rounds_sec?: number;
  format?: string;
  interval_sec?: number | null;
  duration_sec?: number | null;
  work_sec?: number | null;
  rest_sec?: number | null;
  label?: string;
  notes?: string;
  exercises: SessionGroupExerciseInput[];
  pairings?: SessionPairingInput[];
}

export interface CreateSessionInput {
  client_id?: string;
  client_slug?: string;
  slug?: string;
  date: string;
  session_number: number;
  type?: string;
  status?: string;
  duration_min?: number;
  rounds?: number;
  rest_between_rounds_sec?: number | null;
  location?: string | null;
  location_custom?: string | null;
  variant?: boolean;
  warmup_notes?: string;
  general_notes?: string;
  next_session_focus?: string;
  next_session_date?: string;
  groups?: SessionGroupInput[];
}

export type UpdateSessionInput = Partial<Omit<CreateSessionInput, 'client_id' | 'client_slug'>>;

export function useCreateSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateSessionInput) => {
      const raw = await apiFetch<Record<string, unknown>>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return mapSession(raw) as Session;
    },
    onSuccess: (data, vars) => {
      if (vars.client_slug) {
        qc.invalidateQueries({ queryKey: qk.client(vars.client_slug) });
        qc.invalidateQueries({ queryKey: qk.clientSessions(vars.client_slug) });
      }
      qc.invalidateQueries({ queryKey: qk.clients });
      qc.setQueryData(qk.session(data.id), data);
    },
  });
}

export function useUpdateSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateSessionInput }) => {
      const raw = await apiFetch<Record<string, unknown>>(`/api/sessions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      });
      return mapSession(raw) as Session;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: qk.session(data.id) });
      qc.invalidateQueries({ queryKey: qk.session(data.slug) });
      qc.invalidateQueries({ queryKey: ['clients'] }); // broad invalidation
    },
  });
}

export function useDeleteSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, force }: DeleteSessionInput) => {
      const params = new URLSearchParams();
      if (force) params.set('force', '1');
      const qs = params.toString();
      try {
        return await apiFetch<{ deleted: boolean } | DeleteConflictResponse>(
          `/api/sessions/${id}${qs ? `?${qs}` : ''}`,
          { method: 'DELETE', silent: true }
        );
      } catch (e) {
        if (
          e instanceof ApiError &&
          e.status === 409 &&
          e.body != null &&
          typeof e.body === 'object' &&
          'needsConfirm' in (e.body as object)
        ) {
          return e.body as DeleteConflictResponse;
        }
        throw e;
      }
    },
    onSuccess: (_data, { id }) => {
      qc.removeQueries({ queryKey: qk.session(id) });
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}

// =====================================================================
// EXERCISES
// =====================================================================

export interface CreateExerciseInput {
  name: string;
  discipline: string;
  slug?: string;
  default_mode?: string;
  cue_tecnici?: string;
  primary_muscles?: string[]; // muscle_group ids (legacy retrocompat)
  secondary_muscles?: string[];
  muscles?: { id: string; role: MuscleRole }[]; // new format — takes precedence
  equipment_ids?: string[];
  exercise_category?: string | null;
  movement_pattern?: string | null;
}

export type UpdateExerciseInput = Partial<CreateExerciseInput>;

export function useCreateExercise() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateExerciseInput) => {
      const raw = await apiFetch<Record<string, unknown>>('/api/exercises', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return mapExercise(raw) as Exercise;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exercises'] });
      qc.invalidateQueries({ queryKey: qk.quota });
    },
  });
}

export function useUpdateExercise() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateExerciseInput }) => {
      const raw = await apiFetch<Record<string, unknown>>(`/api/exercises/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      });
      return mapExercise(raw) as Exercise;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exercises'] });
    },
  });
}

export function useDeleteExercise() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiFetch<{ deleted: boolean }>(`/api/exercises/${id}`, { method: 'DELETE' });
      return { id };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exercises'] });
      qc.invalidateQueries({ queryKey: qk.quota });
    },
  });
}

export interface DeleteSessionInput {
  id: string;
  force?: boolean;
}

export interface DeleteConflictResponse {
  needsConfirm: 'session_pending' | 'session_done';
  session: { id: string; status: string };
}
