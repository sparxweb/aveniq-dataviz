-- ==============================================================================
-- Aveniq DataViz — Public Beta (MVP) Database Schema Refactoring Migration
-- Migration: 003_refactor_schema_beta.sql
-- Description:
--   1. Enhances contact_submissions to support unified inquiries (contact, support, talent).
--   2. Safely merges existing rows from talent_submissions and support_requests into contact_submissions.
--   3. Drops obsolete tables not required for Public Beta MVP.
--   4. Adds optimal performance indexes on retained tables.
-- ==============================================================================

BEGIN;

-- 1. Enhance contact_submissions table
ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS category VARCHAR(50) DEFAULT 'contact';
ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS metadata_json JSONB;

-- Ensure existing contact rows have category set
UPDATE contact_submissions 
SET category = 'contact' 
WHERE category IS NULL;

-- 2. Safely merge talent_submissions rows into contact_submissions (Zero Data Loss)
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'talent_submissions') THEN
        INSERT INTO contact_submissions (id, name, email, subject, message, category, metadata_json, created_at)
        SELECT 
            CASE 
                WHEN id::text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN id::uuid 
                ELSE gen_random_uuid() 
            END, 
            name, 
            email, 
            'Talent Network Application: ' || COALESCE(role, 'General Candidate'), 
            introduction, 
            'talent', 
            json_build_object(
                'role', role, 
                'experience', experience, 
                'portfolio_url', portfolio_url, 
                'linkedin_url', linkedin_url, 
                'github_url', github_url
            )::jsonb, 
            created_at 
        FROM talent_submissions
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;

-- 3. Safely merge support_requests rows into contact_submissions (Zero Data Loss)
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'support_requests') THEN
        INSERT INTO contact_submissions (id, name, email, subject, message, category, metadata_json, created_at)
        SELECT 
            CASE 
                WHEN id::text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN id::uuid 
                ELSE gen_random_uuid() 
            END, 
            user_name, 
            user_email, 
            subject, 
            message, 
            'support', 
            json_build_object(
                'priority', priority, 
                'status', status, 
                'user_id', user_id
            )::jsonb, 
            created_at 
        FROM support_requests
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;

-- 4. Drop obsolete tables postponed until Enterprise release
DROP TABLE IF EXISTS activity_logs CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS system_settings CASCADE;
DROP TABLE IF EXISTS token_revocations CASCADE;
DROP TABLE IF EXISTS user_attendees CASCADE;
DROP TABLE IF EXISTS talent_submissions CASCADE;
DROP TABLE IF EXISTS export_records CASCADE;
DROP TABLE IF EXISTS support_requests CASCADE;
DROP TABLE IF EXISTS user_notification_preferences CASCADE;

-- 5. Add performance indexes on retained tables
CREATE INDEX IF NOT EXISTS idx_contact_submissions_category ON contact_submissions(category);
CREATE INDEX IF NOT EXISTS idx_contact_submissions_email ON contact_submissions(email);
CREATE INDEX IF NOT EXISTS idx_contact_submissions_created_at ON contact_submissions(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_category ON feedback_submissions(category);
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback_submissions(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analysis_history_project_id ON analysis_history(project_id);
CREATE INDEX IF NOT EXISTS idx_visualization_configs_project_id ON visualization_configurations(project_id);

COMMIT;
