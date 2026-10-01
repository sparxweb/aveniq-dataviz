import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, AlertCircle, Eye, EyeOff, CheckCircle2, Home, UserCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import styles from './Auth.module.css';
import { useAuthStore } from '../store/useAuthStore';
import { API_URL, resendOtpApi } from '../services/api';
import { signInWithInsForge, recordUserAttendee, sendOtpWithInsForge } from '../services/insforge';
import { useSEO } from '../hooks/useSEO';

export default function Login() {
  useSEO({
    title: 'Sign In to Your Account | Aveniq DataViz',
    description: 'Log in to Aveniq DataViz to access your analytical dashboard, upload datasets, and generate interactive business intelligence reports.',
    canonical: 'https://amz8z8u9.insforge.site/login',
  });

  const [email, setEmail] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('email') || localStorage.getItem('remembered_email') || localStorage.getItem('verify_email') || '';
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const [unverifiedAccount, setUnverifiedAccount] = useState<{ email: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState(() => {
    const msg = localStorage.getItem('auth_success_msg') || '';
    if (msg) localStorage.removeItem('auth_success_msg');
    return msg;
  });

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { user: authUser, isAuthenticated, setUser } = useAuthStore();

  const handleResendVerification = async () => {
    const targetEmail = unverifiedAccount?.email || email.trim().toLowerCase();
    if (!targetEmail) return;
    setIsResending(true);
    try {
      // Dispatch via backend API or InsForge
      try {
        await resendOtpApi(targetEmail, 'email_verification');
      } catch {
        await sendOtpWithInsForge(targetEmail, 'email_verification');
      }
      setSuccessMsg('A new verification code has been dispatched to your email.');
    } catch (err: any) {
      setError(err?.message || 'Failed to resend verification code. Please wait 60 seconds.');
    } finally {
      setIsResending(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccessMsg('');
    setUnverifiedAccount(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanPassword) {
      setError('Email and password are required.');
      setIsLoading(false);
      return;
    }

    try {
      let loginSuccess = false;
      let userObj: any = null;

      // 1. Primary: Authenticate with FastAPI Backend
      try {
        const response = await fetch(`${API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            password: cleanPassword,
          }),
        });

        const contentType = response.headers.get('content-type') || '';
        let data: any = {};
        if (contentType.includes('application/json')) {
          data = await response.json();
        }

        if (response.ok) {
          localStorage.setItem('auth_token', data.access_token);
          localStorage.setItem('remembered_email', cleanEmail);
          userObj = data.user;
          loginSuccess = true;
        } else if (response.status === 403) {
          const detail = data.detail || '';
          if (detail.includes('locked') || detail.includes('Account temporarily locked')) {
            setError(detail);
          } else {
            setUnverifiedAccount({ email: cleanEmail });
            setError('Please verify your email before logging in.');
          }
          setIsLoading(false);
          return;
        } else {
          // Status 401, 404, or other status: do not exit early.
          // Allow fallback to InsForge BaaS which manages cloud authentication and recent password updates.
          console.info(`[Login] FastAPI Backend returned ${response.status}, attempting InsForge BaaS...`);
        }
      } catch (backendErr) {
        console.info('[Login] FastAPI Backend unreachable, attempting InsForge BaaS fallback:', backendErr);
      }

      // 2. Authenticate with InsForge BaaS if backend did not authenticate
      if (!loginSuccess) {
        try {
          const insforgeRes: any = await signInWithInsForge(cleanEmail, cleanPassword);
          if (insforgeRes.success && insforgeRes.user) {
            const u = insforgeRes.user;
            userObj = {
              id: u.id,
              name: u.name || cleanEmail.split('@')[0],
              email: u.email || cleanEmail,
              mobile: u.mobile,
              company: u.company,
              verified: true,
              is_active: true,
            };
            const token = insforgeRes.accessToken || u.id;
            localStorage.setItem('insforge_token', token);
            localStorage.setItem('auth_token', token);
            localStorage.setItem('remembered_email', cleanEmail);
            loginSuccess = true;
          } else if (insforgeRes.unverified) {
            setUnverifiedAccount({ email: cleanEmail });
            setError('Please verify your email before logging in.');
            setIsLoading(false);
            return;
          } else if (insforgeRes.notFound || (insforgeRes.error && insforgeRes.error.toLowerCase().includes('no account found'))) {
            setError('No account found with this email.');
            setIsLoading(false);
            return;
          } else {
            setError(insforgeRes.error || 'Incorrect email or password.');
            setIsLoading(false);
            return;
          }
        } catch (insforgeErr) {
          console.info('[Login] InsForge note:', insforgeErr);
          setError('Incorrect email or password.');
          setIsLoading(false);
          return;
        }
      }

      if (loginSuccess && userObj) {
        setUser(userObj);
        recordUserAttendee({
          email: userObj.email,
          name: userObj.name,
          event: 'user_login_success',
          timestamp: new Date().toISOString(),
        }).catch((e) => console.warn('[Attendee Log Note]:', e));

        navigate('/dashboard');
      }
    } catch (err: unknown) {
      console.error('[Login Error]:', err);
      setError('An unexpected error occurred during sign in. Please check your internet connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const isIncorrectPassword = error === 'Incorrect email or password.';
  const isNoAccount = error === 'No account found with this email.';

  return (
    <main className={styles.authContainer}>
      <div className={styles.authLeft}>
        <div className={styles.authCard}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
            <Link to="/" className={styles.logo} style={{ marginBottom: 0 }}>
              <img src="/logo-64.webp" alt="Aveniq DataViz" width="38" height="38" className={styles.authLogoImg} />
              <span className={styles.logoText}>Aveniq DataViz</span>
            </Link>

            <Link 
              to="/" 
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.375rem',
                fontSize: '0.8125rem',
                color: 'var(--text-secondary, #94a3b8)',
                padding: '0.375rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid var(--border-light, rgba(255,255,255,0.1))',
                background: 'var(--bg-secondary, rgba(255,255,255,0.03))',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
              }}
              title="Return to Home Page"
            >
              <Home size={15} />
              <span>Home</span>
            </Link>
          </div>

          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <h1 className={styles.title}>Welcome back</h1>
            <p className={styles.subtitle}>Enter your credentials to access your dashboard.</p>

            {isAuthenticated && authUser && (
              <div style={{
                background: 'rgba(99, 102, 241, 0.1)',
                border: '1px solid rgba(99, 102, 241, 0.3)',
                borderRadius: '8px',
                padding: '0.875rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
                  <UserCheck size={18} color="var(--accent-primary, #6366f1)" />
                  <span>Logged in as <strong>{authUser.name || authUser.email}</strong></span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  style={{
                    background: 'var(--accent-primary, #6366f1)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.375rem 0.75rem',
                    fontSize: '0.8125rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Dashboard &rarr;
                </button>
              </div>
            )}

            {successMsg && (
              <div className={styles.successAlert}>
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Unverified Account Banner - ONLY here are verification options displayed */}
            {unverifiedAccount && (
              <div style={{
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                borderRadius: '8px',
                padding: '0.875rem 1rem',
                marginBottom: '1.25rem',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <AlertCircle size={18} color="#f59e0b" />
                  <strong style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>Email Verification Required</strong>
                </div>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', margin: '0 0 10px 0', lineHeight: 1.5 }}>
                  Please verify your email before logging in.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem('verify_email', unverifiedAccount.email);
                      navigate('/verify?email=' + encodeURIComponent(unverifiedAccount.email));
                    }}
                    style={{
                      background: 'var(--accent-primary, #6366f1)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '0.45rem 0.9rem',
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.375rem',
                    }}
                  >
                    <span>Verify Email</span>
                    <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={isResending}
                    onClick={handleResendVerification}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      color: 'var(--text-primary, #ffffff)',
                      border: '1px solid var(--border-light, rgba(255, 255, 255, 0.15))',
                      borderRadius: '6px',
                      padding: '0.45rem 0.9rem',
                      fontSize: '0.8125rem',
                      fontWeight: 500,
                      cursor: isResending ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.375rem',
                    }}
                  >
                    <span>{isResending ? 'Sending code...' : 'Resend Verification Code'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Error Banner */}
            {error && !unverifiedAccount && (
              <div className={styles.errorAlert} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.75rem', width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>

                {/* Incorrect Password Actions: Try Again & Forgot Password ONLY */}
                {isIncorrectPassword && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.25rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setPassword('');
                        setError('');
                        passwordInputRef.current?.focus();
                      }}
                      style={{
                        background: 'rgba(239, 68, 68, 0.15)',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        color: '#f87171',
                        borderRadius: '6px',
                        padding: '0.35rem 0.75rem',
                        fontSize: '0.8125rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      Try Again
                    </button>
                    <Link
                      to="/forgot-password"
                      style={{
                        color: 'var(--text-secondary, #94a3b8)',
                        fontSize: '0.8125rem',
                        textDecoration: 'underline',
                        fontWeight: 500,
                      }}
                    >
                      Forgot Password?
                    </Link>
                  </div>
                )}

                {/* No Account Found Action: Sign Up ONLY */}
                {isNoAccount && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.25rem' }}>
                    <Link
                      to="/register"
                      style={{
                        background: 'var(--accent-primary, #6366f1)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '0.4rem 0.85rem',
                        fontSize: '0.8125rem',
                        fontWeight: 600,
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <span>Sign Up</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleLogin}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Email address</label>
                <div className={styles.inputWrapper}>
                  <Mail size={18} className={styles.inputIcon} />
                  <input
                    type="email"
                    className={styles.input}
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label className={styles.label} style={{ marginBottom: 0 }}>Password</label>
                  <Link to="/forgot-password" className={styles.link} style={{ fontSize: '0.8125rem' }}>
                    Forgot password?
                  </Link>
                </div>
                <div className={styles.inputWrapper}>
                  <Lock size={18} className={styles.inputIcon} />
                  <input
                    ref={passwordInputRef}
                    type={showPassword ? 'text' : 'password'}
                    className={styles.input}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" className={styles.submitBtn} disabled={isLoading}>
                {isLoading ? 'Signing in...' : (
                  <>Sign In <ArrowRight size={18} /></>
                )}
              </button>
            </form>

            <div className={styles.footer}>
              Don't have an account? <Link to="/register" className={styles.link}>Sign up for free</Link>
            </div>
          </motion.div>
        </div>
      </div>

      <div className={styles.authRight}>
        <div className={styles.glow}></div>
        <div className={styles.graphic}>
          <h2 className={styles.graphicTitle}>Analyze data at the speed of thought.</h2>
          <p className={styles.graphicDesc}>
            Join thousands of data professionals using Aveniq DataViz to turn complex data into interactive visualizations in seconds.
          </p>
        </div>
      </div>
    </main>
  );
}
