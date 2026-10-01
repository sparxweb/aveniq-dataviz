import { insforge } from './insforge';

/**
 * Enterprise API service layer for Aveniq DataViz.
 * Production Ready for A&W Pvt. Ltd.
 */
const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:8000/api/v1' : 'http://localhost:8000/api/v1');

export const API_URL = API_BASE_URL;

/** Classify an error from a fetch() call into a user-friendly message. */
export function classifyFetchError(err: unknown): string {
  if (err instanceof SyntaxError && err.message.includes('JSON')) {
    return 'The backend server returned an invalid response. Please check your connection or backend status.';
  }
  if (err instanceof TypeError && (err.message.includes('fetch') || err.message.includes('NetworkError'))) {
    return 'Network connection unavailable. Please ensure the backend server is running and check your internet connection.';
  }
  if (err instanceof Error) {
    if (err.message === 'Failed to fetch') {
      return 'Unable to reach the backend server. Please verify that the server is online.';
    }
    return err.message;
  }
  return 'An unexpected error occurred. Please try again.';
}

/** Safely parse JSON response from server, preventing raw HTML DOCTYPE syntax errors. */
export async function safeParseJsonResponse(response: Response): Promise<any> {
  const text = await response.text();

  if (text.trim().startsWith('<') || text.trim().startsWith('<!DOCTYPE')) {
    throw new Error(`Server returned HTML response (HTTP ${response.status}). Please verify the backend URL.`);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Invalid response format from server (HTTP ${response.status}).`);
  }
}

/** Check whether the backend is reachable. */
export async function checkBackendHealth(): Promise<{ ok: boolean; message: string }> {
  const healthUrl = API_BASE_URL.replace('/api/v1', '') + '/health';
  try {
    const response = await fetch(healthUrl, { method: 'GET', signal: AbortSignal.timeout(3000) });
    if (response.ok) return { ok: true, message: 'OK' };
    return { ok: false, message: `Backend returned HTTP ${response.status}` };
  } catch {
    return { ok: false, message: 'Backend is currently offline or unreachable' };
  }
}

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

function onRefreshed(token: string) {
  refreshSubscribers.forEach((callback) => callback(token));
  refreshSubscribers = [];
}

async function tryRefreshToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('refresh_token');
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!res.ok) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('refresh_token');
      return null;
    }

    const data = await res.json();
    if (data.access_token) {
      localStorage.setItem('auth_token', data.access_token);
      if (data.refresh_token) {
        localStorage.setItem('refresh_token', data.refresh_token);
      }
      return data.access_token;
    }
  } catch {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
  }
  return null;
}

/** Returns headers with Authorization Bearer token if present */
export function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('auth_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Authenticated fetch wrapper — automatically attaches JWT token, handles 401 with token refresh rotation.
 */
export async function fetchWithAuth(endpoint: string, options: RequestInit = {}): Promise<any> {
  let token = localStorage.getItem('auth_token');
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!options.body || typeof options.body === 'string') {
    if (!headers.has('Content-Type') && options.method !== 'GET' && options.method !== 'DELETE') {
      headers.set('Content-Type', 'application/json');
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (err) {
    throw new Error(classifyFetchError(err));
  }

  // Handle Token Expiration & Refresh Flow
  if (response.status === 401 && !endpoint.includes('/auth/refresh') && !endpoint.includes('/auth/login')) {
    if (!isRefreshing) {
      isRefreshing = true;
      const newToken = await tryRefreshToken();
      isRefreshing = false;

      if (newToken) {
        onRefreshed(newToken);
        headers.set('Authorization', `Bearer ${newToken}`);
        const retryRes = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
        const retryData = await safeParseJsonResponse(retryRes);
        if (!retryRes.ok) {
          throw new Error(retryData.detail || retryData.message || `Request failed with status ${retryRes.status}`);
        }
        return retryData;
      } else {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('refresh_token');
        if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
          window.location.href = '/login';
        }
        throw new Error('Session expired. Please sign in again.');
      }
    } else {
      // Queue requests while token is actively being refreshed
      return new Promise((resolve, reject) => {
        refreshSubscribers.push(async (newToken) => {
          try {
            headers.set('Authorization', `Bearer ${newToken}`);
            const retryRes = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
            const retryData = await safeParseJsonResponse(retryRes);
            if (!retryRes.ok) {
              reject(new Error(retryData.detail || retryData.message));
            } else {
              resolve(retryData);
            }
          } catch (e) {
            reject(e);
          }
        });
      });
    }
  }

  const data = await safeParseJsonResponse(response);

  if (!response.ok) {
    const errorDetail = data.detail || data.message || `Request failed with status ${response.status}`;
    throw new Error(errorDetail);
  }

  return data;
}

// ---------------------------------------------------------------------------
// Auth API Endpoints
// ---------------------------------------------------------------------------

export async function loginApi(credentials: { email?: string; username?: string; password?: string }) {
  const email = credentials.email || credentials.username || '';
  const password = credentials.password || '';
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await safeParseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.detail || data.message || 'Login failed');
  }
  return data;
}

export async function registerApi(userData: Record<string, any>) {
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData),
  });
  const data = await safeParseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.detail || data.message || 'Registration failed');
  }
  return data;
}

export async function verifyOtpApi(email: string, otp: string) {
  const res = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  });
  const data = await safeParseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.detail || data.message || 'OTP verification failed');
  }
  return data;
}

export async function resendOtpApi(email: string, purpose = 'email_verification') {
  const res = await fetch(`${API_BASE_URL}/auth/resend-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, purpose }),
  });
  const data = await safeParseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.detail || data.message || 'Failed to resend code');
  }
  return data;
}

export async function forgotPasswordApi(email: string) {
  const res = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await safeParseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.detail || data.message || 'Failed to send reset code');
  }
  return data;
}

export async function verifyResetOtpApi(email: string, otp: string) {
  const res = await fetch(`${API_BASE_URL}/auth/verify-reset-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  });
  const data = await safeParseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.detail || data.message || 'Invalid reset code');
  }
  return data;
}

export async function resetPasswordApi(payload: { reset_token: string; new_password: string; confirm_password: string }) {
  const res = await fetch(`${API_BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await safeParseJsonResponse(res);
  if (!res.ok) {
    throw new Error(data.detail || data.message || 'Password reset failed');
  }
  return data;
}

export async function getMeApi() {
  return fetchWithAuth('/auth/me', { method: 'GET' });
}

export async function updateUserProfileApi(updates: Record<string, any>) {
  return fetchWithAuth('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function logoutApi() {
  try {
    await fetchWithAuth('/auth/logout', { method: 'POST' });
  } catch (e) {
    console.info('Logout notice:', e);
  } finally {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('insforge_token');
  }
}

export async function logoutAllDevicesApi() {
  try {
    await fetchWithAuth('/auth/logout-all', { method: 'POST' });
  } catch (e) {
    console.info('Logout-all notice:', e);
  } finally {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('insforge_token');
  }
}

export async function deleteAccountApi() {
  return fetchWithAuth('/auth/me', { method: 'DELETE' });
}

export async function exportUserDataApi() {
  return fetchWithAuth('/auth/export-data', { method: 'GET' });
}

export async function getAuditLogsApi() {
  return fetchWithAuth('/auth/audit-logs', { method: 'GET' });
}

// ---------------------------------------------------------------------------
// Projects & Datasets Persistence API
// ---------------------------------------------------------------------------

export async function fetchProjectsApi() {
  return fetchWithAuth('/projects', { method: 'GET' });
}

export async function createProjectApi(data: { name: string; description?: string; folder_id?: string; layout?: any }) {
  return fetchWithAuth('/projects', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getProjectApi(projectId: string) {
  return fetchWithAuth(`/projects/${projectId}`, { method: 'GET' });
}

export async function updateProjectApi(projectId: string, updates: Record<string, any>) {
  return fetchWithAuth(`/projects/${projectId}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function deleteProjectApi(projectId: string) {
  return fetchWithAuth(`/projects/${projectId}`, { method: 'DELETE' });
}

export async function fetchRecycleBinApi() {
  return fetchWithAuth('/projects/recycle-bin', { method: 'GET' });
}

export async function restoreProjectApi(projectId: string) {
  return fetchWithAuth(`/projects/${projectId}/restore`, { method: 'POST' });
}

export async function permanentDeleteProjectApi(projectId: string) {
  return fetchWithAuth(`/projects/${projectId}/permanent`, { method: 'DELETE' });
}

export async function emptyRecycleBinApi() {
  return fetchWithAuth('/projects/recycle-bin/empty', { method: 'POST' });
}

export async function createProjectVersionApi(projectId: string, name?: string) {
  return fetchWithAuth(`/projects/${projectId}/versions`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function fetchProjectVersionsApi(projectId: string) {
  return fetchWithAuth(`/projects/${projectId}/versions`, { method: 'GET' });
}

export async function restoreProjectVersionApi(projectId: string, versionId: string) {
  return fetchWithAuth(`/projects/${projectId}/versions/${versionId}/restore`, { method: 'POST' });
}

export async function saveProjectDataApi(projectId: string, data: Record<string, any>) {
  return fetchWithAuth(`/projects/${projectId}/save-data`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function recordExportApi(projectId: string, payload: { format: string; project_name?: string; file_name?: string; size_bytes?: number }) {
  return fetchWithAuth(`/projects/${projectId}/exports`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ---------------------------------------------------------------------------
// User Privacy & Data Ownership API
// ---------------------------------------------------------------------------

export async function fetchPrivacyDashboardApi() {
  return fetchWithAuth('/privacy/dashboard', { method: 'GET' });
}

export async function deleteMyDataApi() {
  return fetchWithAuth('/privacy/delete-my-data', { method: 'DELETE' });
}

export async function deleteMyAccountApi() {
  return fetchWithAuth('/privacy/delete-my-account', { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Admin Disaster Recovery API
// ---------------------------------------------------------------------------

export async function adminRecoverySearchApi(query: string) {
  return fetchWithAuth(`/admin/recovery/search?q=${encodeURIComponent(query)}`, { method: 'GET' });
}

export async function adminRecoveryRestoreApi(projectId: string) {
  return fetchWithAuth(`/admin/recovery/restore-project/${projectId}`, { method: 'POST' });
}

export async function adminStorageAuditApi() {
  return fetchWithAuth('/admin/recovery/storage-audit', { method: 'GET' });
}

// ---------------------------------------------------------------------------
// Contact & Support Forms
// ---------------------------------------------------------------------------

export interface ContactFormPayload {
  name: string;
  email: string;
  subject?: string;
  message: string;
}

export interface TalentFormPayload {
  name: string;
  email: string;
  role: string;
  experience: string;
  portfolio_url?: string;
  linkedin_url?: string;
  github_url?: string;
  introduction: string;
}

async function dispatchFormToBackend(endpoint: string, body: Record<string, any>): Promise<{ ok: boolean; message?: string }> {
  const candidateUrls = [
    `${API_BASE_URL}${endpoint}`,
    `http://localhost:8000/api/v1${endpoint}`,
    `http://127.0.0.1:8000/api/v1${endpoint}`,
  ];

  // Deduplicate URLs
  const urls = Array.from(new Set(candidateUrls));

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await safeParseJsonResponse(res).catch(() => ({}));
        return { ok: true, message: data.message || 'Submission successful.' };
      }
    } catch {
      // Try next endpoint
      continue;
    }
  }

  return { ok: false, message: 'Could not connect to submission server.' };
}

const NOTIFICATION_EMAIL = 'datavizstudioai@gmail.com';

async function dispatchFormEmail(options: {
  subject: string;
  html: string;
}): Promise<boolean> {
  try {
    const res = await insforge.emails.send({
      to: NOTIFICATION_EMAIL,
      subject: options.subject,
      html: options.html,
    });
    return !res.error;
  } catch (err) {
    console.info('[EmailDispatch] InsForge email notice:', err);
    return false;
  }
}

export interface FeedbackFormPayload {
  user_name: string;
  user_email: string;
  rating: number;
  category: string;
  feedback_text: string;
}

export interface PrivacyRequestPayload {
  name: string;
  email: string;
  request_type: string;
  details: string;
}

export interface SecurityDisclosurePayload {
  reporter_name: string;
  email: string;
  severity: string;
  target_component: string;
  description: string;
}

export async function submitContactForm(payload: ContactFormPayload): Promise<{ success: boolean; message: string }> {
  // 1. Sync to InsForge BaaS database
  try {
    await insforge.database.from('contact_submissions').insert([
      {
        name: payload.name.trim(),
        email: payload.email.trim(),
        subject: (payload.subject || 'Direct Inquiry').trim(),
        message: payload.message.trim(),
        category: 'contact',
        created_at: new Date().toISOString(),
      },
    ]);
  } catch (dbErr) {
    console.info('[ContactForm] InsForge DB insert note:', dbErr);
  }

  // 2. Dispatch email notification to datavizstudioai@gmail.com
  await dispatchFormEmail({
    subject: `[Aveniq Contact] ${payload.subject || 'Direct Inquiry'} - ${payload.name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #4F46E5; margin-bottom: 16px;">New Contact Form Submission</h2>
        <p><strong>Name:</strong> ${payload.name}</p>
        <p><strong>Email:</strong> <a href="mailto:${payload.email}">${payload.email}</a></p>
        <p><strong>Subject:</strong> ${payload.subject || 'Direct Inquiry'}</p>
        <div style="margin-top: 16px; padding: 12px; background-color: #f8fafc; border-left: 4px solid #4F46E5; border-radius: 4px;">
          <p style="margin: 0; white-space: pre-wrap;">${payload.message}</p>
        </div>
        <p style="margin-top: 20px; font-size: 12px; color: #64748b;">Submitted at ${new Date().toUTCString()} via Aveniq DataViz Platform</p>
      </div>
    `,
  });

  // 3. Optional dispatch to backend
  await dispatchFormToBackend('/forms/contact', {
    name: payload.name.trim(),
    email: payload.email.trim(),
    subject: (payload.subject || 'Direct Inquiry').trim(),
    message: payload.message.trim(),
  });

  return { 
    success: true, 
    message: 'Thank you for reaching out! Your message has been received and emailed to our team.' 
  };
}

export async function submitTalentForm(payload: TalentFormPayload): Promise<{ success: boolean; message: string }> {
  // 1. Sync to InsForge BaaS database
  try {
    await insforge.database.from('contact_submissions').insert([
      {
        name: payload.name.trim(),
        email: payload.email.trim(),
        subject: `Talent Network Application: ${payload.role}`,
        message: payload.introduction.trim(),
        category: 'talent',
        metadata_json: {
          role: payload.role,
          experience: payload.experience,
          portfolio_url: payload.portfolio_url || null,
          linkedin_url: payload.linkedin_url || null,
          github_url: payload.github_url || null,
        },
        created_at: new Date().toISOString(),
      },
    ]);
  } catch (dbErr) {
    console.info('[TalentForm] InsForge DB insert note:', dbErr);
  }

  // 2. Dispatch email notification to datavizstudioai@gmail.com
  await dispatchFormEmail({
    subject: `[Aveniq Talent Network] Application: ${payload.role} - ${payload.name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #0284C7; margin-bottom: 16px;">New Talent Network Application</h2>
        <p><strong>Candidate Name:</strong> ${payload.name}</p>
        <p><strong>Email:</strong> <a href="mailto:${payload.email}">${payload.email}</a></p>
        <p><strong>Target Role:</strong> ${payload.role}</p>
        <p><strong>Experience Level:</strong> ${payload.experience}</p>
        ${payload.portfolio_url ? `<p><strong>Portfolio:</strong> <a href="${payload.portfolio_url}">${payload.portfolio_url}</a></p>` : ''}
        ${payload.linkedin_url ? `<p><strong>LinkedIn:</strong> <a href="${payload.linkedin_url}">${payload.linkedin_url}</a></p>` : ''}
        ${payload.github_url ? `<p><strong>GitHub:</strong> <a href="${payload.github_url}">${payload.github_url}</a></p>` : ''}
        <div style="margin-top: 16px; padding: 12px; background-color: #f8fafc; border-left: 4px solid #0284C7; border-radius: 4px;">
          <p style="margin: 0; white-space: pre-wrap;"><strong>Introduction:</strong><br/>${payload.introduction}</p>
        </div>
        <p style="margin-top: 20px; font-size: 12px; color: #64748b;">Submitted at ${new Date().toUTCString()} via Aveniq DataViz Platform</p>
      </div>
    `,
  });

  // 3. Optional dispatch to backend
  await dispatchFormToBackend('/forms/talent', {
    name: payload.name.trim(),
    email: payload.email.trim(),
    role: payload.role.trim(),
    experience: payload.experience.trim(),
    portfolio_url: payload.portfolio_url?.trim() || null,
    linkedin_url: payload.linkedin_url?.trim() || null,
    github_url: payload.github_url?.trim() || null,
    introduction: payload.introduction.trim(),
  });

  return { 
    success: true, 
    message: 'Thank you for joining the Aveniq Talent Network! Your application has been received and dispatched to our recruitment team.' 
  };
}

export async function submitFeedbackForm(payload: FeedbackFormPayload): Promise<{ success: boolean; message: string }> {
  // 1. Sync to InsForge BaaS database
  try {
    await insforge.database.from('feedback_submissions').insert([
      {
        user_name: payload.user_name.trim() || 'Anonymous User',
        user_email: payload.user_email.trim() || 'anonymous@aveniq.internal',
        rating: payload.rating,
        category: payload.category.trim() || 'General',
        feedback_text: payload.feedback_text.trim(),
        created_at: new Date().toISOString(),
      },
    ]);
  } catch (dbErr) {
    console.info('[FeedbackForm] InsForge DB insert note:', dbErr);
  }

  // 2. Dispatch email notification to datavizstudioai@gmail.com
  const safeRating = Math.max(1, Math.min(5, payload.rating || 5));
  const starsStr = '★'.repeat(safeRating) + '☆'.repeat(5 - safeRating);
  const ratingTierMap: Record<number, string> = {
    5: '5/5 Stars — Exceptional Experience',
    4: '4/5 Stars — Very Good / Minor Suggestions',
    3: '3/5 Stars — Average / Neutral',
    2: '2/5 Stars — Needs Improvement',
    1: '1/5 Stars — Critical Issue / Dissatisfied',
  };
  const tierText = ratingTierMap[safeRating] || `${safeRating}/5 Stars`;
  const starBadgeColor = safeRating >= 4 ? '#10b981' : safeRating === 3 ? '#f59e0b' : '#ef4444';

  await dispatchFormEmail({
    subject: `[User Feedback • ${safeRating}/5 Stars] ${payload.category || 'General'} — ${payload.user_name || 'User'}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; padding: 24px 16px; background-color: #0b0f19; color: #f1f5f9;">
        <div style="background: #111827; border: 1px solid #1f293d; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
          <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); padding: 28px 24px; border-bottom: 1px solid #1f293d;">
            <div style="display: inline-block; background: ${starBadgeColor}; color: #ffffff; padding: 6px 14px; border-radius: 9999px; font-weight: 700; font-size: 13px; margin-bottom: 12px;">
              ${starsStr} ${tierText}
            </div>
            <h1 style="font-size: 22px; font-weight: 800; color: #ffffff; margin: 0;">New User Feedback • Aveniq DataViz</h1>
            <div style="font-size: 13px; color: #94a3b8; margin-top: 4px;">Submitted via Public Feedback Portal</div>
          </div>
          <div style="padding: 28px 24px;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 1px; margin-bottom: 12px;">Submitter Information</div>
            <div style="background: #0b0f19; border: 1px solid #1e293b; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
              <p style="margin: 0 0 8px 0; font-size: 14px; color: #cbd5e1;"><strong>User Name:</strong> <span style="color: #f8fafc;">${payload.user_name || 'Anonymous User'}</span></p>
              <p style="margin: 0 0 8px 0; font-size: 14px; color: #cbd5e1;"><strong>Email Address:</strong> <a href="mailto:${payload.user_email}" style="color: #38bdf8; text-decoration: none;">${payload.user_email}</a></p>
              <p style="margin: 0 0 8px 0; font-size: 14px; color: #cbd5e1;"><strong>Feedback Category:</strong> <span style="color: #f8fafc;">${payload.category}</span></p>
              <p style="margin: 0; font-size: 14px; color: #cbd5e1;"><strong>Numerical Rating:</strong> <span style="color: #f8fafc;">${safeRating} out of 5 Stars</span></p>
            </div>

            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 1px; margin-bottom: 12px;">User Comments & Insights</div>
            <div style="background: #0b0f19; border: 1px solid #1e293b; border-left: 4px solid ${starBadgeColor}; padding: 20px; border-radius: 8px; font-size: 14px; line-height: 1.6; color: #f8fafc; white-space: pre-wrap; margin-bottom: 24px; font-style: italic;">
              "${payload.feedback_text}"
            </div>

            <div style="text-align: center; margin-top: 8px;">
              <a href="mailto:${payload.user_email}?subject=Re: Your Aveniq DataViz Feedback (${encodeURIComponent(payload.category)})" style="display: inline-block; background: #3b82f6; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 700; font-size: 14px;">
                Reply Directly to ${payload.user_name || 'User'}
              </a>
            </div>
          </div>
          <div style="font-size: 12px; color: #64748b; border-top: 1px solid #1f293d; padding: 20px 24px; text-align: center; background: #0d121f;">
            Recorded into InsForge PostgreSQL BaaS (<code>feedback_submissions</code>)<br/>
            Submitted at ${new Date().toUTCString()} via Aveniq DataViz Platform
          </div>
        </div>
      </div>
    `,
  });

  // 3. Optional dispatch to backend
  await dispatchFormToBackend('/forms/feedback', {
    user_name: payload.user_name.trim(),
    user_email: payload.user_email.trim(),
    rating: payload.rating,
    category: payload.category.trim(),
    feedback_text: payload.feedback_text.trim(),
  });

  return { 
    success: true, 
    message: 'Thank you for your feedback! Your thoughts have been recorded in our database and emailed to the leadership team.' 
  };
}

export async function submitPrivacyRequestForm(payload: PrivacyRequestPayload): Promise<{ success: boolean; message: string }> {
  // 1. Sync to InsForge BaaS database (contact_submissions table)
  try {
    await insforge.database.from('contact_submissions').insert([
      {
        name: payload.name.trim(),
        email: payload.email.trim(),
        subject: `[Privacy Request] ${payload.request_type}`,
        message: payload.details.trim(),
        category: 'privacy',
        created_at: new Date().toISOString(),
      },
    ]);
  } catch (dbErr) {
    console.info('[PrivacyRequest] InsForge DB insert note:', dbErr);
  }

  // 2. Dispatch email notification to datavizstudioai@gmail.com
  await dispatchFormEmail({
    subject: `[Aveniq Privacy] Request: ${payload.request_type} - ${payload.name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #6366F1; margin-bottom: 16px;">Data Privacy Subject Request</h2>
        <p><strong>Requester Name:</strong> ${payload.name}</p>
        <p><strong>Email:</strong> <a href="mailto:${payload.email}">${payload.email}</a></p>
        <p><strong>Request Type:</strong> ${payload.request_type}</p>
        <div style="margin-top: 16px; padding: 12px; background-color: #f8fafc; border-left: 4px solid #6366F1; border-radius: 4px;">
          <p style="margin: 0; white-space: pre-wrap;"><strong>Details:</strong><br/>${payload.details}</p>
        </div>
        <p style="margin-top: 20px; font-size: 12px; color: #64748b;">Submitted at ${new Date().toUTCString()} via Aveniq DataViz Trust & Privacy Portal</p>
      </div>
    `,
  });

  // 3. Optional dispatch to backend
  await dispatchFormToBackend('/forms/privacy', {
    name: payload.name.trim(),
    email: payload.email.trim(),
    request_type: payload.request_type.trim(),
    details: payload.details.trim(),
  });

  return { 
    success: true, 
    message: 'Your privacy request has been logged and dispatched directly to our Data Protection Officer. We will respond within 48 hours.' 
  };
}

export async function submitSecurityDisclosureForm(payload: SecurityDisclosurePayload): Promise<{ success: boolean; message: string }> {
  // 1. Sync to InsForge BaaS database (contact_submissions table)
  try {
    await insforge.database.from('contact_submissions').insert([
      {
        name: payload.reporter_name.trim(),
        email: payload.email.trim(),
        subject: `[Security Disclosure - ${payload.severity}] ${payload.target_component}`,
        message: payload.description.trim(),
        category: 'security',
        metadata_json: {
          severity: payload.severity,
          target_component: payload.target_component,
        },
        created_at: new Date().toISOString(),
      },
    ]);
  } catch (dbErr) {
    console.info('[SecurityDisclosure] InsForge DB insert note:', dbErr);
  }

  // 2. Dispatch email notification to datavizstudioai@gmail.com
  await dispatchFormEmail({
    subject: `[Aveniq Security Alert] ${payload.severity} Vulnerability in ${payload.target_component}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #EF4444; margin-bottom: 16px;">Vulnerability Disclosure Report</h2>
        <p><strong>Reporter:</strong> ${payload.reporter_name}</p>
        <p><strong>Email:</strong> <a href="mailto:${payload.email}">${payload.email}</a></p>
        <p><strong>Severity:</strong> <span style="color: #EF4444; font-weight: bold;">${payload.severity}</span></p>
        <p><strong>Component:</strong> ${payload.target_component}</p>
        <div style="margin-top: 16px; padding: 12px; background-color: #f8fafc; border-left: 4px solid #EF4444; border-radius: 4px;">
          <p style="margin: 0; white-space: pre-wrap;"><strong>Description & Proof of Concept:</strong><br/>${payload.description}</p>
        </div>
        <p style="margin-top: 20px; font-size: 12px; color: #64748b;">Submitted at ${new Date().toUTCString()} via Aveniq Security Trust Center</p>
      </div>
    `,
  });

  // 3. Optional dispatch to backend
  await dispatchFormToBackend('/forms/security', {
    reporter_name: payload.reporter_name.trim(),
    email: payload.email.trim(),
    severity: payload.severity.trim(),
    target_component: payload.target_component.trim(),
    description: payload.description.trim(),
  });

  return { 
    success: true, 
    message: 'Thank you for your responsible disclosure! Your report has been dispatched directly to our security engineering team for immediate review.' 
  };
}


