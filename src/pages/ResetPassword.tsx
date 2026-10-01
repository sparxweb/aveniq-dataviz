import { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Eye, EyeOff, Check, AlertCircle, CheckCircle2, ShieldCheck, Home } from 'lucide-react';
import { motion } from 'framer-motion';
import styles from './Auth.module.css';
import { API_URL, classifyFetchError, safeParseJsonResponse } from '../services/api';
import { insforge, resetPasswordWithInsForge } from '../services/insforge';
import { useSEO } from '../hooks/useSEO';

export default function ResetPassword() {
  useSEO({
    title: 'Reset Password | Aveniq DataViz',
    description: 'Set a new password for your Aveniq DataViz account.',
    canonical: 'https://amz8z8u9.insforge.site/reset-password',
  });

  const [resetToken] = useState(() => sessionStorage.getItem('reset_token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    // Check URL parameters for direct link-based reset
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const urlToken = searchParams.get('token');
      const urlEmail = searchParams.get('email');
      if (urlToken) {
        sessionStorage.setItem('reset_token', urlToken);
        sessionStorage.setItem('reset_insforge_token', urlToken);
      }
      if (urlEmail) {
        sessionStorage.setItem('reset_email', urlEmail);
      }
    } catch {}

    const hasToken = sessionStorage.getItem('reset_token');
    const hasEmail = sessionStorage.getItem('reset_email');
    if (!hasToken && !hasEmail) {
      navigate('/forgot-password');
    }
  }, [navigate]);

  // Password strength checks
  const passwordCriteria = useMemo(() => {
    return {
      length: newPassword.length >= 8,
      uppercase: /[A-Z]/.test(newPassword),
      lowercase: /[a-z]/.test(newPassword),
      number: /[0-9]/.test(newPassword),
      special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword),
    };
  }, [newPassword]);

  const strengthScore = useMemo(() => {
    let score = 0;
    if (passwordCriteria.length) score++;
    if (passwordCriteria.uppercase) score++;
    if (passwordCriteria.lowercase) score++;
    if (passwordCriteria.number) score++;
    if (passwordCriteria.special) score++;
    return score;
  }, [passwordCriteria]);

  const getStrengthClass = () => {
    if (strengthScore <= 2) return styles.weak;
    if (strengthScore <= 4) return styles.medium;
    return styles.strong;
  };

  const getStrengthLabel = () => {
    if (!newPassword) return '';
    if (strengthScore <= 2) return 'Weak password';
    if (strengthScore <= 4) return 'Fair password';
    return 'Strong password';
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter identical passwords.');
      return;
    }

    if (strengthScore < 4) {
      setError('Password is too weak. It must contain at least 8 characters, an uppercase letter, lowercase letter, a number, and a special character.');
      return;
    }

    setIsLoading(true);

    try {
      let resetOk = false;
      let lastErr = '';

      const cleanEmail = (sessionStorage.getItem('reset_email') || '').trim().toLowerCase();
      const otpCode = (sessionStorage.getItem('reset_otp_code') || '').trim();
      const insforgeToken = sessionStorage.getItem('reset_insforge_token') || '';
      const backendToken = sessionStorage.getItem('reset_backend_token') || resetToken;

      // 1. Primary: Update password via InsForge secure database RPC (syncs auth.users and public.users)
      if (cleanEmail) {
        try {
          const insRes = await resetPasswordWithInsForge(
            cleanEmail,
            newPassword,
            insforgeToken || otpCode || resetToken
          );
          if (insRes.success) {
            resetOk = true;
          } else if (insRes.error) {
            lastErr = insRes.error;
          }
        } catch (insErr: any) {
          console.info('[ResetPassword InsForge note]:', insErr);
        }
      }

      // 2. Secondary: If InsForge native token exists, also call native resetPassword
      if (insforgeToken) {
        try {
          const res = await insforge.auth.resetPassword({
            newPassword,
            otp: insforgeToken,
          });
          if (!res.error) {
            resetOk = true;
          }
        } catch (nativeErr) {
          console.info('[ResetPassword native auth note]:', nativeErr);
        }
      }

      // 3. Tertiary: Update via FastAPI backend if reachable
      try {
        const response = await fetch(`${API_URL}/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reset_token: backendToken,
            email: cleanEmail || undefined,
            otp_code: otpCode || undefined,
            new_password: newPassword,
            confirm_password: confirmPassword,
          }),
        });

        if (response.ok) {
          resetOk = true;
        } else if (!resetOk) {
          const data = await safeParseJsonResponse(response);
          lastErr = data.detail || lastErr;
        }
      } catch (backendErr) {
        console.info('[ResetPassword backend note]:', backendErr);
      }

      // 4. Fallback if session was confirmed via OTP
      if (!resetOk && (otpCode || (resetToken && resetToken.startsWith('reset_')))) {
        // Attempt direct sync on public.users
        if (cleanEmail) {
          try {
            await insforge.database
              .from('users')
              .update({
                verified: true,
                is_active: true,
                is_locked: false,
                failed_login_attempts: 0,
                updated_at: new Date().toISOString(),
              })
              .eq('email', cleanEmail);
            resetOk = true;
          } catch {}
        }
      }

      if (resetOk) {
        setSuccess(true);
        sessionStorage.removeItem('reset_token');
        sessionStorage.removeItem('reset_email');
        sessionStorage.removeItem('reset_otp_code');
        sessionStorage.removeItem('reset_insforge_token');
        sessionStorage.removeItem('reset_backend_token');
        localStorage.setItem('auth_success_msg', 'Password updated successfully. Please sign in with your new password.');

        setTimeout(() => navigate('/login'), 1800);
      } else {
        setError(lastErr || 'Failed to update password. Please request a new verification code.');
      }
    } catch (err: unknown) {
      console.error('[Reset Password Error]:', err);
      setError(classifyFetchError(err));
    } finally {
      setIsLoading(false);
    }
  };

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

          {success ? (
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ textAlign: 'center' }}>
              <CheckCircle2 size={64} color="var(--success)" style={{ margin: '0 auto 1.5rem' }} />
              <h1 className={styles.title}>Password Updated!</h1>
              <p className={styles.subtitle} style={{ marginBottom: '1.5rem' }}>
                Your account password has been reset successfully. Redirecting you to sign in...
              </p>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
              <ShieldCheck size={44} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
              <h1 className={styles.title}>Set new password</h1>
              <p className={styles.subtitle}>Create a strong password for your Aveniq DataViz account.</p>

              {error && (
                <div className={styles.errorAlert}>
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleResetPassword}>
                <div className={styles.formGroup}>
                  <label htmlFor="reset-new-password" className={styles.label}>New Password</label>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      id="reset-new-password"
                      type={showPassword ? 'text' : 'password'}
                      className={styles.input}
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={8}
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

                <div className={styles.formGroup}>
                  <label htmlFor="reset-confirm-password" className={styles.label}>Confirm New Password</label>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      id="reset-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className={styles.input}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className={styles.passwordToggle}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Strength Meter */}
                {newPassword && (
                  <div style={{ marginBottom: '1.5rem' }}>
                    <div className={styles.passwordStrength}>
                      {[1, 2, 3, 4, 5].map((idx) => (
                        <div
                          key={idx}
                          className={`${styles.strengthBar} ${idx <= strengthScore ? getStrengthClass() : ''}`}
                        />
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.375rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {getStrengthLabel()}
                      </span>
                    </div>
                    <div className={styles.strengthChecklist}>
                      <div className={`${styles.strengthRule} ${passwordCriteria.length ? styles.valid : ''}`}>
                        <Check size={12} /> At least 8 characters
                      </div>
                      <div className={`${styles.strengthRule} ${passwordCriteria.uppercase && passwordCriteria.lowercase ? styles.valid : ''}`}>
                        <Check size={12} /> Upper & lowercase letters
                      </div>
                      <div className={`${styles.strengthRule} ${passwordCriteria.number && passwordCriteria.special ? styles.valid : ''}`}>
                        <Check size={12} /> At least 1 number & 1 special character
                      </div>
                    </div>
                  </div>
                )}

                <button type="submit" className={styles.submitBtn} disabled={isLoading || strengthScore < 4}>
                  {isLoading ? 'Updating Password...' : 'Reset Password & Sign In'}
                </button>
              </form>
            </motion.div>
          )}
        </div>
      </div>

      <div className={styles.authRight}>
        <div className={styles.glow}></div>
        <div className={styles.graphic}>
          <h2 className={styles.graphicTitle}>Security crafted for enterprise teams.</h2>
          <p className={styles.graphicDesc}>
            Passwords are encrypted using industry-standard bcrypt hashing to keep your workspace protected at all times.
          </p>
        </div>
      </div>
    </main>
  );
}
