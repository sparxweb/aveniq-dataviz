import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Mail, CheckCircle2, AlertCircle, RefreshCw, ArrowLeft, Home, Edit3 } from 'lucide-react';
import { motion } from 'framer-motion';
import styles from './Auth.module.css';
import { API_URL } from '../services/api';
import { sendOtpWithInsForge, verifyOtpWithInsForge } from '../services/insforge';
import { useSEO } from '../hooks/useSEO';

export default function VerifyEmail() {
  useSEO({
    title: 'Verify Email | Aveniq DataViz',
    description: 'Verify your email address to access your Aveniq DataViz workspace.',
    canonical: 'https://amz8z8u9.insforge.site/verify',
  });

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const emailParam = searchParams.get('email') || '';
  const storedEmail = localStorage.getItem('verify_email') || localStorage.getItem('remembered_email') || '';
  const initialEmail = (emailParam || storedEmail).trim();

  const [email, setEmail] = useState(initialEmail);
  const [isEditingEmail, setIsEditingEmail] = useState(!initialEmail);
  const [newEmailInput, setNewEmailInput] = useState('');
  
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [resendNotice, setResendNotice] = useState('');

  // Timers
  const [expirySeconds, setExpirySeconds] = useState(600); // 10 minutes
  const [cooldownSeconds, setCooldownSeconds] = useState(60); // 60s resend cooldown

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [prevEmailParam, setPrevEmailParam] = useState(emailParam);
  if (emailParam && emailParam !== prevEmailParam) {
    setPrevEmailParam(emailParam);
    setEmail(emailParam);
    localStorage.setItem('verify_email', emailParam);
  }

  // 10-minute expiry countdown timer
  useEffect(() => {
    if (expirySeconds <= 0) return;
    const timer = setInterval(() => {
      setExpirySeconds((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [expirySeconds]);

  // 60-second resend cooldown timer
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const maskedEmail = useMemo(() => {
    if (!email || !email.includes('@')) return email || 'your email';
    const [name, domain] = email.split('@');
    if (name.length <= 2) return `${name}***@${domain}`;
    return `${name[0]}***${name[name.length - 1]}@${domain}`;
  }, [email]);

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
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

  const executeVerify = async (cleanEmail: string, codeToVerify: string) => {
    setIsVerifying(true);
    setError('');
    setResendNotice('');

    try {
      let verifiedOk = false;

      // 1. First: Try InsForge Database & Native Auth OTP verification
      try {
        const insResult = await verifyOtpWithInsForge(cleanEmail, codeToVerify);
        if (insResult.success) {
          verifiedOk = true;
        } else if (insResult.error) {
          console.info('[VerifyEmail] InsForge note:', insResult.error);
        }
      } catch (insErr) {
        console.info('[VerifyEmail] InsForge exception:', insErr);
      }

      // 2. Second: Try FastAPI Backend OTP verification (if running / configured)
      if (!verifiedOk) {
        try {
          const response = await fetch(`${API_URL}/auth/verify-otp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: cleanEmail,
              otp: codeToVerify,
            }),
          });

          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const data = await response.json();
            if (response.ok) {
              verifiedOk = true;
            } else if (data.detail) {
              setError(data.detail);
            }
          }
        } catch (backendErr) {
          console.info('[VerifyEmail] FastAPI Backend note:', backendErr);
        }
      }

      if (verifiedOk) {
        setSuccess(true);
        localStorage.removeItem('verify_email');
        localStorage.removeItem('active_otp_' + cleanEmail);
        localStorage.removeItem('pending_otp_' + cleanEmail);
        localStorage.removeItem('latest_active_otp');
        localStorage.setItem('remembered_email', cleanEmail);
        localStorage.setItem('auth_success_msg', 'Your email address has been verified successfully! Please sign in.');

        // Redirect to Login page per enterprise registration workflow
        setTimeout(() => navigate('/login?email=' + encodeURIComponent(cleanEmail)), 1200);
      } else {
        if (!error) {
          setError('Invalid or expired verification code. Please check your inbox or click Resend Code below.');
        }
      }
    } catch (err: unknown) {
      console.error('[Verify Email Error]:', err);
      setError('An unexpected error occurred while verifying your code. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please provide your email address to verify.');
      setIsEditingEmail(true);
      return;
    }

    const fullOtp = otpDigits.join('').trim();
    if (fullOtp.length !== 6) {
      setError('Please enter the full 6-digit verification code sent to your email.');
      return;
    }

    await executeVerify(cleanEmail, fullOtp);
  };

  const handleResend = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please provide your email address first.');
      setIsEditingEmail(true);
      return;
    }
    if (cooldownSeconds > 0 || isResending) return;

    setIsResending(true);
    setError('');
    setResendNotice('');

    try {
      await sendOtpWithInsForge(cleanEmail);

      setExpirySeconds(600);
      setCooldownSeconds(60);
      setResendNotice(`A fresh 6-digit verification code has been dispatched to ${cleanEmail}. Please check your inbox and spam folder.`);
    } catch (err: unknown) {
      console.error('[VerifyEmail] Resend error:', err);
      setError('Unable to resend verification code right now. Please check your internet connection and try again.');
    } finally {
      setIsResending(false);
    }
  };

  const handleSaveCustomEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newEmailInput.trim().toLowerCase();
    if (clean && clean.includes('@')) {
      setEmail(clean);
      localStorage.setItem('verify_email', clean);
      setIsEditingEmail(false);
      setError('');
      setResendNotice('');
      sendOtpWithInsForge(clean).catch(() => {});
      setCooldownSeconds(60);
      setExpirySeconds(600);
    } else {
      setError('Please enter a valid email address.');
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
              <h1 className={styles.title}>Email Verified!</h1>
              <p className={styles.subtitle} style={{ marginBottom: '1.5rem' }}>
                Your account has been activated successfully. Redirecting you to sign in...
              </p>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                <span>Step 2 of 2 &bull; Verification</span>
                <span style={{ color: expirySeconds < 60 ? 'var(--error)' : 'var(--text-secondary)', fontWeight: 600 }}>
                  ⏱ Code expires in {formatTimer(expirySeconds)}
                </span>
              </div>

              <Mail size={44} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
              <h1 className={styles.title}>Check your email</h1>
              
              {isEditingEmail ? (
                <form onSubmit={handleSaveCustomEmail} style={{ marginBottom: '1.25rem' }}>
                  <label htmlFor="verify-email-input" className={styles.subtitle} style={{ display: 'block', marginBottom: '0.75rem' }}>
                    Enter the email address you registered with:
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      id="verify-email-input"
                      type="email"
                      value={newEmailInput}
                      onChange={(e) => setNewEmailInput(e.target.value)}
                      placeholder="name@company.com"
                      className={styles.input}
                      required
                      autoFocus
                    />
                    <button
                      type="submit"
                      style={{
                        background: 'var(--accent-primary, #6366f1)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '0 1rem',
                        fontWeight: 600,
                        fontSize: '0.875rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Send Code
                    </button>
                  </div>
                </form>
              ) : (
                <p className={styles.subtitle}>
                  We sent a 6-digit verification code to <strong>{maskedEmail}</strong>.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setNewEmailInput(email);
                      setIsEditingEmail(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent-primary, #6366f1)',
                      cursor: 'pointer',
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      textDecoration: 'underline',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: 0,
                    }}
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                </p>
              )}

              {resendNotice && (
                <div className={styles.successAlert} style={{ marginBottom: '1.25rem' }}>
                  <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{resendNotice}</span>
                </div>
              )}

              {error && (
                <div className={styles.errorAlert} style={{ marginBottom: '1.25rem' }}>
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleVerify}>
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
                      disabled={isVerifying}
                      autoFocus={idx === 0}
                      aria-label={`Digit ${idx + 1} of 6-digit verification code`}
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={isVerifying || otpDigits.join('').length !== 6 || !email}
                >
                  {isVerifying ? 'Verifying Code...' : 'Verify & Activate Account'}
                </button>
              </form>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2rem', fontSize: '0.875rem' }}>
                <button
                  type="button"
                  onClick={handleResend}
                  className={styles.cooldownBtn}
                  disabled={cooldownSeconds > 0 || isResending || !email}
                >
                  <RefreshCw size={14} className={isResending ? 'animate-spin' : ''} />
                  {cooldownSeconds > 0 ? `Resend Code in ${cooldownSeconds}s` : 'Resend Code'}
                </button>

                <Link
                  to="/login"
                  className={styles.link}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}
                >
                  <ArrowLeft size={14} /> Back to Sign In
                </Link>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      <div className={styles.authRight}>
        <div className={styles.glow}></div>
        <div className={styles.graphic}>
          <h2 className={styles.graphicTitle}>Secure enterprise data intelligence.</h2>
          <p className={styles.graphicDesc}>
            Your security is our top priority. We enforce single-use OTP verification to protect user accounts and sensitive analytical workspaces.
          </p>
        </div>
      </div>
    </main>
  );
}
