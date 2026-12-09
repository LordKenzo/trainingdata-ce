-- TrainingData — cataloghi globali (gruppi muscolari e liste gestite dall'admin).
-- Rilanciabile: usa ON DUPLICATE KEY / INSERT IGNORE.

-- ============================================================================
-- 5. MUSCLE GROUPS
-- ============================================================================
INSERT IGNORE INTO muscle_groups (id, name) VALUES
('petto', 'Petto'),
('dorso', 'Dorso'),
('spalle', 'Spalle'),
('trapezio', 'Trapezio'),
('romboidi', 'Romboidi'),
('bicipiti', 'Bicipiti'),
('tricipiti', 'Tricipiti'),
('core', 'Core'),
('quadricipiti', 'Quadricipiti'),
('femorali', 'Femorali'),
('glutei', 'Glutei'),
('polpacci', 'Polpacci'),
('cingolo-scapolare', 'Cingolo Scapolare');

-- ============================================================================
-- 5.B GLOBAL LIST ITEMS (admin-managed)
-- ============================================================================
INSERT INTO global_list_items (list_key, id, label, sort_order, is_active, created_at, updated_at) VALUES
-- Muscle work types
('muscle_work_types', 'primary',                'Primario',                     10, 1, NOW(), NOW()),
('muscle_work_types', 'secondary',              'Secondario',                   20, 1, NOW(), NOW()),
('muscle_work_types', 'prime_mover',            'Agonista principale',          30, 1, NOW(), NOW()),
('muscle_work_types', 'antagonist',             'Antagonista',                  40, 1, NOW(), NOW()),
('muscle_work_types', 'synergist',              'Sinergico',                    50, 1, NOW(), NOW()),
('muscle_work_types', 'stabilizer_proximal',    'Stabilizzatore prossimale',    60, 1, NOW(), NOW()),
('muscle_work_types', 'stabilizer_distal',      'Stabilizzatore distale',       70, 1, NOW(), NOW()),
('muscle_work_types', 'neutralizer',            'Neutralizzatore',              80, 1, NOW(), NOW()),
('muscle_work_types', 'fixator',                'Fissatore',                    90, 1, NOW(), NOW()),
('muscle_work_types', 'decelerator',            'Deceleratore',                100, 1, NOW(), NOW()),
('muscle_work_types', 'tonic',                  'Tonico',                      110, 1, NOW(), NOW()),
('muscle_work_types', 'phasic',                 'Fasico',                      120, 1, NOW(), NOW()),
('muscle_work_types', 'co_contractor',          'Co-contrattore',              130, 1, NOW(), NOW()),
('muscle_work_types', 'auxiliary',              'Ausiliario',                  140, 1, NOW(), NOW()),
('muscle_work_types', 'respiratory_accessory',  'Accessorio respiratorio',     150, 1, NOW(), NOW()),
-- Equipment
('equipments', 'manubri',             'Manubri',                  10, 1, NOW(), NOW()),
('equipments', 'bilanciere',          'Bilanciere',               20, 1, NOW(), NOW()),
('equipments', 'kettlebell',          'Kettlebell',               30, 1, NOW(), NOW()),
('equipments', 'elastico',            'Elastico',                 40, 1, NOW(), NOW()),
('equipments', 'trx',                 'TRX',                      50, 1, NOW(), NOW()),
('equipments', 'panca',               'Panca',                    60, 1, NOW(), NOW()),
('equipments', 'sbarra',              'Sbarra',                   70, 1, NOW(), NOW()),
('equipments', 'fitball',             'Fitball',                  80, 1, NOW(), NOW()),
('equipments', 'corda',               'Corda',                    90, 1, NOW(), NOW()),
('equipments', 'macchina-cavi',       'Macchina cavi',           100, 1, NOW(), NOW()),
-- Exercise functional categories
('exercise_categories', 'strength',     'Forza',            10, 1, NOW(), NOW()),
('exercise_categories', 'power',        'Potenza',          20, 1, NOW(), NOW()),
('exercise_categories', 'endurance',    'Resistenza',       30, 1, NOW(), NOW()),
('exercise_categories', 'mobility',     'Mobilità',         40, 1, NOW(), NOW()),
('exercise_categories', 'stability',    'Stabilità & Core', 50, 1, NOW(), NOW()),
('exercise_categories', 'skill',        'Tecnica',          60, 1, NOW(), NOW()),
('exercise_categories', 'conditioning', 'Condizionamento',  70, 1, NOW(), NOW()),
('exercise_categories', 'recovery',     'Recupero',         80, 1, NOW(), NOW())
ON DUPLICATE KEY UPDATE
  label = VALUES(label),
  sort_order = VALUES(sort_order),
  is_active = VALUES(is_active),
  updated_at = VALUES(updated_at);

