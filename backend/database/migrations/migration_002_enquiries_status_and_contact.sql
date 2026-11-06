-- =============================================================================
-- Migration 002: Enquiries Status Expansion and Contact Phone Extension
-- Target: MySQL 8.0+
-- Description: Adds 'accepted' and 'rejected' to the enquiries status ENUM,
--              and adds 'contact_phone' column to store student contact info.
-- Safe: Preserves existing records and references without data loss.
-- =============================================================================

SET NAMES utf8mb4;

-- 1. Add contact_phone column to enquiries table
-- Storing applicant's preferred phone number for host communication
ALTER TABLE enquiries
  ADD COLUMN contact_phone VARCHAR(20) NULL AFTER user_id;

-- 2. Modify status ENUM column to include 'accepted' and 'rejected'
-- Existing statuses: ('pending', 'responded', 'closed')
-- New statuses: ('pending', 'responded', 'accepted', 'rejected', 'closed')
ALTER TABLE enquiries
  MODIFY COLUMN status ENUM('pending', 'responded', 'accepted', 'rejected', 'closed')
  NOT NULL DEFAULT 'pending';
