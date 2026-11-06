-- =============================================================================
-- Migration 001: Authentication & User Profiles Extensions
-- Target: MySQL 8.0+
-- Description: Adds owner_profiles table and academic profile descriptor fields
--              without dropping existing tables or modifying existing data.
-- =============================================================================

SET NAMES utf8mb4;

-- 1. Extend student_teacher_profiles with free-text college and academic designation
ALTER TABLE student_teacher_profiles
  ADD COLUMN IF NOT EXISTS college_name_input VARCHAR(255) NULL AFTER college_id,
  ADD COLUMN IF NOT EXISTS academic_year_or_designation VARCHAR(100) NULL AFTER department;

-- 2. Create owner_profiles table for Room Owner accounts
CREATE TABLE IF NOT EXISTS owner_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    business_name VARCHAR(150) NULL,
    alternate_phone VARCHAR(20) NULL,
    address TEXT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_owner_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_owner_profiles_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
