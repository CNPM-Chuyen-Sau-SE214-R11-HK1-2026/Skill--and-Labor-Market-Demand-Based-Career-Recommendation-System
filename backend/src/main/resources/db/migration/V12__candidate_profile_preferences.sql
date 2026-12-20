-- =============================================================================
-- Migration: V12__candidate_profile_preferences.sql
-- Description: Add salary currency/period, preferred province & wards, and
--              target occupations to candidate profiles (additive, idempotent).
-- Target DBMS: PostgreSQL 16
-- =============================================================================

ALTER TABLE candidate_profiles
    ADD COLUMN IF NOT EXISTS salary_currency VARCHAR(3) NOT NULL DEFAULT 'VND',
    ADD COLUMN IF NOT EXISTS salary_period VARCHAR(5) NOT NULL DEFAULT 'MONTH',
    ADD COLUMN IF NOT EXISTS preferred_province_code VARCHAR(10) NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_candidate_profiles_salary_currency'
          AND conrelid = 'candidate_profiles'::regclass
    ) THEN
        ALTER TABLE candidate_profiles
            ADD CONSTRAINT chk_candidate_profiles_salary_currency
                CHECK (salary_currency IN ('VND', 'USD'));
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_candidate_profiles_salary_period'
          AND conrelid = 'candidate_profiles'::regclass
    ) THEN
        ALTER TABLE candidate_profiles
            ADD CONSTRAINT chk_candidate_profiles_salary_period
                CHECK (salary_period IN ('MONTH', 'YEAR'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_candidate_profiles_preferred_province_code
    ON candidate_profiles (preferred_province_code);

CREATE TABLE IF NOT EXISTS candidate_preferred_wards (
    profile_id BIGINT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
    ward_code VARCHAR(10) NOT NULL,
    ward_name VARCHAR(150) NOT NULL,
    PRIMARY KEY (profile_id, ward_code)
);

CREATE INDEX IF NOT EXISTS idx_candidate_preferred_wards_ward_code
    ON candidate_preferred_wards (ward_code);

CREATE TABLE IF NOT EXISTS candidate_target_occupations (
    profile_id BIGINT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
    occupation_id BIGINT NOT NULL REFERENCES occupations(id) ON DELETE CASCADE,
    PRIMARY KEY (profile_id, occupation_id)
);

CREATE INDEX IF NOT EXISTS idx_candidate_target_occupations_occupation_id
    ON candidate_target_occupations (occupation_id);
