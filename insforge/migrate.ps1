$ErrorActionPreference = "Continue"

Write-Host "============================================================"
Write-Host "  Aveniq DataViz - InsForge Schema Migration"
Write-Host "============================================================"

$queries = @(
    "CREATE EXTENSION IF NOT EXISTS uuid-ossp",
    "CREATE TABLE IF NOT EXISTS public.users (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT DEFAULT 'Standard User' NOT NULL, mobile TEXT, company TEXT, country TEXT, password_hash TEXT NOT NULL DEFAULT 'MANAGED_BY_AUTH', verified BOOLEAN DEFAULT FALSE, is_active BOOLEAN DEFAULT TRUE, is_locked BOOLEAN DEFAULT FALSE, locked_until TIMESTAMPTZ, failed_login_attempts INTEGER DEFAULT 0, subscription_plan TEXT DEFAULT 'Free', profile_settings JSONB, notification_preferences JSONB, workspace_metadata JSONB, is_deleted BOOLEAN DEFAULT FALSE, deleted_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ, last_login TIMESTAMPTZ)",
    "CREATE TABLE IF NOT EXISTS public.user_profiles (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, full_name TEXT, mobile TEXT, company TEXT, designation TEXT, country TEXT, timezone TEXT DEFAULT 'UTC', language TEXT DEFAULT 'en', currency TEXT DEFAULT 'USD', number_format TEXT DEFAULT 'international', theme TEXT DEFAULT 'dark', gemini_api_key TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ)",
    "CREATE TABLE IF NOT EXISTS public.user_notification_preferences (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, email_alerts BOOLEAN DEFAULT TRUE, security_alerts BOOLEAN DEFAULT TRUE, product_updates BOOLEAN DEFAULT FALSE, export_notifications BOOLEAN DEFAULT TRUE, updated_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.projects (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, name TEXT NOT NULL, folder_id TEXT, dataset_name TEXT, dataset_size INTEGER, statistics JSONB, insights JSONB, charts JSONB, layout JSONB, filters JSONB, archived BOOLEAN DEFAULT FALSE, is_deleted BOOLEAN DEFAULT FALSE, deleted_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ)",
    "CREATE TABLE IF NOT EXISTS public.datasets (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE, user_id TEXT REFERENCES public.users(id) ON DELETE CASCADE, filename TEXT NOT NULL, file_size INTEGER NOT NULL, mime_type TEXT, encoding TEXT, status TEXT DEFAULT 'uploaded', metadata_json JSONB, statistics JSONB, insights JSONB, raw_data JSONB, is_deleted BOOLEAN DEFAULT FALSE, deleted_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.analysis_history (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, dataset_id TEXT, row_count INTEGER DEFAULT 0, column_count INTEGER DEFAULT 0, domain TEXT, stats_summary JSONB, insights_count INTEGER DEFAULT 0, execution_time_ms INTEGER DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.visualization_configurations (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, chart_id TEXT NOT NULL, chart_type TEXT NOT NULL, title TEXT NOT NULL, x_axis TEXT, y_axis JSONB, aggregation_method TEXT DEFAULT 'sum', color_palette TEXT DEFAULT 'default', config_json JSONB, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ)",
    "CREATE TABLE IF NOT EXISTS public.export_records (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, project_id TEXT, project_name TEXT, format TEXT NOT NULL, status TEXT DEFAULT 'completed', file_name TEXT, size_bytes INTEGER, created_at TIMESTAMPTZ DEFAULT NOW(), completed_at TIMESTAMPTZ)",
    "CREATE TABLE IF NOT EXISTS public.notifications (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, title TEXT NOT NULL, message TEXT NOT NULL, type TEXT DEFAULT 'info', is_read BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.activity_logs (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, action TEXT NOT NULL, target_type TEXT, target_id TEXT, details JSONB, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.audit_logs (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT REFERENCES public.users(id) ON DELETE CASCADE, event_type TEXT NOT NULL, ip_address TEXT, user_agent TEXT, details JSONB, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.token_revocations (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, token_jti TEXT UNIQUE NOT NULL, token_type TEXT DEFAULT 'access' NOT NULL, user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.otp_verifications (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, email TEXT NOT NULL, otp_code TEXT NOT NULL, purpose TEXT DEFAULT 'email_verification' NOT NULL, expires_at TIMESTAMPTZ NOT NULL, is_used BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.feedback_submissions (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT, user_name TEXT NOT NULL, user_email TEXT NOT NULL, rating INTEGER NOT NULL, category TEXT NOT NULL, feedback_text TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.support_requests (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, user_id TEXT, user_name TEXT NOT NULL, user_email TEXT NOT NULL, subject TEXT NOT NULL, message TEXT NOT NULL, priority TEXT DEFAULT 'medium', status TEXT DEFAULT 'open', created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.contact_submissions (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, name TEXT NOT NULL, email TEXT NOT NULL, subject TEXT, message TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.talent_submissions (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, name TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, experience TEXT NOT NULL, portfolio_url TEXT, linkedin_url TEXT, github_url TEXT, introduction TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.system_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, description TEXT, is_secret BOOLEAN DEFAULT FALSE, updated_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.privacy_requests (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, name TEXT NOT NULL, email TEXT NOT NULL, request_type TEXT NOT NULL, details TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())",
    "CREATE TABLE IF NOT EXISTS public.security_disclosures (id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::TEXT, reporter_name TEXT NOT NULL, email TEXT NOT NULL, severity TEXT NOT NULL, target_component TEXT NOT NULL, description TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW())"
)

$tableNames = @(
    "uuid-ossp extension", "users", "user_profiles", "user_notification_preferences",
    "projects", "datasets", "analysis_history", "visualization_configurations",
    "export_records", "notifications", "activity_logs", "audit_logs",
    "token_revocations", "otp_verifications", "feedback_submissions", "support_requests",
    "contact_submissions", "talent_submissions", "system_settings", "privacy_requests",
    "security_disclosures"
)

$i = 0
foreach ($q in $queries) {
    $i++
    $label = $tableNames[$i - 1]
    Write-Host "[$i/$($queries.Count)] Creating $label..."
    $result = & npx @insforge/cli db query $q 2>&1
    Write-Host "    $result"
}

Write-Host ""
Write-Host "Verifying tables..."
& npx @insforge/cli db tables 2>&1

Write-Host ""
Write-Host "============================================================"
Write-Host "  Migration Complete!"
Write-Host "============================================================"
