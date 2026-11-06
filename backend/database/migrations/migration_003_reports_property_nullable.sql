-- =============================================================================
-- Migration 003: Make reports.property_id nullable
-- Target database: nivasa_hub_db ONLY
-- Purpose: Allow grievance reports to be filed without a specific property
-- Approved by: User (Stage 13 approval)
-- =============================================================================

-- Step 1: Drop existing FK (ON DELETE CASCADE → will become ON DELETE SET NULL)
ALTER TABLE `reports` DROP FOREIGN KEY `fk_reports_property`;

-- Step 2: Modify property_id column to allow NULL values
ALTER TABLE `reports` MODIFY COLUMN `property_id` INT NULL;

-- Step 3: Re-add FK with ON DELETE SET NULL so orphan rows stay intact
ALTER TABLE `reports`
  ADD CONSTRAINT `fk_reports_property`
  FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`)
  ON DELETE SET NULL;

-- Step 4: Verify (informational)
-- Expected: property_id should show NULL='YES' and FK ON DELETE SET NULL
-- DESCRIBE reports;
-- SHOW CREATE TABLE reports;
