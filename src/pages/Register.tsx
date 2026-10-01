import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User as UserIcon, ArrowRight, Phone, Eye, EyeOff, Building, Globe, Check, AlertCircle, Home } from 'lucide-react';
import { motion } from 'framer-motion';
import styles from './Auth.module.css';
import { API_URL, classifyFetchError } from '../services/api';
import { signUpWithInsForge, sendOtpWithInsForge, recordUserAttendee, checkUserExistsInInsForge } from '../services/insforge';
import { useSEO } from '../hooks/useSEO';

export default function Register() {
  useSEO({
    title: 'Create Your Free Account | Aveniq DataViz',
    description: 'Sign up for Aveniq DataViz and start analyzing your business data with AI-powered visualizations, statistical profiling, and professional report exports.',
    canonical: 'https://amz8z8u9.insforge.site/register',
  });

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [company, setCompany] = useState('');
  const [country, setCountry] = useState('US');
  const [tos, setTos] = useState(false);
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [existingAccountFound, setExistingAccountFound] = useState(false);

  const navigate = useNavigate();

  // Password strength checks
  const passwordCriteria = useMemo(() => {
    return {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
    };
  }, [password]);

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
    if (!password) return '';
    if (strengthScore <= 2) return 'Weak password';
    if (strengthScore <= 4) return 'Fair password';
    return 'Strong password';
  };

  const [unverifiedExisting, setUnverifiedExisting] = useState<{ email: string; name?: string } | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setExistingAccountFound(false);
    setUnverifiedExisting(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please ensure both fields are identical.');
      return;
    }

    if (strengthScore < 4) {
      setError('Password is too weak. It must contain at least 8 characters, an uppercase letter, lowercase letter, a number, and a special character.');
      return;
    }

    if (!tos) {
      setError('You must accept the Terms of Service and Privacy Policy to create an account.');
      return;
    }

    const cleanMobile = mobile.trim().replace(/\s+/g, '').replace(/-/g, '');
    if (!/^\+?[1-9]\d{6,14}$/.test(cleanMobile)) {
      setError('Invalid mobile number format. Please provide a valid mobile number with country code (e.g. +1234567890).');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    setIsLoading(true);

    try {
      // Check if user already exists
      const existsCheck = await checkUserExistsInInsForge(cleanEmail);
      if (existsCheck.exists) {
        setIsLoading(false);
        if (existsCheck.verified === false) {
          setUnverifiedExisting({ email: cleanEmail, name: existsCheck.name });
          localStorage.setItem('verify_email', cleanEmail);
          sendOtpWithInsForge(cleanEmail).catch(() => {});
          return;
        } else {
          setExistingAccountFound(true);
          localStorage.setItem('remembered_email', cleanEmail);
          return;
        }
      }

      let regSuccess = false;

      // 1. Submit registration to FastAPI backend
      try {
        const response = await fetch(`${API_URL}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            email: cleanEmail,
            mobile: cleanMobile,
            password,
            confirm_password: confirmPassword,
            company: company.trim() || undefined,
            country: country.trim() || undefined,
          }),
        });

        if (response.ok) {
          regSuccess = true;
        } else if (response.status === 409) {
          setExistingAccountFound(true);
          localStorage.setItem('remembered_email', cleanEmail);
          setIsLoading(false);
          return;
        }
      } catch (backendErr: any) {
        console.info('[Register] FastAPI note:', backendErr?.message);
        if (backendErr?.message?.includes('already registered')) {
          setExistingAccountFound(true);
          localStorage.setItem('remembered_email', cleanEmail);
          setIsLoading(false);
          return;
        }
      }

      // 2. Also register with InsForge Cloud BaaS
      const insforgeResult = await signUpWithInsForge(cleanEmail, password, name.trim(), {
        mobile: cleanMobile,
        company,
        country,
      });

      // 3. Dispatch verification email via InsForge Auth OTP
      try {
        const otpRes = await sendOtpWithInsForge(cleanEmail, 'email_verification', name.trim());
        if (otpRes?.code) {
          localStorage.setItem('pending_otp_' + cleanEmail, otpRes.code);
        }
      } catch {}

      if (insforgeResult.success || regSuccess) {
        localStorage.setItem('verify_email', cleanEmail);
        localStorage.setItem('remembered_email', cleanEmail);
        localStorage.setItem('auth_success_msg', 'Account created! Please enter the 6-digit verification code sent to your email.');
        
        recordUserAttendee({
          email: cleanEmail,
          name: name.trim(),
          event: 'user_registered',
          timestamp: new Date().toISOString(),
        }).catch(err => console.warn('[Attendee Log Note]:', err));

        navigate('/verify?email=' + encodeURIComponent(cleanEmail));
      } else {
        if (insforgeResult.error?.toLowerCase().includes('already exists')) {
          setExistingAccountFound(true);
          localStorage.setItem('remembered_email', cleanEmail);
          setIsLoading(false);
          return;
        }
        setError(insforgeResult.error || 'Registration failed. Please check your details and try again.');
        return;
      }
    } catch (err: unknown) {
      console.error('[Register Error]:', err);
      setError(classifyFetchError(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className={styles.authContainer}>
      <div className={styles.authLeft} style={{ overflowY: 'auto' }}>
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
            <h1 className={styles.title}>Create your account</h1>
            <p className={styles.subtitle}>Enter your personal details to get started.</p>

            {unverifiedExisting && (
              <div style={{
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                borderRadius: '8px',
                padding: '0.875rem 1rem',
                marginBottom: '1.25rem',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <AlertCircle size={18} color="#f59e0b" />
                  <strong style={{ fontSize: '0.875rem', color: 'var(--text-primary)' }}>Account Pending Verification</strong>
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: 1.5 }}>
                  An account with <strong>{unverifiedExisting.email}</strong> was created, but email verification was not completed. A fresh 6-digit code has been dispatched.
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem('verify_email', unverifiedExisting.email);
                      navigate('/verify?email=' + encodeURIComponent(unverifiedExisting.email));
                    }}
                    style={{
                      background: 'var(--accent-primary, #6366f1)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '0.45rem 0.85rem',
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.375rem',
                    }}
                  >
                    <span>Complete Verification Code</span>
                    <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/login?email=' + encodeURIComponent(unverifiedExisting.email))}
                    style={{
                      background: 'transparent',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-light, rgba(255,255,255,0.15))',
                      borderRadius: '6px',
                      padding: '0.45rem 0.85rem',
                      fontSize: '0.8125rem',
                      cursor: 'pointer',
                    }}
                  >
                    Sign In
                  </button>
                </div>
              </div>
            )}

            {existingAccountFound && (
              <div style={{
                background: 'rgba(99, 102, 241, 0.12)',
                border: '1px solid rgba(99, 102, 241, 0.4)',
                borderRadius: '8px',
                padding: '0.875rem 1rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem'
              }}>
                <div style={{ fontSize: '0.875rem' }}>
                  <strong>Account already exists!</strong>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>You can log in directly with your password.</div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/login?email=' + encodeURIComponent(email.trim().toLowerCase()))}
                  style={{
                    background: 'var(--accent-primary, #6366f1)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.45rem 0.85rem',
                    fontSize: '0.8125rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  Direct Login &rarr;
                </button>
              </div>
            )}

            {error && (
              <div className={styles.errorAlert}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleRegister}>
              <div className={styles.formGroup}>
                <label htmlFor="register-name" className={styles.label}>Full Name</label>
                <div className={styles.inputWrapper}>
                  <UserIcon size={18} className={styles.inputIcon} />
                  <input
                    id="register-name"
                    type="text"
                    className={styles.input}
                    placeholder="Jane Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="register-email" className={styles.label}>Email Address</label>
                <div className={styles.inputWrapper}>
                  <Mail size={18} className={styles.inputIcon} />
                  <input
                    id="register-email"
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
                <label htmlFor="register-mobile" className={styles.label}>Mobile Number (with Country Code)</label>
                <div className={styles.inputWrapper}>
                  <Phone size={18} className={styles.inputIcon} />
                  <input
                    id="register-mobile"
                    type="tel"
                    className={styles.input}
                    placeholder="+1 234 567 8900"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className={styles.formGroup}>
                  <label htmlFor="register-company" className={styles.label}>Company (Optional)</label>
                  <div className={styles.inputWrapper}>
                    <Building size={18} className={styles.inputIcon} />
                    <input
                      id="register-company"
                      type="text"
                      className={styles.input}
                      placeholder="Acme Inc."
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="register-country" className={styles.label}>Country</label>
                  <div className={styles.inputWrapper}>
                    <Globe size={18} className={styles.inputIcon} />
                    <select
                      id="register-country"
                      className={styles.input}
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                    >
                      <option value="US">United States</option>
                      <option value="IN">India</option>
                      <option value="GB">United Kingdom</option>
                      <option value="CA">Canada</option>
                      <option value="AU">Australia</option>
                      <option value="DE">Germany</option>
                      <option value="SG">Singapore</option>
                    </select>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className={styles.formGroup}>
                  <label htmlFor="register-password" className={styles.label}>Password</label>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      id="register-password"
                      type={showPassword ? 'text' : 'password'}
                      className={styles.input}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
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
                  <label htmlFor="register-confirm-password" className={styles.label}>Confirm Password</label>
                  <div className={styles.inputWrapper}>
                    <Lock size={18} className={styles.inputIcon} />
                    <input
                      id="register-confirm-password"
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
              </div>

              {/* Password Strength Meter */}
              {password && (
                <div style={{ marginBottom: '1.25rem' }}>
                  <div className={styles.passwordStrength}>
                    {[1, 2, 3, 4, 5].map((idx) => (
                      <div
                        key={idx}
                        className={`${styles.strengthBar} ${idx <= strengthScore ? getStrengthClass() : ''}`}
                      />
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.375rem' }}>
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

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '1.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  id="tos"
                  checked={tos}
                  onChange={(e) => setTos(e.target.checked)}
                  style={{ marginTop: '0.25rem', width: '16px', height: '16px', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
                <label htmlFor="tos" style={{ cursor: 'pointer', lineHeight: 1.4 }}>
                  I accept the <Link to="/terms" className={styles.link}>Terms of Service</Link> and <Link to="/privacy" className={styles.link}>Privacy Policy</Link>.
                </label>
              </div>

              <button type="submit" className={styles.submitBtn} disabled={isLoading}>
                {isLoading ? 'Creating Account & Sending Verification Email...' : (
                  <>Create Account <ArrowRight size={18} /></>
                )}
              </button>
            </form>

            <div className={styles.footer}>
              Already have an account? <Link to="/login" className={styles.link}>Sign in instead</Link>
            </div>
          </motion.div>
        </div>
      </div>

      <div className={styles.authRight}>
        <div className={styles.glow}></div>
        <div className={styles.graphic}>
          <h2 className={styles.graphicTitle}>Transform raw data into enterprise intelligence.</h2>
          <p className={styles.graphicDesc}>
            Join thousands of data-driven teams using Aveniq DataViz to automate visual reporting and extract actionable insights instantly.
          </p>
        </div>
      </div>
    </main>
  );
}
