export const MUSCLE_GROUPS = [
  { id: 'petto',             name: 'Petto',             nameEn: 'Chest' },
  { id: 'dorso',             name: 'Dorso',             nameEn: 'Back' },
  { id: 'spalle',            name: 'Spalle',            nameEn: 'Shoulders' },
  { id: 'trapezio',          name: 'Trapezio',          nameEn: 'Trapezius' },
  { id: 'romboidi',          name: 'Romboidi',          nameEn: 'Rhomboids' },
  { id: 'bicipiti',          name: 'Bicipiti',          nameEn: 'Biceps' },
  { id: 'tricipiti',         name: 'Tricipiti',         nameEn: 'Triceps' },
  { id: 'core',              name: 'Core',              nameEn: 'Core' },
  { id: 'quadricipiti',      name: 'Quadricipiti',      nameEn: 'Quadriceps' },
  { id: 'femorali',          name: 'Femorali',          nameEn: 'Hamstrings' },
  { id: 'glutei',            name: 'Glutei',            nameEn: 'Glutes' },
  { id: 'polpacci',          name: 'Polpacci',          nameEn: 'Calves' },
  { id: 'cingolo-scapolare', name: 'Cingolo Scapolare', nameEn: 'Shoulder girdle' },
];

export const muscleName = (id: string) =>
  MUSCLE_GROUPS.find((m) => m.id === id)?.name ?? id;

export const muscleNameLocalized = (id: string, lang: string) => {
  const m = MUSCLE_GROUPS.find((m) => m.id === id);
  if (!m) return id;
  return lang === 'en' ? m.nameEn : m.name;
};
