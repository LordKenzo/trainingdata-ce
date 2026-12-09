// Domain types for Personal Trainer KB

export type Gender = 'F' | 'M' | 'X';
export type ClientStatus = 'Attivo' | 'Pausa' | 'Archiviato';
export type ExerciseMode = 'load' | 'time' | 'bodyweight';
export type ExerciseStatus = 'ok' | 'warning' | 'fail';

export type ExerciseCategory = 'strength' | 'power' | 'endurance' | 'mobility' | 'stability' | 'skill' | 'conditioning' | 'recovery';
export type MovementPattern = 'squat' | 'hinge' | 'lunge' | 'horizontal_push' | 'horizontal_pull' | 'vertical_push' | 'vertical_pull'
  | 'carry' | 'rotation' | 'anti_rotation' | 'anti_extension' | 'locomotion';

export const EXERCISE_CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  strength:     'Forza',
  power:        'Potenza',
  endurance:    'Resistenza',
  mobility:     'Mobilità',
  stability:    'Stabilità & Core',
  skill:        'Tecnica',
  conditioning: 'Condizionamento',
  recovery:     'Recupero',
};

export const EXERCISE_CATEGORY_LABELS_EN: Record<ExerciseCategory, string> = {
  strength:     'Strength',
  power:        'Power',
  endurance:    'Endurance',
  mobility:     'Mobility',
  stability:    'Stability & Core',
  skill:        'Technique',
  conditioning: 'Conditioning',
  recovery:     'Recovery',
};

export function exerciseCategoryLabel(key: ExerciseCategory | string, lang: string): string {
  if (lang === 'en') return EXERCISE_CATEGORY_LABELS_EN[key as ExerciseCategory] ?? EXERCISE_CATEGORY_LABELS[key as ExerciseCategory] ?? key;
  return EXERCISE_CATEGORY_LABELS[key as ExerciseCategory] ?? key;
}

/** Schema motorio (colonna movement_pattern), valido per qualsiasi categoria. */
export const MOVEMENT_PATTERNS: MovementPattern[] = [
  'squat', 'hinge', 'lunge', 'horizontal_push', 'horizontal_pull', 'vertical_push', 'vertical_pull',
  'carry', 'rotation', 'anti_rotation', 'anti_extension', 'locomotion',
];

export const MOVEMENT_PATTERN_LABELS: Record<MovementPattern, string> = {
  squat:           'Squat (accosciata)',
  hinge:           'Hinge (estensione d\'anca)',
  lunge:           'Affondo / monopodalico',
  horizontal_push: 'Spinta orizzontale',
  horizontal_pull: 'Tirata orizzontale',
  vertical_push:   'Spinta verticale',
  vertical_pull:   'Tirata verticale',
  carry:           'Trasporto (carry)',
  rotation:        'Rotazione',
  anti_rotation:   'Anti-rotazione',
  anti_extension:  'Anti-estensione',
  locomotion:      'Locomozione',
};

export const MOVEMENT_PATTERN_LABELS_EN: Record<MovementPattern, string> = {
  squat:           'Squat',
  hinge:           'Hinge',
  lunge:           'Lunge / single leg',
  horizontal_push: 'Horizontal push',
  horizontal_pull: 'Horizontal pull',
  vertical_push:   'Vertical push',
  vertical_pull:   'Vertical pull',
  carry:           'Carry',
  rotation:        'Rotation',
  anti_rotation:   'Anti-rotation',
  anti_extension:  'Anti-extension',
  locomotion:      'Locomotion',
};

export function movementPatternLabel(key: MovementPattern | string, lang: string): string {
  if (lang === 'en') return MOVEMENT_PATTERN_LABELS_EN[key as MovementPattern] ?? key;
  return MOVEMENT_PATTERN_LABELS[key as MovementPattern] ?? key;
}

export type MuscleRole =
  'prime_mover' | 'antagonist' | 'synergist' |
  'stabilizer_proximal' | 'stabilizer_distal' |
  'neutralizer' | 'fixator' | 'decelerator' |
  'tonic' | 'phasic' | 'co_contractor' |
  'auxiliary' | 'respiratory_accessory';

export interface MuscleRoleMeta {
  slug: MuscleRole;
  label: string;
  label_en?: string;
  color: string;
  description: string;
  description_en?: string;
  example: string;
  example_en?: string;
}

export type SessionType = 'conoscitiva' | 'allenamento' | 'valutazione';
export type SessionStatus = 'bozza' | 'da_effettuare' | 'effettuata' | 'cancellata';
export type Discipline = string;

// ── Session Groups (new model) ─────────────────────────────────────────────
export type LoadType = 'duration' | 'interval' | 'load' | 'laps' | '1rm_percent' | 'distance';

export interface SessionGroupExercise {
  id: string;
  orderIndex: number;
  exerciseId: string;
  exercise?: Exercise;
  loadType: LoadType;
  // duration
  durationSec?: number;
  // interval
  workSec?: number;
  restSec?: number;
  // load
  sets?: number;
  reps?: number;
  // laps
  laps?: number;
  // intensity (Fase 12 — solo per load_type='interval', 50-120% percepito; NULL = non specificata)
  intensityPct?: number;
  // 1rm_percent (Fase 11.2 — % del 1-RM, 0-120)
  loadPercent?: number;
  // distance (corsa/sprint): metri per ripetizione e passo obiettivo; tempo obiettivo in durationSec
  distanceM?: number;
  paceSecKm?: number;
  // optional on any mode
  weightKg?: number;
  loadText?: string;
  isNew: boolean;
  status: ExerciseStatus;
  feedbackText?: string;
  rpeTarget?: number;
  rpeActual?: number;
}

export type PairingType = 'superset' | 'triset' | 'complex';

export interface SessionPairing {
  id: string;
  pairingType: PairingType;
  orderIndex: number;
  rounds: number;
  restSec: number;
  exercises: SessionGroupExercise[];
}

export interface SessionGroup {
  id: string;
  orderIndex: number;
  rounds: number;
  restBetweenRoundsSec: number;
  /** Formato del blocco (EMOM, AMRAP…); standard = serie classiche. */
  format: import('./lib/blockFormat').BlockFormat;
  intervalSec?: number | null;
  durationSec?: number | null;
  workSec?: number | null;
  restSec?: number | null;
  label?: string;
  notes?: string;
  exercises: SessionGroupExercise[];
  pairings: SessionPairing[];
}

export interface MuscleGroup {
  id: string;
  name: string;
  name_en?: string | null;
}

export interface LookupItem {
  id: string;
  label: string;
  label_en?: string | null;
  sort_order?: number;
}

export interface Exercise {
  id: string;
  trainerId?: string;
  name: string;
  slug: string;
  discipline: Discipline;
  defaultMode: ExerciseMode;
  cueTecnici?: string;
  exerciseCategory?: ExerciseCategory;
  movementPattern?: MovementPattern;
  primaryMuscles: string[]; // muscle_group ids (legacy, derived from muscles)
  secondaryMuscles: string[];
  muscles: { id: string; role: MuscleRole }[];
  equipmentIds?: string[];
}

export interface Client {
  id: string;
  slug: string;
  name: string;
  birthdate?: string;
  age?: number;
  gender: Gender;
  height?: number;
  initialWeight?: number;
  frequency: string;
  level: string;
  startDate: string;
  status: ClientStatus;
  sportHistory: string;
  injuries: string;
  medicalNotes: string;
  notes: string;
  goals: string[];
  criticalPoints: string[];
}

export interface Session {
  id: string;
  slug: string;
  clientId: string;
  /** Fase 35.1 — aggregati dal backend (lista sedute slim, senza groups) */
  exercisesCount?: number;
  warningsCount?: number;
  cancelledAt?: string | null;
  /** Archivio di appartenenza; null = seduta corrente. */
  date: string; // ISO yyyy-mm-dd
  sessionNumber: number;
  type: SessionType;
  status: SessionStatus;
  durationMin?: number;
  rounds: number;                     // round globale seduta (Flow/Timer)
  restBetweenRoundsSec?: number;
  location?: string;                  // palestra|studio|parco|casa|altro
  locationCustom?: string;
  clientSlug?: string;
  variant: boolean;
  warmupNotes?: string;
  generalNotes?: string;
  nextSessionFocus?: string;
  nextSessionDate?: string;
  groups: SessionGroup[];
  previousExercises?: Record<string, PreviousExerciseData>;
}

export interface PreviousExerciseData {
  sets?: number;
  reps?: number;
  weightKg?: number;
  loadPercent?: number;
  rpeTarget?: number;
  rpeActual?: number;
  loadType?: string;
  durationSec?: number;
  sessionDate?: string;
}

export interface TrainerProfile {
  name: string;
  email: string;
  phone?: string;
  signature?: string;
  logoInitials: string;
}

// ── Limiti per risorsa ───────────────────────────────────────────────────
/** Ogni risorsa ha `{max, window_days?}`. max=null → illimitato, max=0 → disabilitata. */
export interface ResourceLimit {
  max: number | null;
  window_days?: number;
}

export interface NoteMaxLengths {
  session?: number | null;
  client_medical?: number | null;
  default?: number | null;
}

export type QuotaResource =
  | 'clients'
  | 'exercises';

export interface TierLimits {
  clients?: ResourceLimit;
  exercises?: ResourceLimit;
  note_max_lengths?: NoteMaxLengths;
}

// ── Quota & Usage (Fase 19.B/C) ───────────────────────────────────────────
export interface ResourceUsage {
  current: number;
  window_days?: number;
}

export interface QuotaResponse {
  cycle: 'monthly' | 'yearly' | 'free';
  limits: TierLimits;
  usage: Partial<Record<QuotaResource, ResourceUsage>>;
  over_quota_since: string | null;
}
