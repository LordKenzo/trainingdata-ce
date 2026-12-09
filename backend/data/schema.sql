-- TrainingData — schema del database principale (MySQL 8, utf8mb4).
-- Installazione: php bin/install.php (crea le tabelle, i cataloghi e il primo admin).
-- Generato dallo schema attuale; le modifiche successive vanno in migration idempotenti
-- (vedi scripts/_template-migration.sql).

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `clients` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `trainer_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `slug` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `birthdate` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Cifrato a riposo (Art. 9 GDPR)',
  `age` int unsigned DEFAULT NULL,
  `gender` enum('F','M','X') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'F',
  `height` int unsigned DEFAULT NULL COMMENT 'cm',
  `initial_weight` decimal(5,2) DEFAULT NULL COMMENT 'kg',
  `frequency` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `level` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `start_date` date NOT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Attivo',
  `sport_history` text COLLATE utf8mb4_unicode_ci,
  `injuries` text COLLATE utf8mb4_unicode_ci,
  `medical_notes` text COLLATE utf8mb4_unicode_ci,
  `goals` text COLLATE utf8mb4_unicode_ci COMMENT 'newline-separated',
  `critical_points` text COLLATE utf8mb4_unicode_ci COMMENT 'newline-separated',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL,
  `archived_at` datetime DEFAULT NULL,
  `archived_reason` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_slug_per_trainer` (`trainer_id`,`slug`),
  KEY `idx_trainer` (`trainer_id`),
  KEY `idx_clients_archived` (`archived_at`),
  CONSTRAINT `clients_ibfk_1` FOREIGN KEY (`trainer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `exercise_equipment` (
  `exercise_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `equipment_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`exercise_id`,`equipment_id`),
  KEY `idx_equipment_id` (`equipment_id`),
  CONSTRAINT `exercise_equipment_ibfk_1` FOREIGN KEY (`exercise_id`) REFERENCES `exercises` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `exercise_muscle` (
  `exercise_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `muscle_id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'primary',
  PRIMARY KEY (`exercise_id`,`muscle_id`),
  KEY `muscle_id` (`muscle_id`),
  CONSTRAINT `exercise_muscle_ibfk_1` FOREIGN KEY (`exercise_id`) REFERENCES `exercises` (`id`) ON DELETE CASCADE,
  CONSTRAINT `exercise_muscle_ibfk_2` FOREIGN KEY (`muscle_id`) REFERENCES `muscle_groups` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `exercises` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `trainer_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `slug` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `discipline` enum('funzionale','flow-motorio','pesi','mobility','cardio') COLLATE utf8mb4_unicode_ci NOT NULL,
  `default_mode` enum('time','load','bodyweight') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'time',
  `cue_tecnici` text COLLATE utf8mb4_unicode_ci,
  `exercise_category` enum('strength','power','endurance','mobility','stability','skill','conditioning','recovery') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `strength_line` enum('horizontal_push','horizontal_pull','vertical_push','vertical_pull','squat','hip_hinge') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `movement_pattern` enum('squat','hinge','lunge','horizontal_push','horizontal_pull','vertical_push','vertical_pull','carry','rotation','anti_rotation','anti_extension','locomotion') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `primary_energy_system` enum('phosphagen','glycolytic','oxidative') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL,
  `archived_at` datetime DEFAULT NULL,
  `archived_reason` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_slug_per_trainer` (`trainer_id`,`slug`),
  KEY `idx_trainer` (`trainer_id`),
  KEY `idx_discipline` (`discipline`),
  KEY `idx_exercises_archived` (`archived_at`),
  CONSTRAINT `exercises_ibfk_1` FOREIGN KEY (`trainer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `global_list_items` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `list_key` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `label` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `label_en` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sort_order` int NOT NULL DEFAULT '100',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime DEFAULT NULL,
  `updated_at` datetime DEFAULT NULL,
  PRIMARY KEY (`list_key`,`id`),
  KEY `idx_list_key_active_sort` (`list_key`,`is_active`,`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `muscle_groups` (
  `id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name_en` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `program_exercises` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `program_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `exercise_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `order_index` int unsigned NOT NULL DEFAULT '0',
  `load_type` enum('duration','interval','load','laps','1rm_percent') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'load',
  `duration_sec` int unsigned DEFAULT NULL,
  `work_sec` int unsigned DEFAULT NULL,
  `rest_sec` int unsigned DEFAULT NULL,
  `sets` int unsigned DEFAULT NULL,
  `reps` int unsigned DEFAULT NULL,
  `laps` int unsigned DEFAULT NULL,
  `load_percent` decimal(5,2) DEFAULT NULL COMMENT '% del 1-RM (0-120)',
  `weight_kg` decimal(6,2) DEFAULT NULL,
  `load_text` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `load_value_kg` decimal(5,2) DEFAULT NULL,
  `cue_override` text COLLATE utf8mb4_unicode_ci,
  `is_new` tinyint(1) NOT NULL DEFAULT '0',
  `status` enum('ok','warning','fail') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ok',
  PRIMARY KEY (`id`),
  KEY `exercise_id` (`exercise_id`),
  KEY `idx_program` (`program_id`),
  CONSTRAINT `program_exercises_ibfk_1` FOREIGN KEY (`program_id`) REFERENCES `programs` (`id`) ON DELETE CASCADE,
  CONSTRAINT `program_exercises_ibfk_2` FOREIGN KEY (`exercise_id`) REFERENCES `exercises` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `programs` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `client_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_template` tinyint(1) NOT NULL DEFAULT '0',
  `trainer_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'populated for templates',
  `slug` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `version` int unsigned NOT NULL DEFAULT '1',
  `format` enum('tempo','carico','misto') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'misto',
  `description` text COLLATE utf8mb4_unicode_ci,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `archived_at` datetime DEFAULT NULL,
  `archived_reason` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_slug_per_client` (`client_id`,`slug`),
  KEY `idx_client` (`client_id`),
  KEY `idx_template` (`trainer_id`,`is_template`),
  CONSTRAINT `programs_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `session_group_exercises` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `group_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pairing_id` varchar(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `order_index` int unsigned NOT NULL DEFAULT '0',
  `exercise_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `load_type` enum('duration','interval','load','laps','1rm_percent','distance') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'duration',
  `duration_sec` int unsigned DEFAULT NULL,
  `work_sec` int unsigned DEFAULT NULL,
  `rest_sec` int unsigned DEFAULT NULL,
  `sets` int unsigned DEFAULT NULL,
  `reps` int unsigned DEFAULT NULL,
  `laps` int unsigned DEFAULT NULL,
  `intensity_pct` tinyint unsigned DEFAULT NULL,
  `load_percent` decimal(5,2) DEFAULT NULL COMMENT '% del 1-RM (0-120)',
  `weight_kg` decimal(6,2) DEFAULT NULL,
  `load_text` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_new` tinyint(1) NOT NULL DEFAULT '0',
  `status` enum('ok','warning','fail') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ok',
  `feedback_text` text COLLATE utf8mb4_unicode_ci,
  `rpe_target` tinyint unsigned DEFAULT NULL COMMENT 'RPE target 1-10',
  `rpe_actual` tinyint unsigned DEFAULT NULL COMMENT 'RPE percepito 1-10',
  `distance_m` int DEFAULT NULL,
  `pace_sec_km` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `exercise_id` (`exercise_id`),
  KEY `idx_group` (`group_id`),
  KEY `fk_sge_pairing` (`pairing_id`),
  CONSTRAINT `fk_sge_pairing` FOREIGN KEY (`pairing_id`) REFERENCES `session_pairings` (`id`) ON DELETE SET NULL,
  CONSTRAINT `session_group_exercises_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `session_groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `session_group_exercises_ibfk_2` FOREIGN KEY (`exercise_id`) REFERENCES `exercises` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `session_groups` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `session_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `order_index` int unsigned NOT NULL DEFAULT '0',
  `group_type` enum('normal','superset','triset','circuit','complex') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'normal',
  `label` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `rounds` int unsigned NOT NULL DEFAULT '1',
  `rest_between_rounds_sec` int unsigned NOT NULL DEFAULT '60',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `format` enum('standard','emom','amrap','tabata','for_time','intervals') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'standard',
  `interval_sec` int DEFAULT NULL,
  `duration_sec` int DEFAULT NULL,
  `work_sec` int DEFAULT NULL,
  `rest_sec` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_session` (`session_id`),
  CONSTRAINT `session_groups_ibfk_1` FOREIGN KEY (`session_id`) REFERENCES `sessions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `session_pairings` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `group_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pairing_type` enum('superset','triset','complex') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'superset',
  `order_index` int unsigned NOT NULL DEFAULT '0',
  `rounds` int unsigned NOT NULL DEFAULT '1',
  `rest_sec` int unsigned NOT NULL DEFAULT '60',
  PRIMARY KEY (`id`),
  KEY `idx_sp_group` (`group_id`),
  CONSTRAINT `fk_sp_group` FOREIGN KEY (`group_id`) REFERENCES `session_groups` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `client_id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `program_id` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `slug` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `date` date NOT NULL,
  `session_number` int unsigned NOT NULL,
  `type` enum('conoscitiva','allenamento','valutazione') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'allenamento',
  `status` enum('bozza','da_effettuare','effettuata','cancellata') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'effettuata',
  `duration_min` int unsigned DEFAULT NULL,
  `rounds` int unsigned NOT NULL DEFAULT '1' COMMENT 'round globale seduta (Flow/Timer)',
  `rest_between_rounds_sec` int unsigned DEFAULT NULL COMMENT 'pausa tra round globali',
  `location` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'palestra|studio|parco|casa|altro',
  `location_custom` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `variant` tinyint(1) NOT NULL DEFAULT '0',
  `warmup_notes` text COLLATE utf8mb4_unicode_ci,
  `general_notes` text COLLATE utf8mb4_unicode_ci,
  `next_session_focus` text COLLATE utf8mb4_unicode_ci,
  `next_session_date` date DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL,
  `cancelled_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_slug_per_client` (`client_id`,`slug`),
  KEY `program_id` (`program_id`),
  KEY `idx_client` (`client_id`),
  KEY `idx_date` (`date`),
  KEY `idx_client_date` (`client_id`,`date`),
  KEY `idx_client_status` (`client_id`,`status`),
  CONSTRAINT `sessions_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`) ON DELETE CASCADE,
  CONSTRAINT `sessions_ibfk_2` FOREIGN KEY (`program_id`) REFERENCES `programs` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Cellulare del trainer — univoco',
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `avatar_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `role` enum('admin','trainer') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'trainer',
  `is_unlimited` tinyint(1) NOT NULL DEFAULT '0',
  `is_first_login` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `phone` (`phone`),
  KEY `idx_email` (`email`),
  KEY `idx_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
