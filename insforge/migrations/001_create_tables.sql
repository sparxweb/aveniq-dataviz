-- ==========================================================================
-- Aveniq DataViz — InsForge PostgreSQL Schema Migration
-- Created: 2026-09-11
-- Purpose: Create all application tables in InsForge PostgreSQL with
--          Row Level Security (RLS) policies for data isolation.
-- ==========================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------
-- 1. Users — Core Authentication Entity
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    email       TEXT UNIQUE NOT NULL,
    name        TEXT NOT NULL,
    role        TEXT DEFAULT 'Standard User' NOT NULL,
    mobile      TEXT UNIQUE,
    company     TEXT,
    country     TEXT,
    password_hash       TEXT NOT NULL,
    verified            BOOLEAN DEFAULT FALSE,
    is_active           BOOLEAN DEFAULT TRUE,
    is_locked           BOOLEAN DEFAULT FALSE,
    locked_until        TIMESTAMPTZ,
    failed_login_attempts INTEGER DEFAULT 0,
    subscription_plan   TEXT DEFAULT 'Free',
    profile_settings    JSONB,
    notification_preferences JSONB,
    workspace_metadata  JSONB,
    is_deleted          BOOLEAN DEFAULT FALSE,
    deleted_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ,
    last_login          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_mobile ON public.users(mobile);

-- -----------------------------------------------------------------------
-- 2. User Profiles — Normalized UI Preferences
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id     TEXT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    full_name   TEXT,
    mobile      TEXT,
    company     TEXT,
    designation TEXT,
    country     TEXT,
    timezone    TEXT DEFAULT 'UTC',
    language    TEXT DEFAULT 'en',
    currency    TEXT DEFAULT 'USD',
    number_format TEXT DEFAULT 'international',
    theme       TEXT DEFAULT 'dark',
    gemini_api_key TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON public.user_profiles(user_id);

-- -----------------------------------------------------------------------
-- 3. User Notification Preferences
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_notification_preferences (
    id              TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id         TEXT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    email_alerts    BOOLEAN DEFAULT TRUE,
    security_alerts BOOLEAN DEFAULT TRUE,
    product_updates BOOLEAN DEFAULT FALSE,
    export_notifications BOOLEAN DEFAULT TRUE,
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_notif_prefs_user_id ON public.user_notification_preferences(user_id);

-- -----------------------------------------------------------------------
-- 4. Projects
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
    id              TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id         TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    folder_id       TEXT,
    dataset_name    TEXT,
    dataset_size    INTEGER,
    statistics      JSONB,
    insights        JSONB,
    charts          JSONB,
    layout          JSONB,
    filters         JSONB,
    archived        BOOLEAN DEFAULT FALSE,
    is_deleted      BOOLEAN DEFAULT FALSE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_name ON public.projects(name);
CREATE INDEX IF NOT EXISTS idx_projects_folder_id ON public.projects(folder_id);

-- -----------------------------------------------------------------------
-- 5. Datasets
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.datasets (
    id              TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    project_id      TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id         TEXT REFERENCES public.users(id) ON DELETE CASCADE,
    filename        TEXT NOT NULL,
    file_size       INTEGER NOT NULL,
    mime_type       TEXT,
    encoding        TEXT,
    status          TEXT DEFAULT 'uploaded',
    metadata_json   JSONB,
    statistics      JSONB,
    insights        JSONB,
    raw_data        JSONB,
    is_deleted      BOOLEAN DEFAULT FALSE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_datasets_project_id ON public.datasets(project_id);
CREATE INDEX IF NOT EXISTS idx_datasets_user_id ON public.datasets(user_id);

-- -----------------------------------------------------------------------
-- 6. Analysis History
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analysis_history (
    id              TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    project_id      TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id         TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    dataset_id      TEXT REFERENCES public.datasets(id) ON DELETE SET NULL,
    row_count       INTEGER DEFAULT 0,
    column_count    INTEGER DEFAULT 0,
    domain          TEXT,
    stats_summary   JSONB,
    insights_count  INTEGER DEFAULT 0,
    execution_time_ms INTEGER DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analysis_history_project_id ON public.analysis_history(project_id);

-- -----------------------------------------------------------------------
-- 7. Visualization Configurations
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visualization_configurations (
    id                  TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    project_id          TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id             TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    chart_id            TEXT NOT NULL,
    chart_type          TEXT NOT NULL,
    title               TEXT NOT NULL,
    x_axis              TEXT,
    y_axis              JSONB,
    aggregation_method  TEXT DEFAULT 'sum',
    color_palette       TEXT DEFAULT 'default',
    config_json         JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_viz_config_project_id ON public.visualization_configurations(project_id);
CREATE INDEX IF NOT EXISTS idx_viz_config_chart_id ON public.visualization_configurations(chart_id);

-- -----------------------------------------------------------------------
-- 8. Export Records
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.export_records (
    id              TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id         TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    project_id      TEXT REFERENCES public.projects(id) ON DELETE CASCADE,
    project_name    TEXT,
    format          TEXT NOT NULL,
    status          TEXT DEFAULT 'completed',
    file_name       TEXT,
    size_bytes      INTEGER,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    completed_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_export_records_user_id ON public.export_records(user_id);

-- -----------------------------------------------------------------------
-- 9. Notifications
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id     TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    message     TEXT NOT NULL,
    type        TEXT DEFAULT 'info',
    is_read     BOOLEAN DEFAULT FALSE,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);

-- -----------------------------------------------------------------------
-- 10. Activity Logs
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_logs (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id     TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    action      TEXT NOT NULL,
    target_type TEXT,
    target_id   TEXT,
    details     JSONB,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON public.activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON public.activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs(created_at);

-- -----------------------------------------------------------------------
-- 11. Audit Logs — Security Trail
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id     TEXT REFERENCES public.users(id) ON DELETE CASCADE,
    event_type  TEXT NOT NULL,
    ip_address  TEXT,
    user_agent  TEXT,
    details     JSONB,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_event_type ON public.audit_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at);

-- -----------------------------------------------------------------------
-- 12. Token Revocations — JWT Blacklist
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.token_revocations (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    token_jti   TEXT UNIQUE NOT NULL,
    token_type  TEXT DEFAULT 'access' NOT NULL,
    user_id     TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_token_revocations_jti ON public.token_revocations(token_jti);
CREATE INDEX IF NOT EXISTS idx_token_revocations_user_id ON public.token_revocations(user_id);
CREATE INDEX IF NOT EXISTS idx_token_revocations_expires_at ON public.token_revocations(expires_at);

-- -----------------------------------------------------------------------
-- 13. OTP Verifications
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.otp_verifications (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    email       TEXT NOT NULL,
    otp_code    TEXT NOT NULL,
    purpose     TEXT DEFAULT 'email_verification' NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    is_used     BOOLEAN DEFAULT FALSE,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_verifications_email ON public.otp_verifications(email);

-- -----------------------------------------------------------------------
-- 14. Feedback Submissions
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.feedback_submissions (
    id              TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id         TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    user_name       TEXT NOT NULL,
    user_email      TEXT NOT NULL,
    rating          INTEGER NOT NULL,
    category        TEXT NOT NULL,
    feedback_text   TEXT NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_submissions_email ON public.feedback_submissions(user_email);

-- -----------------------------------------------------------------------
-- 15. Support Requests
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_requests (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    user_id     TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    user_name   TEXT NOT NULL,
    user_email  TEXT NOT NULL,
    subject     TEXT NOT NULL,
    message     TEXT NOT NULL,
    priority    TEXT DEFAULT 'medium',
    status      TEXT DEFAULT 'open',
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_requests_email ON public.support_requests(user_email);

-- -----------------------------------------------------------------------
-- 16. Contact Submissions
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_submissions (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    name        TEXT NOT NULL,
    email       TEXT NOT NULL,
    subject     TEXT,
    message     TEXT NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------
-- 17. Talent Submissions
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.talent_submissions (
    id              TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    name            TEXT NOT NULL,
    email           TEXT NOT NULL,
    role            TEXT NOT NULL,
    experience      TEXT NOT NULL,
    portfolio_url   TEXT,
    linkedin_url    TEXT,
    github_url      TEXT,
    introduction    TEXT NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------
-- 18. System Settings
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
    key         TEXT PRIMARY KEY,
    value       TEXT NOT NULL,
    description TEXT,
    is_secret   BOOLEAN DEFAULT FALSE,
    updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------
-- 19. User Attendees — Event Tracking
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_attendees (
    id          TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    email       TEXT NOT NULL,
    name        TEXT DEFAULT '',
    company     TEXT DEFAULT '',
    designation TEXT DEFAULT '',
    country     TEXT DEFAULT '',
    event_type  TEXT DEFAULT 'attendance',
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    metadata    JSONB
);

CREATE INDEX IF NOT EXISTS idx_user_attendees_email ON public.user_attendees(email);

-- -----------------------------------------------------------------------
-- 20. Privacy Requests
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.privacy_requests (
    id              TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    name            TEXT NOT NULL,
    email           TEXT NOT NULL,
    request_type    TEXT NOT NULL,
    details         TEXT NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------
-- 21. Security Disclosures
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.security_disclosures (
    id                  TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT,
    reporter_name       TEXT NOT NULL,
    email               TEXT NOT NULL,
    severity            TEXT NOT NULL,
    target_component    TEXT NOT NULL,
    description         TEXT NOT NULL,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);


-- ==========================================================================
-- Row Level Security (RLS) Policies
-- ==========================================================================

-- Enable RLS on all user-scoped tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visualization_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.token_revocations ENABLE ROW LEVEL SECURITY;

-- Users: own row access
CREATE POLICY users_self_access ON public.users
    FOR ALL USING (id = auth.uid()::TEXT);

-- Allow anonymous inserts for registration
CREATE POLICY users_anon_insert ON public.users
    FOR INSERT WITH CHECK (TRUE);

-- Allow anonymous select for login check
CREATE POLICY users_anon_select ON public.users
    FOR SELECT USING (TRUE);

-- User Profiles: own row access
CREATE POLICY user_profiles_self_access ON public.user_profiles
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Notification Preferences: own row access
CREATE POLICY user_notif_prefs_self_access ON public.user_notification_preferences
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Projects: own row access
CREATE POLICY projects_self_access ON public.projects
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Datasets: own row access
CREATE POLICY datasets_self_access ON public.datasets
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Analysis History: own row access
CREATE POLICY analysis_history_self_access ON public.analysis_history
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Visualization Configs: own row access
CREATE POLICY viz_config_self_access ON public.visualization_configurations
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Export Records: own row access
CREATE POLICY export_records_self_access ON public.export_records
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Notifications: own row access
CREATE POLICY notifications_self_access ON public.notifications
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Activity Logs: own row access
CREATE POLICY activity_logs_self_access ON public.activity_logs
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Audit Logs: own row access
CREATE POLICY audit_logs_self_access ON public.audit_logs
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Token Revocations: own row access
CREATE POLICY token_revocations_self_access ON public.token_revocations
    FOR ALL USING (user_id = auth.uid()::TEXT);

-- Public tables — allow anonymous inserts for form submissions
ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY contact_submissions_anon_insert ON public.contact_submissions
    FOR INSERT WITH CHECK (TRUE);
CREATE POLICY contact_submissions_anon_select ON public.contact_submissions
    FOR SELECT USING (TRUE);

ALTER TABLE public.talent_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY talent_submissions_anon_insert ON public.talent_submissions
    FOR INSERT WITH CHECK (TRUE);

ALTER TABLE public.feedback_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY feedback_submissions_anon_insert ON public.feedback_submissions
    FOR INSERT WITH CHECK (TRUE);

ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY support_requests_anon_insert ON public.support_requests
    FOR INSERT WITH CHECK (TRUE);

ALTER TABLE public.user_attendees ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_attendees_anon_insert ON public.user_attendees
    FOR INSERT WITH CHECK (TRUE);

ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY privacy_requests_anon_insert ON public.privacy_requests
    FOR INSERT WITH CHECK (TRUE);

ALTER TABLE public.security_disclosures ENABLE ROW LEVEL SECURITY;
CREATE POLICY security_disclosures_anon_insert ON public.security_disclosures
    FOR INSERT WITH CHECK (TRUE);

-- System Settings: read-only for anon
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY system_settings_anon_select ON public.system_settings
    FOR SELECT USING (is_secret = FALSE);

-- OTP Verifications: allow inserts and selects for verification flow
ALTER TABLE public.otp_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY otp_anon_insert ON public.otp_verifications
    FOR INSERT WITH CHECK (TRUE);
CREATE POLICY otp_anon_select ON public.otp_verifications
    FOR SELECT USING (TRUE);
CREATE POLICY otp_anon_update ON public.otp_verifications
    FOR UPDATE USING (TRUE);


-- ==========================================================================
-- Seed: Default System Settings
-- ==========================================================================
INSERT INTO public.system_settings (key, value, description, is_secret)
VALUES
    ('platform_name', 'Aveniq DataViz', 'Platform display name', FALSE),
    ('platform_version', '2.0.0', 'Current platform version', FALSE),
    ('max_file_size_mb', '50', 'Maximum upload file size in MB', FALSE),
    ('maintenance_mode', 'false', 'Enable maintenance mode', FALSE)
ON CONFLICT (key) DO NOTHING;
