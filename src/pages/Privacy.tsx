import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, 
  Lock, 
  Database, 
  UserCheck, 
  FileText, 
  Trash2, 
  Download, 
  Eye, 
  AlertCircle, 
  ChevronDown, 
  ExternalLink, 
  CheckCircle2, 
  Server, 
  Key, 
  HeartPulse, 
  Info,
  ShieldCheck,
  Mail
} from 'lucide-react';
import { submitPrivacyRequestForm } from '../services/api';
import styles from './Privacy.module.css';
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

export default function Privacy() {
  useSEO({
    title: 'Privacy Policy — Your Data Rights',
    description: 'Read the Aveniq DataViz Privacy Policy to understand how we collect, use, and protect your personal data in compliance with GDPR, CCPA, and international privacy regulations.',
    canonical: '/privacy',
  });

  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [expandedGuidance, setExpandedGuidance] = useState<number | null>(null);

  // Privacy Request Form State
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqType, setReqType] = useState('Data Portability / Full Export (JSON/CSV)');
  const [reqDetails, setReqDetails] = useState('');
  const [reqStatus, setReqStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [reqError, setReqError] = useState('');
  const [reqMsg, setReqMsg] = useState('');

  const handlePrivacySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName || !reqEmail || !reqDetails) {
      setReqError('Please complete all required fields.');
      return;
    }

    setReqStatus('loading');
    setReqError('');
    setReqMsg('');

    try {
      const res = await submitPrivacyRequestForm({
        name: reqName.trim(),
        email: reqEmail.trim(),
        request_type: reqType,
        details: reqDetails.trim(),
      });

      if (res.success) {
        setReqStatus('success');
        setReqMsg(res.message);
        setReqName('');
        setReqEmail('');
        setReqDetails('');
      } else {
        setReqStatus('error');
        setReqError(res.message || 'Failed to submit request.');
      }
    } catch (err: any) {
      setReqStatus('error');
      setReqError(err.message || 'Could not submit request. Please contact datavizstudioai@gmail.com directly.');
    }
  };

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  const toggleGuidance = (idx: number) => {
    setExpandedGuidance(expandedGuidance === idx ? null : idx);
  };

  const collectedDataCategories = [
    {
      title: 'Identity & Authentication',
      icon: UserCheck,
      desc: 'Your full name, registered email address, encrypted password hash, and optional mobile number used strictly to secure and authenticate your account.'
    },
    {
      title: 'Uploaded Datasets',
      icon: Database,
      desc: 'CSV, Excel, and JSON files you upload to generate charts, statistical profiles, and comparisons. You retain 100% ownership of these datasets at all times.'
    },
    {
      title: 'Project Metadata & Configs',
      icon: FileText,
      desc: 'Project titles, generated chart configurations, color palettes, and analysis preferences required to reload and display your dashboards.'
    },
    {
      title: 'Security & Operational Telemetry',
      icon: Server,
      desc: 'IP rate-limiting records, request correlation IDs, and system error logs used strictly to prevent abuse, thwart brute-force attacks, and maintain platform stability.'
    }
  ];

  const protectionPillars = [
    {
      title: 'Modern Password Encryption',
      icon: Lock,
      desc: 'Passwords are salted and cryptographically hashed (Bcrypt/Argon2) before persistence. We never store or log plain text credentials.'
    },
    {
      title: 'Strict Multi-Tenant Isolation',
      icon: Database,
      desc: 'Every dataset and project is strictly bound to your authenticated user account. Cross-account data access is rejected and logged server-side.'
    },
    {
      title: 'Encrypted In-Transit (TLS 1.3)',
      icon: Key,
      desc: 'All communications between your browser, edge CDNs, and backend servers are secured via modern HTTPS / TLS 1.3 encryption.'
    },
    {
      title: 'Formula & Magic Byte Sanitization',
      icon: ShieldCheck,
      desc: 'Uploaded files are inspected for valid content types and sanitized against CSV/Excel spreadsheet formula execution vulnerabilities.'
    },
    {
      title: 'Audit Logging & Rate Limiting',
      icon: Shield,
      desc: 'Authentication and sensitive endpoints enforce automated rate limits and structured audit logging to neutralize brute-force and credential-stuffing attacks.'
    },
    {
      title: '24-Hour Autonomous Health Checks',
      icon: HeartPulse,
      desc: 'Our automated test pipelines run daily regression audits across live web servers, database endpoints, and security policies.'
    }
  ];

  const userResponsibilities = [
    {
      title: 'Upload Authorized Datasets Only',
      icon: CheckCircle2,
      summary: 'Ensure you have proper authority and lawful basis to process and visualize the datasets you upload.',
      details: 'Do not upload proprietary company data, third-party confidential files, or trade secrets unless you have explicit administrative consent.'
    },
    {
      title: 'Avoid Raw Plaintext Credentials',
      icon: AlertCircle,
      summary: 'Do not include system passwords, API secret keys, or private SSH tokens inside uploaded spreadsheets.',
      details: 'Although datasets are isolated to your account, best practices dictate keeping authentication secrets out of business intelligence files.'
    },
    {
      title: 'Redact Highly Sensitive Personal & Banking Data',
      icon: Info,
      summary: 'Avoid uploading unredacted government IDs, credit card numbers, or banking PINs unless strictly required.',
      details: 'We encourage utilizing pseudonymized or aggregated metrics for statistical analysis rather than storing unnecessary direct personal identifiers.'
    }
  ];

  const yourRights = [
    {
      title: 'Right to Access & Inspect',
      icon: Eye,
      desc: 'Inspect your full profile, saved projects, uploaded datasets, and workspace preferences directly in your Dashboard.'
    },
    {
      title: 'Right to Data Portability (Export)',
      icon: Download,
      desc: 'Export your datasets, statistical profiles, and visualizations as clean CSV, JSON, or high-resolution PDF reports anytime.'
    },
    {
      title: 'Right to Erasure (Permanent Deletion)',
      icon: Trash2,
      desc: 'Permanently remove individual datasets or trigger full account deletion with cascading eradication from our database.'
    },
    {
      title: 'Right to Correct & Update',
      icon: UserCheck,
      desc: 'Update your account name, mobile number, company affiliation, or password through your account settings.'
    }
  ];

  const securityStatuses = [
    { name: 'HTTPS / TLS 1.3 Encryption', status: 'Active', badge: styles.badgeActive },
    { name: 'Multi-Tenant IDOR Protection', status: 'Active', badge: styles.badgeActive },
    { name: 'Bcrypt Password Hashing', status: 'Active', badge: styles.badgeActive },
    { name: 'Formula Injection Escaping', status: 'Active', badge: styles.badgeActive },
    { name: '24-Hour Automated Health Monitor', status: 'Active', badge: styles.badgeActive },
    { name: 'Multi-Factor Auth (TOTP / FIDO2)', status: 'In Development', badge: styles.badgeDev },
    { name: 'Role-Based Team Access Control', status: 'In Development', badge: styles.badgeDev },
    { name: 'SOC 2 Type II Certification', status: 'Planned', badge: styles.badgeDev }
  ];

  const faqs = [
    {
      q: 'Who owns the datasets and reports I upload to Aveniq DataViz?',
      a: 'You retain complete 100% ownership of your uploaded datasets, generated visualizations, comparisons, and exported PDF reports. A&W Pvt. Ltd. does not claim any ownership rights over your data.'
    },
    {
      q: 'Can other users or organizations see my projects?',
      a: 'No. All workspaces, uploaded datasets, and generated visualizations are strictly isolated to your authenticated account. Database queries enforce tenant isolation at the server level.'
    },
    {
      q: 'Can I delete my account and all associated data?',
      a: 'Yes. You can permanently delete individual datasets or execute complete account deletion. When deleted, all associated records, metadata, and uploaded files are irreversibly erased from our active database.'
    },
    {
      q: 'How are passwords protected?',
      a: 'Passwords are salted and cryptographically hashed before being stored in our database. We never transmit or store plain text passwords, ensuring they remain unreadable even to our engineering staff.'
    },
    {
      q: 'Can I export my analytical data and reports?',
      a: 'Yes. Aveniq DataViz supports full data portability. You can export datasets, clean summary metrics, chart configurations, and executive PDF dossiers directly from the application.'
    },
    {
      q: 'How long is my information stored?',
      a: 'Your account and projects are stored for as long as your account remains active. If you choose to delete a project or your entire account, data is permanently erased immediately.'
    },
    {
      q: 'What happens if I forget my password?',
      a: 'You can use the Forgot Password workflow on the login page. We dispatch a time-limited (10-minute), single-use 6-digit OTP verification code to your registered email address to securely reset your password.'
    },
    {
      q: 'How can I contact the Data Protection / Security Team?',
      a: 'For any privacy-related inquiries, data subject access requests, or security disclosures, please contact our dedicated team directly at datavizstudioai@gmail.com.'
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
            <img src="/logo-64.webp" alt="Aveniq" width="16" height="16" style={{ width: '16px', height: '16px', borderRadius: '4px', objectFit: 'contain' }} />
            <span>Privacy & Data Governance</span>
          </div>
          <h1 className={styles.title}>
            Transparent Privacy, <br/>
            <span className="text-gradient-accent">Guaranteed Ownership</span>
          </h1>
          <p className={styles.subtitle}>
            Protecting your privacy is a core engineering priority at <strong>A&W Pvt. Ltd.</strong> We believe in complete transparency, minimal data collection, and robust technical safeguards without misleading marketing claims.
          </p>
          <div className={styles.metaInfo}>
            <span>Effective Date: August 30, 2026</span>
            <span>Version: 2.1 (Production Standard)</span>
            <span>Entity: A&W Pvt. Ltd.</span>
          </div>
        </div>

        {/* Trust Center Banner */}
        <div className={styles.trustBanner}>
          <div className={styles.trustBannerContent}>
            <div className={styles.trustBannerIcon}>
              <ShieldCheck size={26} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary, #111827)', margin: '0 0 0.25rem 0' }}>
                Visit the Aveniq DataViz Trust Center
              </h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary, #4b5563)', margin: 0 }}>
                Explore live security controls, encryption standards, our security roadmap, and infrastructure resilience.
              </p>
            </div>
          </div>
          <Link to="/trust" className={styles.trustBannerLink}>
            Explore Trust Center <ExternalLink size={15} />
          </Link>
        </div>

        {/* 1. Information We Collect */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <UserCheck size={22} color="var(--accent-primary, #4f46e5)" /> 1. Information We Collect
          </h2>
          <p className={styles.sectionDesc}>
            We collect only the minimum information necessary to authenticate your identity, operate your workspaces, and generate requested visualizations.
          </p>
          <div className={styles.cardGrid}>
            {collectedDataCategories.map((cat, idx) => (
              <div key={idx} className={styles.card}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardIcon}>
                    <cat.icon size={20} />
                  </div>
                  <h3 className={styles.cardTitle}>{cat.title}</h3>
                </div>
                <p className={styles.cardText}>{cat.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. How Your Data Is Used */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <Database size={22} color="var(--accent-primary, #4f46e5)" /> 2. How Your Data Is Used
          </h2>
          <p className={styles.sectionDesc}>
            Your uploaded datasets and analytical parameters are processed exclusively to provide the services you request:
          </p>
          <div className={styles.cardGrid}>
            <div className={styles.card}>
              <h3 className={styles.cardTitle}>Visual Analytics & Profiling</h3>
              <p className={styles.cardText}>
                Uploaded CSV, Excel, and JSON data are parsed to generate statistical distributions, charts (Bar, Line, Pie, Radar, Scatter), and correlation metrics.
              </p>
            </div>
            <div className={styles.card}>
              <h3 className={styles.cardTitle}>Report Generation & PDF Exports</h3>
              <p className={styles.cardText}>
                Data is formatted into corporate-grade executive summaries and downloadable PDF dossiers upon your explicit request.
              </p>
            </div>
            <div className={styles.card}>
              <h3 className={styles.cardTitle}>100% Customer Data Ownership</h3>
              <p className={styles.cardText}>
                <strong>You retain full ownership of your data.</strong> We do not sell, rent, monetize, or use your private datasets to train third-party AI models.
              </p>
            </div>
          </div>
        </section>

        {/* 3. How We Help Protect Your Data */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <Lock size={22} color="var(--accent-primary, #4f46e5)" /> 3. How We Help Protect Your Data
          </h2>
          <p className={styles.sectionDesc}>
            Aveniq DataViz implements recognized software engineering security practices to defend against unauthorized access, data leaks, and service degradation. While no online service can claim to be "100% unhackable," we continuously reinforce our defenses.
          </p>
          <div className={styles.cardGrid}>
            {protectionPillars.map((pillar, idx) => (
              <div key={idx} className={styles.card}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardIcon}>
                    <pillar.icon size={20} />
                  </div>
                  <h3 className={styles.cardTitle}>{pillar.title}</h3>
                </div>
                <p className={styles.cardText}>{pillar.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Interactive Security Status Dashboard */}
        <div className={styles.statusDashboard}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary, #111827)', margin: '0 0 0.25rem 0', letterSpacing: '-0.02em' }}>
                Platform Security Controls Dashboard
              </h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary, #4b5563)', margin: 0 }}>
                Transparent status of active security features versus ongoing engineering roadmap items.
              </p>
            </div>
            <Link to="/trust" style={{ fontSize: '0.875rem', color: 'var(--accent-primary, #4f46e5)', fontWeight: 700, textDecoration: 'none' }}>
              View Security Roadmap &rarr;
            </Link>
          </div>

          <div className={styles.statusGrid}>
            {securityStatuses.map((sec, idx) => (
              <div key={idx} className={styles.statusItem}>
                <span className={`${styles.statusBadge} ${sec.badge}`}>
                  {sec.status === 'Active' ? <CheckCircle2 size={12} /> : <Info size={12} />} {sec.status}
                </span>
                <span style={{ fontSize: '0.885rem', fontWeight: 600, color: 'var(--text-primary, #111827)' }}>{sec.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 5. User Responsibilities */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <AlertCircle size={22} color="var(--accent-primary, #4f46e5)" /> 5. User Responsibilities & Data Hygiene
          </h2>
          <p className={styles.sectionDesc}>
            Maintaining platform security is a collaborative responsibility. We ask users to observe the following data hygiene guidelines:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {userResponsibilities.map((resp, idx) => (
              <div key={idx} className={styles.card} style={{ cursor: 'pointer' }} onClick={() => toggleGuidance(idx)}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
                    <div className={styles.cardIcon}>
                      <resp.icon size={20} />
                    </div>
                    <div>
                      <h3 className={styles.cardTitle} style={{ marginBottom: '0.2rem' }}>{resp.title}</h3>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #4b5563)', margin: 0 }}>{resp.summary}</p>
                    </div>
                  </div>
                  <ChevronDown 
                    size={18} 
                    style={{ 
                      transform: expandedGuidance === idx ? 'rotate(180deg)' : 'none', 
                      transition: 'transform 0.2s',
                      color: 'var(--text-tertiary, #9ca3af)'
                    }} 
                  />
                </div>
                <AnimatePresence>
                  {expandedGuidance === idx && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      style={{ marginTop: '0.875rem', paddingTop: '0.875rem', borderTop: '1px solid var(--border-light, #e5e7eb)' }}
                    >
                      <p style={{ fontSize: '0.885rem', color: 'var(--text-secondary, #4b5563)', margin: 0, lineHeight: 1.6 }}>
                        {resp.details}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Your Rights & Data Portability */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <FileText size={22} color="var(--accent-primary, #4f46e5)" /> 6. Your Legal Rights & Data Portability
          </h2>
          <p className={styles.sectionDesc}>
            In compliance with global privacy regulations (including GDPR and CCPA principles), you have full autonomy over your data:
          </p>
          <div className={styles.cardGrid}>
            {yourRights.map((right, idx) => (
              <div key={idx} className={styles.card}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardIcon}>
                    <right.icon size={20} />
                  </div>
                  <h3 className={styles.cardTitle}>{right.title}</h3>
                </div>
                <p className={styles.cardText}>{right.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. Transparency Commitment */}
        <section className={styles.section}>
          <div style={{ background: 'var(--bg-surface, #ffffff)', border: '1px solid var(--border-light, #e5e7eb)', borderRadius: 'var(--radius-xl, 16px)', padding: '2.5rem', boxShadow: 'var(--shadow-card)' }}>
            <h2 className={styles.sectionTitle} style={{ marginTop: 0 }}>
              7. Transparency & Engineering Commitment
            </h2>
            <p style={{ fontSize: '1rem', color: 'var(--text-secondary, #4b5563)', lineHeight: 1.7, margin: 0 }}>
              <strong>A&W Pvt. Ltd.</strong> is committed to operating Aveniq DataViz with integrity and openness. We regularly update our application codebase, conduct security reviews, monitor server availability, and address vulnerabilities rapidly. If our privacy practices evolve, we update this policy with clear version timestamps and provide notice on the platform.
            </p>
          </div>
        </section>

        {/* 8. Frequently Asked Questions */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            <Info size={22} color="var(--accent-primary, #4f46e5)" /> 8. Frequently Asked Questions
          </h2>
          <div className={styles.faqContainer}>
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
        </section>

        {/* Privacy & Data Subject Request Interactive Form */}
        <section className={styles.section} id="privacy-request-form">
          <div style={{ background: 'var(--bg-surface, #ffffff)', border: '1px solid var(--border-light, #e5e7eb)', borderRadius: 'var(--radius-xl, 16px)', padding: '2.5rem', boxShadow: 'var(--shadow-card)' }}>
            <h2 className={styles.sectionTitle} style={{ marginTop: 0 }}>
              <ShieldCheck size={22} color="var(--accent-primary, #4f46e5)" /> Submit a Data Subject / Privacy Request
            </h2>
            <p className={styles.sectionDesc}>
              Exercise your GDPR / CCPA privacy rights. Submit your request directly to our Data Protection Officer at <strong>datavizstudioai@gmail.com</strong>.
            </p>

            {reqStatus === 'success' ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', background: 'var(--success-light)', border: '1px solid rgba(5, 150, 105, 0.2)', borderRadius: '12px' }}>
                <CheckCircle2 size={48} color="var(--success, #059669)" style={{ margin: '0 auto 1rem' }} />
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                  Privacy Request Dispatched!
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 1.25rem' }}>
                  {reqMsg || 'Your request has been delivered directly to datavizstudioai@gmail.com. Our privacy officer will follow up with you.'}
                </p>
                <button
                  onClick={() => setReqStatus('idle')}
                  className={styles.secondaryBtn}
                >
                  Submit another request
                </button>
              </div>
            ) : (
              <form onSubmit={handlePrivacySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {reqError && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--error-light)', color: 'var(--error)', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.875rem' }}>
                    <AlertCircle size={16} /> <span>{reqError}</span>
                  </div>
                )}

                <div className={styles.cardGrid}>
                  <div>
                    <label htmlFor="privacy-req-name" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Your Full Name *
                    </label>
                    <input
                      id="privacy-req-name"
                      type="text"
                      required
                      placeholder="Jane Doe"
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                    />
                  </div>

                  <div>
                    <label htmlFor="privacy-req-email" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Registered Email Address *
                    </label>
                    <input
                      id="privacy-req-email"
                      type="email"
                      required
                      placeholder="jane@company.com"
                      value={reqEmail}
                      onChange={(e) => setReqEmail(e.target.value)}
                      style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="privacy-req-type" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Request Type *
                  </label>
                  <select
                    id="privacy-req-type"
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                  >
                    <option value="Data Portability / Full Export (JSON/CSV)">Data Portability / Full Export (JSON/CSV)</option>
                    <option value="Right to Erasure / Account Deletion">Right to Erasure / Permanent Account Deletion</option>
                    <option value="Data Rectification / Profile Update">Data Rectification / Profile Update</option>
                    <option value="General Privacy / Compliance Inquiry">General Privacy / Compliance Inquiry</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="privacy-req-details" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                    Request Details & Instructions *
                  </label>
                  <textarea
                    id="privacy-req-details"
                    required
                    rows={4}
                    placeholder="Describe your privacy request or specific datasets you wish to export or delete..."
                    value={reqDetails}
                    onChange={(e) => setReqDetails(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem', resize: 'vertical' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="submit"
                    disabled={reqStatus === 'loading'}
                    className={styles.primaryBtn}
                  >
                    {reqStatus === 'loading' ? 'Submitting Request...' : 'Submit Privacy Request'}
                  </button>
                  <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                    Routes directly to datavizstudioai@gmail.com
                  </span>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* Contact Support */}
        <div className={styles.contactBox}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary, #111827)', marginBottom: '0.5rem', letterSpacing: '-0.02em' }}>
            Have Questions About Your Data?
          </h2>
          <p style={{ fontSize: '1rem', color: 'var(--text-secondary, #4b5563)', maxWidth: '580px', margin: '0 auto 1.75rem', lineHeight: 1.6 }}>
            Our Data Protection and Security Team at A&W Pvt. Ltd. is ready to assist with account inquiries, data requests, or compliance reviews.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <a 
              href="mailto:datavizstudioai@gmail.com" 
              className={styles.primaryBtn}
            >
              <Mail size={16} /> Contact: datavizstudioai@gmail.com
            </a>
            <Link 
              to="/trust" 
              className={styles.secondaryBtn}
            >
              <ShieldCheck size={16} /> Open Trust Center
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
