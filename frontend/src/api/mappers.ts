/**
 * Mappers from backend (snake_case, string dates) to frontend domain types (camelCase).
 */

import type {
  Client, Session, SessionGroup, SessionGroupExercise, SessionPairing, PreviousExerciseData,
  Exercise,
} from '../types';

type Raw = Record<string, unknown>;

const s = (v: unknown): string | undefined => (v == null ? undefined : String(v));
const n = (v: unknown): number | undefined => (v == null ? undefined : Number(v));
const b = (v: unknown): boolean => v === true || v === 1 || v === '1';
const arr = <T>(v: unknown): T[] => Array.isArray(v) ? (v as T[]) : [];

export function mapClient(r: Raw): Client {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    birthdate: s(r.birthdate),
    age: n(r.age),
    gender: (r.gender as Client['gender']) ?? 'X',
    height: n(r.height),
    initialWeight: n(r.initial_weight),
    frequency: String(r.frequency ?? ''),
    level: String(r.level ?? ''),
    startDate: String(r.start_date),
    status: (r.status as Client['status']) ?? 'Attivo',
    sportHistory: String(r.sport_history ?? ''),
    injuries: String(r.injuries ?? ''),
    medicalNotes: String(r.medical_notes ?? ''),
    notes: String(r.notes ?? ''),
    goals: arr<string>(r.goals),
    criticalPoints: arr<string>(r.critical_points),
  };
}

export function mapSessionGroupExercise(r: Raw): SessionGroupExercise {
  return {
    distanceM: r.distance_m != null ? Number(r.distance_m) : undefined,
    paceSecKm: r.pace_sec_km != null ? Number(r.pace_sec_km) : undefined,
    id: String(r.id),
    orderIndex: Number(r.order_index),
    exerciseId: String(r.exercise_id),
    loadType: (r.load_type as SessionGroupExercise['loadType']) ?? 'load',
    durationSec: n(r.duration_sec),
    workSec: n(r.work_sec),
    restSec: n(r.rest_sec),
    sets: n(r.sets),
    reps: n(r.reps),
    laps: n(r.laps),
    intensityPct: n(r.intensity_pct),
    loadPercent: n(r.load_percent),
    weightKg: n(r.weight_kg),
    loadText: s(r.load_text),
    isNew: b(r.is_new),
    status: (r.status as SessionGroupExercise['status']) ?? 'ok',
    feedbackText: s(r.feedback_text),
    rpeTarget: n(r.rpe_target),
    rpeActual: n(r.rpe_actual),
    exercise: r.exercise && typeof r.exercise === 'object'
      ? mapExercise(r.exercise as Raw)
      : undefined,
  };
}

export function mapSessionPairing(r: Raw): SessionPairing {
  return {
    id: String(r.id),
    pairingType: (r.pairing_type as SessionPairing['pairingType']) ?? 'superset',
    orderIndex: Number(r.order_index ?? 0),
    rounds: Number(r.rounds ?? 1),
    restSec: Number(r.rest_sec ?? 60),
    exercises: arr<Raw>(r.exercises).map(mapSessionGroupExercise),
  };
}

export function mapSessionGroup(r: Raw): SessionGroup {
  return {
    id: String(r.id),
    orderIndex: Number(r.order_index),
    rounds: Number(r.rounds ?? 1),
    restBetweenRoundsSec: Number(r.rest_between_rounds_sec ?? 0),
    format: (r.format as SessionGroup['format']) ?? 'standard',
    intervalSec: r.interval_sec != null ? Number(r.interval_sec) : null,
    durationSec: r.duration_sec != null ? Number(r.duration_sec) : null,
    workSec: r.work_sec != null ? Number(r.work_sec) : null,
    restSec: r.rest_sec != null ? Number(r.rest_sec) : null,
    label: s(r.label) || undefined,
    notes: s(r.notes),
    exercises: arr<Raw>(r.exercises).map(mapSessionGroupExercise),
    pairings: arr<Raw>(r.pairings).map(mapSessionPairing),
  };
}

export function mapSession(r: Raw): Session {
  return {
    id: String(r.id),
    slug: String(r.slug),
    clientId: String(r.client_id),
    cancelledAt: s(r.cancelled_at),
    date: String(r.date).slice(0, 10),
    sessionNumber: Number(r.session_number),
    type: (r.type as Session['type']) ?? 'allenamento',
    status: (r.status as Session['status']) ?? 'effettuata',
    durationMin: n(r.duration_min),
    rounds: Number(r.rounds ?? 1),
    restBetweenRoundsSec: n(r.rest_between_rounds_sec),
    location: s(r.location),
    locationCustom: s(r.location_custom),
    variant: b(r.variant),
    clientSlug: r.client && typeof r.client === 'object' ? s((r.client as Raw).slug) : undefined,
    warmupNotes: s(r.warmup_notes),
    generalNotes: s(r.general_notes),
    nextSessionFocus: s(r.next_session_focus),
    nextSessionDate: r.next_session_date ? String(r.next_session_date).slice(0, 10) : undefined,
    groups: arr<Raw>(r.groups).map(mapSessionGroup),
    exercisesCount: r.exercises_count !== undefined ? Number(r.exercises_count) : undefined,
    warningsCount: r.warnings_count !== undefined ? Number(r.warnings_count) : undefined,
    // Pass through raw client
    ...(r.client ? { client: mapClient(r.client as Raw) } : {}),
    ...(r.previous_exercises ? { previousExercises: mapPreviousExercises(r.previous_exercises as Record<string, Raw>) } : {}),
  };
}

function mapPreviousExercises(raw: Record<string, Raw>): Record<string, PreviousExerciseData> {
  const result: Record<string, PreviousExerciseData> = {};
  for (const [exerciseId, r] of Object.entries(raw)) {
    result[exerciseId] = {
      sets: n(r.sets),
      reps: n(r.reps),
      weightKg: n(r.weight_kg),
      loadPercent: n(r.load_percent),
      rpeTarget: n(r.rpe_target),
      rpeActual: n(r.rpe_actual),
      loadType: s(r.load_type) || undefined,
      durationSec: n(r.duration_sec),
      sessionDate: s(r.session_date) || undefined,
    };
  }
  return result;
}

export function mapExercise(r: Raw): Exercise {
  const muscles = arr<Raw>(r.muscles);
  const primaryMuscles: string[] = [];
  const secondaryMuscles: string[] = [];
  const musclesWithRoles: { id: string; role: import('../types').MuscleRole }[] = [];
  for (const m of muscles) {
    const pivot = (m.pivot ?? {}) as Raw;
    const role = String(pivot.role ?? '');
    const id = String(m.id);
    musclesWithRoles.push({ id, role: role as import('../types').MuscleRole });
    if (role === 'primary') primaryMuscles.push(id);
    else if (role === 'secondary') secondaryMuscles.push(id);
  }
  const equipmentIds = arr<Raw>(r.equipments).map((eq) => String(eq.id));
  return {
    id: String(r.id),
    trainerId: r.trainer_id ? String(r.trainer_id) : undefined,
    name: String(r.name),
    slug: String(r.slug),
    discipline: r.discipline as Exercise['discipline'],
    defaultMode: r.default_mode as Exercise['defaultMode'],
    cueTecnici: s(r.cue_tecnici),
    exerciseCategory: r.exercise_category ? r.exercise_category as Exercise['exerciseCategory'] : undefined,
    movementPattern: r.movement_pattern ? r.movement_pattern as Exercise['movementPattern'] : undefined,
    primaryMuscles,
    secondaryMuscles,
    muscles: musclesWithRoles,
    equipmentIds,
  };
}

/** Extended client shape when fetched with eager relations. */
export interface ClientDetail extends Client {
  sessions: Session[];
}

export function mapClientDetail(r: Raw): ClientDetail {
  return {
    ...mapClient(r),
    sessions: arr<Raw>(r.sessions).map(mapSession),
  };
}
