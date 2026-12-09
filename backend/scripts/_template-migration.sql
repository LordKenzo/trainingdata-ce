-- =============================================================================
-- Migration: <descrizione breve>
-- ADR: ADR-XXX (se applicabile)
-- Data: YYYY-MM-DD
-- =============================================================================
-- IDEMPOTENTE: può essere eseguita più volte senza errori.
-- Pattern: INFORMATION_SCHEMA check + PREPARE/EXECUTE per ogni DDL condizionale.
-- =============================================================================

SET @db = DATABASE();

-- ---------------------------------------------------------------------------
-- ESEMPIO: ADD COLUMN
-- ---------------------------------------------------------------------------
SET @col_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'nome_tabella' AND COLUMN_NAME = 'nome_colonna'
);
SET @sql = IF(@col_exists = 0,
  'ALTER TABLE nome_tabella ADD COLUMN nome_colonna VARCHAR(36) NULL AFTER altra_colonna',
  'SELECT 1 -- nome_colonna già presente'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- ESEMPIO: ADD INDEX
-- ---------------------------------------------------------------------------
SET @idx_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'nome_tabella' AND INDEX_NAME = 'nome_indice'
);
SET @sql = IF(@idx_exists = 0,
  'ALTER TABLE nome_tabella ADD INDEX nome_indice (nome_colonna)',
  'SELECT 1 -- nome_indice già presente'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- ESEMPIO: ADD FOREIGN KEY
-- ---------------------------------------------------------------------------
SET @fk_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'nome_tabella'
    AND CONSTRAINT_NAME = 'fk_nome' AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
SET @sql = IF(@fk_exists = 0,
  'ALTER TABLE nome_tabella ADD CONSTRAINT fk_nome FOREIGN KEY (col) REFERENCES altra_tabella(id) ON DELETE CASCADE',
  'SELECT 1 -- fk_nome già presente'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- ESEMPIO: DROP INDEX (con guard)
-- ---------------------------------------------------------------------------
SET @old_idx_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'nome_tabella' AND INDEX_NAME = 'vecchio_indice'
);
SET @sql = IF(@old_idx_exists > 0,
  'ALTER TABLE nome_tabella DROP INDEX `vecchio_indice`',
  'SELECT 1 -- vecchio_indice già rimosso'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- ESEMPIO: CREATE TABLE (già idempotente nativamente)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nuova_tabella (
  id VARCHAR(36) NOT NULL,
  -- ...
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- ESEMPIO: INSERT seed (idempotente con ON DUPLICATE KEY)
-- ---------------------------------------------------------------------------
INSERT INTO lookup_table (id, slug, name) VALUES
  ('uuid-1', 'slug-1', 'Name 1'),
  ('uuid-2', 'slug-2', 'Name 2')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- ---------------------------------------------------------------------------
-- ESEMPIO: backfill condizionale (già idempotente con WHERE IS NULL)
-- ---------------------------------------------------------------------------
UPDATE nome_tabella SET nuova_colonna = 'default_value' WHERE nuova_colonna IS NULL;
