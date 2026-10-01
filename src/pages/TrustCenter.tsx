import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Lock, 
  Database, 
  Key, 
  Server, 
  CheckCircle2, 
  FileText, 
  ArrowRight, 
  ChevronDown, 
  Mail, 
  AlertTriangle, 
  AlertCircle,
  FileSpreadsheet, 
  HeartPulse,
  Send
} from 'lucide-react';
import { submitSecurityDisclosureForm } from '../services/api';
import styles from './TrustCenter.module.css';
import { useSEO } from '../hooks/useSEO';

// Static particles identical to Home.tsx
const PARTICLES = [
  { left: '8%',  top: '15%', delay: '0s',    duration: '7s'  },
  { left: '18%', top: '72%', delay: '1.2s',  duration: '9s'  },
  { left: '27%', top: '34%', delay: '0.4s',  duration: '6s'  },
  { left: '35%', top: '88%', delay: '2.5s',  duration: '11s' },
  { left: '44%', top: '20%', delay: '0.8s',  duration: '8s'  },
  { left: '52%', top: '55%', delay: '3.1s',  duration: '7s'  },
  { left: '61%', top: '10%', delay: '1.7s',  duration: '9s'  },
  { left: '69%', top: '78%', delay: '0.2s',  duration: '6s'  },
  { left: '77%', top: '42%', delay: '2.0s',  duration: '10s' },
  { left: '85%', top: '62%', delay: '1.4s',  duration: '8s'  },
  { left: '12%', top: '48%', delay: '3.8s',  duration: '7s'  },
  { left: '23%', top: '91%', delay: '0.6s',  duration: '9s'  },
  { left: '40%', top: '68%', delay: '2.2s',  duration: '6s'  },
  { left: '56%', top: '30%', delay: '1.0s',  duration: '11s' },
  { left: '72%', top: '85%', delay: '3.5s',  duration: '8s'  },
  { left: '88%', top: '25%', delay: '0.9s',  duration: '7s'  },
  { left: '5%',  top: '60%', delay: '2.7s',  duration: '9s'  },
  { left: '31%', top: '5%',  delay: '4.2s',  duration: '6s'  },
  { left: '65%', top: '50%', delay: '1.5s',  duration: '10s' },
  { left: '93%', top: '40%', delay: '0.3s',  duration: '8s'  },
];

export default function TrustCenter() {
  useSEO({
    title: 'Trust Center — Security, Compliance & Privacy',
    description: 'Aveniq DataViz Trust Center: review our security practices, SOC 2 compliance posture, vulnerability disclosure policy, data encryption standards, and privacy certifications.',
    canonical: '/trust',
  });

  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Security Vulnerability Disclosure Form State
  const [secReporter, setSecReporter] = useState('');
  const [secEmail, setSecEmail] = useState('');
  const [secSeverity, setSecSeverity] = useState('Medium');
  const [secComponent, setSecComponent] = useState('Web Frontend / Authentication');
  const [secDesc, setSecDesc] = useState('');
  const [secStatus, setSecStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [secMsg, setSecMsg] = useState('');
  const [secError, setSecError] = useState('');

  const handleSecuritySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secReporter || !secEmail || !secDesc) {
      setSecError('Please complete all required fields.');
      return;
    }

    setSecStatus('loading');
    setSecError('');
    setSecMsg('');

    try {
      const res = await submitSecurityDisclosureForm({
        reporter_name: secReporter.trim(),
        email: secEmail.trim(),
        severity: secSeverity,
        target_component: secComponent,
        description: secDesc.trim(),
      });

      if (res.success) {
        setSecStatus('success');
        setSecMsg(res.message);
        setSecReporter('');
        setSecEmail('');
        setSecDesc('');
      } else {
        setSecStatus('error');
        setSecError(res.message || 'Failed to submit report.');
      }
    } catch (err: any) {
      setSecStatus('error');
      setSecError(err.message || 'Could not submit report. Please email datavizstudioai@gmail.com directly.');
    }
  };

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  const securityPillars = [
    {
      title: 'Account Security & Credential Protection',
      status: 'Active',
      icon: Lock,
      desc: 'All user passwords are encrypted using modern cryptographic hashing algorithms (Bcrypt/Argon2 with high-cost salt factors) before persistence. We never store plain text passwords.',
      features: [
        'Salted Bcrypt password hashing',
        'Brute-force rate limiting on auth endpoints',
        'Multi-factor OTP email verification',
        'Session revocation and automatic token rotation'
      ]
    },
    {
      title: 'Data Ownership & Multi-Tenant Isolation',
      status: 'Active',
      icon: Database,
      desc: 'You retain 100% ownership of your uploaded datasets. Aveniq DataViz strictly isolates each customer dataset using verified tenant-level access controls.',
      features: [
        '100% customer data ownership',
        'Strict tenant IDOR isolation per user_id',
        'Zero cross-account data leakage',
        'Zero third-party advertising data sharing'
      ]
    },
    {
      title: 'Encryption in Transit & Rest',
      status: 'Active',
      icon: Key,
      desc: 'All data transferred between your browser, edge CDNs, and our backend systems is encrypted using TLS 1.3/HTTPS with modern cipher suites and HSTS enforcement.',
      features: [
        'Enforced TLS 1.3 / HTTPS encryption',
        'HSTS with preloading enabled',
        'Secure HTTP-only session cookies',
        'Strict Content Security Policy (CSP)'
      ]
    },
    {
      title: 'Safe Upload Pipeline & Formula Sanitization',
      status: 'Active',
      icon: FileSpreadsheet,
      desc: 'Datasets uploaded via CSV, Excel, or JSON undergo rigorous server-side memory inspection, magic byte verification, and formula-injection sanitization.',
      features: [
        'Binary magic byte validation (rejects executables)',
        'CSV/Excel formula injection escaping (=, +, -, @)',
        'In-memory streaming with strict size caps',
        'Automated schema structure validation'
      ]
    },
    {
      title: '24-Hour Automated Health & Uptime Monitoring',
      status: 'Active',
      icon: HeartPulse,
      desc: 'Our autonomous monitoring pipeline verifies live endpoint availability, database responsiveness, and security test regression every 24 hours.',
      features: [
        'Daily automated health checks on live domains',
        'PostgreSQL connection pool verification',
        'End-to-end SMTP forms delivery monitoring',
        'Automatic error detection and alerting'
      ]
    },
    {
      title: 'Privacy & Data Subject Rights (GDPR / CCPA)',
      status: 'Active',
      icon: FileText,
      desc: 'We uphold full privacy autonomy: users can inspect, export, or permanently delete their personal profiles and projects with complete cascading erasure.',
      features: [
        'Right to Data Portability (JSON/CSV export)',
        'Right to Erasure (immediate permanent deletion)',
        'Minimal telemetry collection',
        'Dedicated Data Protection inbox'
      ]
    }
  ];

  const roadmapItems = [
    {
      quarter: 'Q3 2026',
      title: 'Multi-Factor Authentication (TOTP / WebAuthn)',
      status: 'In Development',
      desc: 'Adding hardware security keys (FIDO2/YubiKey) and authenticator app (Google/Microsoft Authenticator) support for all corporate accounts.'
    },
    {
      quarter: 'Q4 2026',
      title: 'Granular Role-Based Access Control (RBAC)',
      status: 'In Development',
      desc: 'Team workspaces with custom permission tiers (Viewer, Editor, Analyst, Admin) and audit logs for enterprise collaborations.'
    },
    {
      quarter: 'Q1 2027',
      title: 'Third-Party SOC 2 Type II Certification',
      status: 'Planned',
      desc: 'Formal independent audit and attestation of security controls, data handling, and availability processes.'
    },
    {
      quarter: 'Q2 2027',
      title: 'Customer-Managed Encryption Keys (CMEK)',
      status: 'Planned',
      desc: 'Empowering enterprise organizations to encrypt their dataset partitions using their own AWS KMS or GCP Cloud KMS keys.'
    }
  ];

  const faqs = [
    {
      q: 'Who owns the datasets and reports created on Aveniq DataViz?',
      a: 'You retain 100% ownership of all uploaded datasets, customized dashboards, comparisons, and exported PDF reports. A&W Pvt. Ltd. does not claim any intellectual property or ownership rights over your uploaded data.'
    },
    {
      q: 'Can other users or tenants see my datasets or projects?',
      a: 'No. Every dataset, workspace, and analytical project is bound to your authenticated user account via strict database foreign keys and server-side authorization checks. Cross-tenant access is explicitly blocked and logged.'
    },
    {
      q: 'How does Aveniq DataViz handle passwords?',
      a: 'Passwords are salted and hashed using modern cryptographic algorithms before being stored. Plain text passwords are never logged, transmitted in unencrypted formats, or accessible to employees.'
    },
    {
      q: 'Can I export or delete all of my data?',
      a: 'Yes. You can export your projects and analysis as structured data anytime from the Dashboard. You can also trigger permanent account deletion, which cascades through all related records and removes them permanently.'
    },
    {
      q: 'How does the platform prevent CSV / Excel formula injection?',
      a: 'When datasets are ingested or exported, cells starting with executable spreadsheet formulas (such as =, +, -, @, or tab characters) are automatically prepended with a quote character to prevent code execution when opened in Excel or Google Sheets.'
    },
    {
      q: 'How can I report a suspected security vulnerability?',
      a: 'We welcome responsible disclosures from security researchers and customers. Please contact our security response team directly at datavizstudioai@gmail.com with vulnerability details and reproduction steps.'
    }
  ];

  return (
    <div className={styles.page}>
      {/* Hero Ambient Background with Glows & Floating Particles */}
      <div className={styles.heroBg}>
        <div className={styles.glowTop}></div>
        <div className={styles.glowBottom}></div>
        
        <div className={styles.particlesContainer}>
          {PARTICLES.map((p, i) => (
            <div 
              key={i} 
              className={styles.particle} 
              style={{
                left: p.left,
                top: p.top,
                animationDelay: p.delay,
                animationDuration: p.duration
              }}
            />
          ))}
        </div>
      </div>

      <div className={styles.container}>
        {/* Hero Section */}
        <div className={styles.hero}>
          <div className={styles.pill}>
            <img src="/logo-64.webp" alt="Aveniq" width={16} height={16} style={{ width: '16px', height: '16px', borderRadius: '4px', objectFit: 'contain' }} />
            <span>Enterprise Security & Trust Center</span>
          </div>
          <h1 className={styles.title}>
            Engineered for Security, <br/>
            <span className="text-gradient-accent">Built on Absolute Trust</span>
          </h1>
          <p className={styles.subtitle}>
            A transparent overview of how <strong>A&W Pvt. Ltd.</strong> designs, protects, and operates the Aveniq DataViz Business Intelligence platform with rigorous privacy, data ownership, and defensive engineering at the core.
          </p>
        </div>

        {/* Quick Stats Grid */}
        <div className={styles.quickStatsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statIconWrapper}>
              <Lock size={22} />
            </div>
            <div>
              <div className={styles.statValue}>100%</div>
              <div className={styles.statLabel}>Customer Data Ownership</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIconWrapper}>
              <Server size={22} />
            </div>
            <div>
              <div className={styles.statValue}>TLS 1.3</div>
              <div className={styles.statLabel}>End-to-End Transport Security</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIconWrapper}>
              <HeartPulse size={22} />
            </div>
            <div>
              <div className={styles.statValue}>24-Hour</div>
              <div className={styles.statLabel}>Automated Regression & Health Audits</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIconWrapper}>
              <FileText size={22} />
            </div>
            <div>
              <div className={styles.statValue}>Zero</div>
              <div className={styles.statLabel}>Third-Party Data Monetization</div>
            </div>
          </div>
        </div>

        {/* Security Architecture Pillars */}
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Security & Privacy Architecture</h2>
          <p className={styles.sectionDesc}>
            Built upon recognized software engineering practices, multi-layer validation, and defensive programming standards.
          </p>
        </div>

        <div className={styles.pillarsGrid}>
          {securityPillars.map((p, idx) => (
            <motion.div 
              key={idx}
              className={styles.pillarCard}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.05 }}
            >
              <div className={styles.pillarIconRow}>
                <div className={styles.pillarIcon}>
                  <p.icon size={24} />
                </div>
                <span className={`${styles.statusTag} ${styles.statusActive}`}>
                  {p.status}
                </span>
              </div>
              <h3 className={styles.pillarTitle}>{p.title}</h3>
              <p className={styles.pillarDesc}>{p.desc}</p>
              <ul className={styles.featureList}>
                {p.features.map((f, fIdx) => (
                  <li key={fIdx} className={styles.featureItem}>
                    <CheckCircle2 size={14} color="var(--success, #059669)" style={{ flexShrink: 0 }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>

        {/* Security Roadmap */}
        <div className={styles.roadmapContainer}>
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 1.5rem' }}>
            <h2 className={styles.sectionTitle}>Security & Compliance Roadmap</h2>
            <p className={styles.sectionDesc}>
              Our commitment to continuous improvement: planned milestones clearly distinguished from current active capabilities.
            </p>
          </div>

          <div className={styles.roadmapGrid}>
            {roadmapItems.map((item, idx) => (
              <div key={idx} className={styles.roadmapCard}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-primary, #4f46e5)' }}>{item.quarter}</span>
                  <span className={`${styles.statusTag} ${styles.statusPlanned}`}>{item.status}</span>
                </div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary, #111827)', marginBottom: '0.5rem' }}>{item.title}</h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #4b5563)', lineHeight: 1.55 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Responsible Disclosure Form */}
        <div className={styles.disclosureBox} id="security-disclosure-form">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <AlertTriangle size={24} color="var(--warning, #d97706)" />
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary, #111827)', margin: 0 }}>
              Responsible Vulnerability Disclosure Form
            </h2>
          </div>
          <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary, #4b5563)', lineHeight: 1.65, margin: 0 }}>
            If you have identified a potential security vulnerability in Aveniq DataViz, please submit your findings below. Reports are encrypted and routed directly to our Information Security team at <strong style={{ color: 'var(--text-primary, #111827)' }}>datavizstudioai@gmail.com</strong>.
          </p>

          {secStatus === 'success' ? (
            <div style={{ textAlign: 'center', padding: '2rem 1rem', background: 'var(--success-light)', border: '1px solid rgba(5, 150, 105, 0.2)', borderRadius: '12px' }}>
              <CheckCircle2 size={48} color="var(--success, #059669)" style={{ margin: '0 auto 1rem' }} />
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                Security Report Dispatched!
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 1.25rem' }}>
                {secMsg || 'Your report has been delivered directly to datavizstudioai@gmail.com. We will acknowledge receipt within 48 hours.'}
              </p>
              <button
                onClick={() => setSecStatus('idle')}
                className={styles.secondaryBtn}
              >
                Submit another report
              </button>
            </div>
          ) : (
            <form onSubmit={handleSecuritySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.5rem' }}>
              {secError && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--error-light)', color: 'var(--error)', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.875rem' }}>
                  <AlertCircle size={16} /> <span>{secError}</span>
                </div>
              )}

              <div className={styles.roadmapGrid} style={{ marginTop: 0 }}>
                <div>
                  <label htmlFor="sec-reporter" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Reporter Name / Handle *
                  </label>
                  <input
                    id="sec-reporter"
                    type="text"
                    required
                    placeholder="Security Researcher Name"
                    value={secReporter}
                    onChange={(e) => setSecReporter(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                  />
                </div>

                <div>
                  <label htmlFor="sec-email" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Contact Email *
                  </label>
                  <input
                    id="sec-email"
                    type="email"
                    required
                    placeholder="security-researcher@example.com"
                    value={secEmail}
                    onChange={(e) => setSecEmail(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                  />
                </div>

                <div>
                  <label htmlFor="sec-severity" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Severity Level *
                  </label>
                  <select
                    id="sec-severity"
                    value={secSeverity}
                    onChange={(e) => setSecSeverity(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                  >
                    <option value="Low">Low (Informational / Best Practice)</option>
                    <option value="Medium">Medium (Rate limiting / Minor leak)</option>
                    <option value="High">High (Authentication / IDOR bypass)</option>
                    <option value="Critical">Critical (Remote execution / Zero day)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sec-component" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Target Component *
                  </label>
                  <input
                    id="sec-component"
                    type="text"
                    required
                    placeholder="e.g. Upload Ingestion / JWT Auth"
                    value={secComponent}
                    onChange={(e) => setSecComponent(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sec-desc" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Vulnerability Details & Reproduction Steps *
                </label>
                <textarea
                  id="sec-desc"
                  required
                  rows={5}
                  placeholder="Provide detailed description, impact assessment, and exact reproduction steps..."
                  value={secDesc}
                  onChange={(e) => setSecDesc(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  disabled={secStatus === 'loading'}
                  className={styles.primaryBtn}
                >
                  <Send size={16} /> {secStatus === 'loading' ? 'Submitting Report...' : 'Submit Security Disclosure'}
                </button>
                <span style={{ fontSize: '0.8125rem', color: 'var(--text-tertiary)' }}>
                  Dispatched directly to datavizstudioai@gmail.com
                </span>
              </div>
            </form>
          )}
        </div>

        {/* FAQ Accordion */}
        <div className={styles.faqSection}>
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <h2 className={styles.sectionTitle}>Trust & Privacy FAQs</h2>
            <p className={styles.sectionDesc}>Answers to common questions regarding our security model and data governance.</p>
          </div>

          {faqs.map((faq, idx) => (
            <div key={idx} className={styles.faqItem}>
              <button className={styles.faqQuestion} onClick={() => toggleFaq(idx)}>
                <span>{faq.q}</span>
                <ChevronDown 
                  size={18} 
                  style={{ 
                    transform: openFaq === idx ? 'rotate(180deg)' : 'none', 
                    transition: 'transform 0.2s',
                    flexShrink: 0,
                    color: 'var(--text-secondary)'
                  }} 
                />
              </button>
              <AnimatePresence>
                {openFaq === idx && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className={styles.faqAnswer}>{faq.a}</div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* Action Box */}
        <div className={styles.ctaBox}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary, #111827)', marginBottom: '0.75rem', letterSpacing: '-0.02em' }}>
            Explore Our Comprehensive Privacy Policy
          </h2>
          <p style={{ fontSize: '1rem', color: 'var(--text-secondary, #4b5563)', maxWidth: '580px', margin: '0 auto 1.75rem', lineHeight: 1.6 }}>
            Read our detailed breakdown of data collection, processing purposes, and your legal privacy rights under A&W Pvt. Ltd.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/privacy" className={styles.primaryBtn}>
              Read Privacy Policy <ArrowRight size={16} />
            </Link>
            <Link to="/contact" className={styles.secondaryBtn}>
              <Mail size={16} /> Contact Security Team
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
