import { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, ArrowRight, ArrowLeft, AlertCircle, RefreshCw, Home, KeyRound } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './Auth.module.css';
import { API_URL, classifyFetchError, safeParseJsonResponse } from '../services/api';
import { insforge, sendPasswordResetOtpWithInsForge, verifyPasswordResetOtpWithInsForge } from '../services/insforge';
import { useSEO } from '../hooks/useSEO';

export default function ForgotPassword() {
  useSEO({
    title: 'Forgot Password — Reset Your Access | Aveniq DataViz',
    description: 'Reset your Aveniq DataViz password securely using a one-time code sent to your registered email address.',
    canonical: 'https://amz8z8u9.insforge.site/forgot-password',
  });

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');

  // Timers
  const [expirySeconds, setExpirySeconds] = useState(600); // 10 mins
  const [cooldownSeconds, setCooldownSeconds] = useState(60); // 60s cooldown

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (step !== 2 || expirySeconds <= 0) return;
    const timer = setInterval(() => {
      setExpirySeconds((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [step, expirySeconds]);

  useEffect(() => {
    if (step !== 2 || cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [step, cooldownSeconds]);

  const maskedEmail = useMemo(() => {
    if (!email || !email.includes('@')) return email;
    const [name, domain] = email.split('@');
    if (name.length <= 2) return `${name}***@${domain}`;
    return `${name[0]}***${name[name.length - 1]}@${domain}`;
  }, [email]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    setIsLoading(true);
    setError('');

    try {
      let dispatched = false;
      let errDetail = '';

      // 1. Dispatch via FastAPI backend if running
      try {
        const response = await fetch(`${API_URL}/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail }),
        });
        const data = await safeParseJsonResponse(response);
        if (response.ok) {
          dispatched = true;
        } else if (response.status === 404) {
          setError('No account found.');
          setIsLoading(false);
          return;
        } else if (data.detail) {
          errDetail = data.detail;
        }
      } catch (backendErr) {
        console.info('[ForgotPassword] Backend note:', backendErr);
      }

      // 2. Dispatch via InsForge BaaS
      try {
        const [insRes] = await Promise.all([
          sendPasswordResetOtpWithInsForge(cleanEmail),
          insforge.auth.sendResetPasswordEmail({ email: cleanEmail }).catch(() => null),
        ]);
        if (insRes.success) {
          dispatched = true;
        } else if (insRes.notFound || insRes.error === 'No account found.') {
          setError('No account found.');
          setIsLoading(false);
          return;
        } else if (insRes.error && !dispatched) {
          errDetail = insRes.error;
        }
      } catch (insErr) {
        console.info('[ForgotPassword] InsForge note:', insErr);
      }

      if (dispatched) {
        setStep(2);
        setExpirySeconds(600);
        setCooldownSeconds(60);
      } else {
        setError(errDetail || 'No account found.');
      }
    } catch (err: unknown) {
      console.error('[Forgot Password Error]:', err);
      setError(classifyFetchError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDigitChange = (index: number, value: string) => {
    const cleanVal = value.replace(/[^0-9]/g, '');
    if (!cleanVal) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    const next = [...otpDigits];
    next[index] = cleanVal[cleanVal.length - 1];
    setOtpDigits(next);

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 6);
    if (!pasted) return;

    const next = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      next[i] = pasted[i] || '';
    }
    setOtpDigits(next);

    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const executeVerify = async (codeToVerify: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = codeToVerify.trim();
    if (cleanCode.length !== 6) {
      setError('Please enter the full 6-digit password reset code.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      let verifiedOk = false;
      let token = 'reset_' + Date.now();
      let insforgeToken = '';
      let backendToken = '';

      // 1. Try InsForge Native Auth reset token exchange
      try {
        const exRes = await insforge.auth.exchangeResetPasswordToken({
          email: cleanEmail,
          code: cleanCode,
        });
        if (exRes?.data?.token && !exRes.error) {
          verifiedOk = true;
          insforgeToken = exRes.data.token;
          token = exRes.data.token;
        }
      } catch (exErr) {
        console.info('[ForgotPassword] exchangeResetPasswordToken note:', exErr);
      }

      // 2. Verify with InsForge Database BaaS (public.otp_verifications)
      try {
        const insRes = await verifyPasswordResetOtpWithInsForge(cleanEmail, cleanCode);
        if (insRes.success) {
          verifiedOk = true;
          if (insRes.accessToken && !insforgeToken) {
            token = insRes.accessToken;
          }
        }
      } catch (insErr) {
        console.info('[ForgotPassword verify note]:', insErr);
      }

      // 3. Verify with FastAPI backend if running
      try {
        const response = await fetch(`${API_URL}/auth/verify-reset-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, otp: cleanCode }),
        });

        const data = await safeParseJsonResponse(response);
        if (response.ok) {
          verifiedOk = true;
          if (data.reset_token) {
            backendToken = data.reset_token;
            if (!insforgeToken) token = data.reset_token;
          }
        }
      } catch (backendErr) {
        console.info('[ForgotPassword backend verify note]:', backendErr);
      }

      if (verifiedOk) {
        sessionStorage.setItem('reset_token', token);
        sessionStorage.setItem('reset_email', cleanEmail);
        sessionStorage.setItem('reset_otp_code', cleanCode);
        if (insforgeToken) sessionStorage.setItem('reset_insforge_token', insforgeToken);
        if (backendToken) sessionStorage.setItem('reset_backend_token', backendToken);
        navigate('/reset-password');
      } else {
        setError('Invalid or expired password reset code. Please check your inbox or click Resend Code.');
      }
    } catch (err: unknown) {
      console.error('[Verify Reset OTP Error]:', err);
      setError(classifyFetchError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const fullOtp = otpDigits.join('');
    await executeVerify(fullOtp);
  };

  const handleResend = async () => {
    if (cooldownSeconds > 0 || isResending) return;
    const cleanEmail = email.trim().toLowerCase();
    setIsResending(true);
    setError('');

    try {
      await sendPasswordResetOtpWithInsForge(cleanEmail);

      // Also trigger backend resend if running
      try {
        await fetch(`${API_URL}/auth/resend-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, purpose: 'password_reset' }),
        });
      } catch {}

      setExpirySeconds(600);
      setCooldownSeconds(60);
    } catch (err: unknown) {
      setError(classifyFetchError(err));
    } finally {
      setIsResending(false);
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

          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.div key="step1" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} transition={{ duration: 0.3 }}>
                <KeyRound size={44} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
                <h1 className={styles.title}>Forgot password?</h1>
                <p className={styles.subtitle}>
                  Enter your registered email address and we'll send you a 6-digit reset code.
                </p>

                {error && (
                  <div className={styles.errorAlert}>
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleRequestOtp}>
                  <div className={styles.formGroup}>
                    <label htmlFor="forgot-email" className={styles.label}>Email Address</label>
                    <div className={styles.inputWrapper}>
                      <Mail size={18} className={styles.inputIcon} />
                      <input
                        id="forgot-email"
                        type="email"
                        className={styles.input}
                        placeholder="name@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <button type="submit" className={styles.submitBtn} disabled={isLoading}>
                    {isLoading ? 'Searching Account...' : (
                      <>Send Reset Code <ArrowRight size={18} /></>
                    )}
                  </button>
                </form>

                <div className={styles.footer}>
                  <Link to="/login" className={styles.link} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}>
                    <ArrowLeft size={14} /> Back to Sign In
                  </Link>
                </div>
              </motion.div>
            ) : (
              <motion.div key="step2" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} transition={{ duration: 0.3 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  <span>Password Reset</span>
                  <span style={{ color: expirySeconds < 60 ? 'var(--error)' : 'var(--text-secondary)', fontWeight: 600 }}>
                    ⏱ Code expires in {formatTimer(expirySeconds)}
                  </span>
                </div>

                <Mail size={44} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
                <h1 className={styles.title}>Enter reset code</h1>
                <p className={styles.subtitle}>
                  We sent a 6-digit reset code to <strong>{maskedEmail}</strong>. Please check your inbox.
                </p>

              {error && (
                <div className={styles.errorAlert}>
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{error}</span>
                </div>
              )}

                <form onSubmit={handleVerifyOtp}>
                  <div className={styles.otpGrid}>
                    {otpDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => { inputRefs.current[idx] = el; }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        className={styles.otpInputBox}
                        value={digit}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(idx, e)}
                        onPaste={handlePaste}
                        disabled={isLoading}
                        autoFocus={idx === 0}
                        aria-label={`Digit ${idx + 1} of 6-digit reset code`}
                      />
                    ))}
                  </div>

                  <button
                    type="submit"
                    className={styles.submitBtn}
                    disabled={isLoading || otpDigits.join('').length !== 6 || expirySeconds <= 0}
                  >
                    {isLoading ? 'Verifying Code...' : 'Verify Code & Proceed'}
                  </button>
                </form>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2rem', fontSize: '0.875rem' }}>
                  <button
                    type="button"
                    onClick={handleResend}
                    className={styles.cooldownBtn}
                    disabled={cooldownSeconds > 0 || isResending}
                  >
                    <RefreshCw size={14} className={isResending ? 'animate-spin' : ''} />
                    {cooldownSeconds > 0 ? `Resend Code in ${cooldownSeconds}s` : 'Resend Code'}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setStep(1); setError(''); }}
                    className={styles.link}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}
                  >
                    <ArrowLeft size={14} /> Change Email
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className={styles.authRight}>
        <div className={styles.glow}></div>
        <div className={styles.graphic}>
          <h2 className={styles.graphicTitle}>Reset password securely.</h2>
          <p className={styles.graphicDesc}>
            Verify your identity with our encrypted single-use reset OTP to regain access to your analytical dashboard.
          </p>
        </div>
      </div>
    </main>
  );
}
