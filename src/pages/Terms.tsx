import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  FileCheck, Shield, BookOpen, AlertTriangle, 
  CreditCard, Award, Ban, Scale, CheckCircle2, Mail,
  ChevronDown, ChevronUp, ChevronRight, ArrowUp, 
  ShieldAlert, UserCheck, Send, AlertCircle
} from 'lucide-react';
import { submitContactForm } from '../services/api';
import styles from './Terms.module.css';
import { useSEO } from '../hooks/useSEO';

export default function Terms() {
  useSEO({
    title: 'Terms of Service — Legal Agreement',
    description: 'Review the Aveniq DataViz Terms of Service governing use of our data visualization and business intelligence platform, including data handling, user obligations, and licensing.',
    canonical: '/terms',
  });

  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [activeSection, setActiveSection] = useState('acceptance');

  // Legal Inquiry Form State
  const [legalName, setLegalName] = useState('');
  const [legalEmail, setLegalEmail] = useState('');
  const [legalSubject, setLegalSubject] = useState('Enterprise MSA / Legal Notice');
  const [legalMessage, setLegalMessage] = useState('');
  const [legalStatus, setLegalStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [legalMsg, setLegalMsg] = useState('');
  const [legalError, setLegalError] = useState('');

  const handleLegalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!legalName || !legalEmail || !legalMessage) {
      setLegalError('Please complete all required fields.');
      return;
    }

    setLegalStatus('loading');
    setLegalError('');
    setLegalMsg('');

    try {
      const res = await submitContactForm({
        name: legalName.trim(),
        email: legalEmail.trim(),
        subject: `[Legal & Terms Inquiry] ${legalSubject.trim()}`,
        message: legalMessage.trim(),
      });

      if (res.success) {
        setLegalStatus('success');
        setLegalMsg(res.message);
        setLegalName('');
        setLegalEmail('');
        setLegalMessage('');
      } else {
        setLegalStatus('error');
        setLegalError(res.message || 'Failed to submit legal inquiry.');
      }
    } catch (err: any) {
      setLegalStatus('error');
      setLegalError(err.message || 'Could not submit inquiry. Please contact datavizstudioai@gmail.com directly.');
    }
  };

  // Accordion open states
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
    'acceptance': true,
    'definitions': false,
    'account-security': true,
    'acceptable-use': true,
    'subscriptions': false,
    'limitation-liability': true,
    'intellectual-property': false,
    'governing-law': false
  });

  const toggleAccordion = (key: string) => {
    setOpenAccordions(prev => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        setScrollProgress((window.scrollY / totalHeight) * 100);
      }
      setShowBackToTop(window.scrollY > 300);

      // Scrollspy
      const sections = [
        'acceptance', 'definitions', 'account-security', 'matrix',
        'acceptable-use', 'subscriptions', 'limitation-liability', 
        'intellectual-property', 'governing-law'
      ];
      for (const sectionId of sections) {
        const el = document.getElementById(sectionId);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 180 && rect.bottom >= 180) {
            setActiveSection(sectionId);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.pageYOffset - 100;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems = [
    { id: 'acceptance', label: '1. Acceptance of Terms' },
    { id: 'definitions', label: '2. Key Definitions' },
    { id: 'account-security', label: '3. Account Security' },
    { id: 'matrix', label: '4. Responsibility Matrix' },
    { id: 'acceptable-use', label: '5. Acceptable Use' },
    { id: 'subscriptions', label: '6. Subscriptions & Fees' },
    { id: 'limitation-liability', label: '7. Limitation of Liability' },
    { id: 'intellectual-property', label: '8. Intellectual Property' },
    { id: 'governing-law', label: '9. Governing Law' }
  ];

  const definitions = [
    { term: 'A&W Pvt. Ltd.', meaning: 'The legal corporate entity owning, designing, and operating the Aveniq software ecosystem.' },
    { term: 'Aveniq DataViz', meaning: 'The cloud-based business intelligence, statistical computing, and data visualization workstation.' },
    { term: 'User / You', meaning: 'Any registered or guest individual, business, or entity utilizing the website or services.' },
    { term: 'Dataset', meaning: 'Any spreadsheet, CSV, TSV, JSON, or tabular record ingested into the platform for analytical computing.' },
    { term: 'Workspace / Report', meaning: 'The user-generated visual dashboard, custom charts, exported PDFs, and AI-generated insights.' },
    { term: 'Subscription', meaning: 'The free or enterprise paid tier governing row capacity limits, dedicated compute, and support.' }
  ];

  return (
    <div className={styles.pageWrapper}>
      {/* Scroll Progress Bar */}
      <div 
        className={styles.scrollProgress} 
        style={{ width: `${scrollProgress}%` }}
        role="progressbar"
        aria-label="Terms reading progress"
        aria-valuenow={Math.round(scrollProgress)}
        aria-valuemin={0}
        aria-valuemax={100}
      />

      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.container}>
          {/* Breadcrumbs */}
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <Link to="/" className={styles.breadcrumbLink}>Home</Link>
            <ChevronRight size={14} />
            <Link to="/about" className={styles.breadcrumbLink}>Legal</Link>
            <ChevronRight size={14} />
            <span className={styles.breadcrumbCurrent}>Terms & Conditions</span>
          </nav>

          <div className={styles.badge}>
            <FileCheck size={16} /> Legal & Terms of Service
          </div>
          <h1 className={styles.title}>Terms & Conditions</h1>
          <p className={styles.lastUpdated}>
            Effective Date: August 28, 2026 | Governing <strong>Aveniq DataViz</strong> (A&W Pvt. Ltd.)
          </p>
        </div>
      </section>

      {/* Main Layout */}
      <div className={styles.container}>
        <div className={styles.mainLayout}>

          {/* Sticky Sidebar Navigation */}
          <aside className={styles.sidebar}>
            <div className={styles.sidebarTitle}>Terms Index</div>
            <nav className={styles.navMenu}>
              {navItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => scrollToSection(item.id)}
                  className={`${styles.navItem} ${activeSection === item.id ? styles.navItemActive : ''}`}
                >
                  <ChevronRight size={14} />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </aside>

          {/* Content Area */}
          <div className={styles.contentArea}>

            {/* Notice Alert */}
            <div className={styles.noticeCard}>
              <div className={styles.noticeIcon}>
                <AlertTriangle size={22} />
              </div>
              <div className={styles.noticeText}>
                <h2>Automated Statistical Output Notice</h2>
                <p>
                  Aveniq DataViz produces mathematical aggregations, statistical matrices, and automated AI chart recommendations based strictly on user-supplied datasets. Outputs do <strong>NOT</strong> constitute professional financial, medical, legal, or regulatory advice.
                </p>
              </div>
            </div>

            {/* Section 1: Acceptance */}
            <div id="acceptance" className={styles.accordionCard}>
              <button 
                className={styles.accordionHeader}
                onClick={() => toggleAccordion('acceptance')}
                aria-expanded={openAccordions['acceptance']}
              >
                <div className={styles.accordionHeaderLeft}>
                  <Shield className={styles.accordionIcon} size={22} />
                  <span>1. Acceptance of Terms</span>
                </div>
                {openAccordions['acceptance'] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>

              {openAccordions['acceptance'] && (
                <div className={styles.accordionContent}>
                  <p>
                    By registering an account, uploading data, or utilizing <strong>Aveniq DataViz</strong>, you enter into a legally binding agreement with <strong>A&W Pvt. Ltd.</strong> ("A&W", "we", "our"). If you are using the platform on behalf of a corporation, organization, or government agency, you represent and warrant that you hold full legal authority to bind that entity to these Terms.
                  </p>
                  <p>
                    If you do not agree with any provision of these Terms, you must immediately cease accessing the platform and delete your account.
                  </p>
                </div>
              )}
            </div>

            {/* Section 2: Definitions */}
            <div id="definitions" className={styles.accordionCard}>
              <button 
                className={styles.accordionHeader}
                onClick={() => toggleAccordion('definitions')}
                aria-expanded={openAccordions['definitions']}
              >
                <div className={styles.accordionHeaderLeft}>
                  <BookOpen className={styles.accordionIcon} size={22} />
                  <span>2. Key Definitions</span>
                </div>
                {openAccordions['definitions'] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>

              {openAccordions['definitions'] && (
                <div className={styles.accordionContent}>
                  <p>
                    The following defined terms are used throughout this agreement:
                  </p>
                  <div className={styles.definitionsGrid}>
                    {definitions.map((d, idx) => (
                      <div key={idx} className={styles.defCard}>
                        <div className={styles.defTerm}>{d.term}</div>
                        <div className={styles.defMeaning}>{d.meaning}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: Account Security */}
            <div id="account-security" className={styles.accordionCard}>
              <button 
                className={styles.accordionHeader}
                onClick={() => toggleAccordion('account-security')}
                aria-expanded={openAccordions['account-security']}
              >
                <div className={styles.accordionHeaderLeft}>
                  <UserCheck className={styles.accordionIcon} size={22} />
                  <span>3. Account Eligibility & Security</span>
                </div>
                {openAccordions['account-security'] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>

              {openAccordions['account-security'] && (
                <div className={styles.accordionContent}>
                  <p>
                    To access personalized workspaces, you must register with a valid email address and maintain a strong password. You agree to:
                  </p>
                  <ul className={styles.accordionList}>
                    <li className={styles.accordionListItem}>
                      <CheckCircle2 className={styles.listCheckIcon} size={16} />
                      <span>Maintain confidential control of your authentication credentials and session tokens.</span>
                    </li>
                    <li className={styles.accordionListItem}>
                      <CheckCircle2 className={styles.listCheckIcon} size={16} />
                      <span>Take responsibility for all analytical queries, uploads, and operations initiated through your account.</span>
                    </li>
                    <li className={styles.accordionListItem}>
                      <CheckCircle2 className={styles.listCheckIcon} size={16} />
                      <span>Notify our security response team immediately at <code>datavizstudioai@gmail.com</code> if you suspect unauthorized access.</span>
                    </li>
                  </ul>
                </div>
              )}
            </div>

            {/* Section 4: Responsibility Matrix Table */}
            <div id="matrix" className={styles.tableCard}>
              <h2 className={styles.tableTitle}>4. Platform vs. User Responsibility Matrix</h2>
              <p className={styles.tableSubtitle}>
                A clear overview of shared operational and legal obligations.
              </p>
              <table className={styles.matrixTable}>
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>User Responsibility</th>
                    <th>Aveniq / A&W Responsibility</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Dataset Ingestion</strong></td>
                    <td>Ensuring lawful ownership, authorization, and accuracy of uploaded data.</td>
                    <td>Providing encrypted TLS ingestion and isolated memory execution.</td>
                  </tr>
                  <tr>
                    <td><strong>Security & Auth</strong></td>
                    <td>Keeping passwords safe and verifying email OTPs.</td>
                    <td>Enforcing salted password hashing, rate limiting, and RLS database isolation.</td>
                  </tr>
                  <tr>
                    <td><strong>Report Outputs</strong></td>
                    <td>Verifying statistical insights before making business or clinical decisions.</td>
                    <td>Delivering mathematically accurate vector aggregations and clean export pipelines.</td>
                  </tr>
                  <tr>
                    <td><strong>Account Erasure</strong></td>
                    <td>Initiating deletion request via Settings or email.</td>
                    <td>Permanently purging account records and associated metadata within 30 days.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Section 5: Acceptable Use */}
            <div id="acceptable-use" className={styles.accordionCard}>
              <button 
                className={styles.accordionHeader}
                onClick={() => toggleAccordion('acceptable-use')}
                aria-expanded={openAccordions['acceptable-use']}
              >
                <div className={styles.accordionHeaderLeft}>
                  <Ban className={styles.accordionIcon} size={22} />
                  <span>5. Acceptable Use & Prohibited Conduct</span>
                </div>
                {openAccordions['acceptable-use'] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>

              {openAccordions['acceptable-use'] && (
                <div className={styles.accordionContent}>
                  <p>
                    You agree strictly <strong>NOT</strong> to engage in any of the following prohibited activities:
                  </p>
                  <ul className={styles.accordionList}>
                    <li className={styles.accordionListItem}>
                      <ShieldAlert size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>Uploading malicious executables, spyware, or corrupted binaries intended to disrupt our servers.</span>
                    </li>
                    <li className={styles.accordionListItem}>
                      <ShieldAlert size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>Ingesting unlawfully acquired trade secrets, non-consensual personal medical records, or copyrighted data.</span>
                    </li>
                    <li className={styles.accordionListItem}>
                      <ShieldAlert size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>Attempting to reverse engineer, decompile, or extract source algorithms from the Aveniq runtime.</span>
                    </li>
                    <li className={styles.accordionListItem}>
                      <ShieldAlert size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>Launching Denial-of-Service (DoS) attacks or automated scrapers that circumvent API rate limits.</span>
                    </li>
                  </ul>
                </div>
              )}
            </div>

            {/* Section 6: Subscriptions */}
            <div id="subscriptions" className={styles.accordionCard}>
              <button 
                className={styles.accordionHeader}
                onClick={() => toggleAccordion('subscriptions')}
                aria-expanded={openAccordions['subscriptions']}
              >
                <div className={styles.accordionHeaderLeft}>
                  <CreditCard className={styles.accordionIcon} size={22} />
                  <span>6. Subscriptions, Fees & Cancellations</span>
                </div>
                {openAccordions['subscriptions'] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>

              {openAccordions['subscriptions'] && (
                <div className={styles.accordionContent}>
                  <p>
                    Aveniq DataViz offers both free community tiers and enterprise capacity plans:
                  </p>
                  <ul className={styles.accordionList}>
                    <li className={styles.accordionListItem}>
                      <CheckCircle2 className={styles.listCheckIcon} size={16} />
                      <span><strong>Billing:</strong> Premium tiers are billed on recurring monthly or annual billing cycles.</span>
                    </li>
                    <li className={styles.accordionListItem}>
                      <CheckCircle2 className={styles.listCheckIcon} size={16} />
                      <span><strong>Cancellation:</strong> You may cancel subscriptions at any time through your dashboard; access remains active through the end of the paid billing period.</span>
                    </li>
                  </ul>
                </div>
              )}
            </div>

            {/* Section 7: Limitation of Liability */}
            <div id="limitation-liability" className={styles.accordionCard}>
              <button 
                className={styles.accordionHeader}
                onClick={() => toggleAccordion('limitation-liability')}
                aria-expanded={openAccordions['limitation-liability']}
              >
                <div className={styles.accordionHeaderLeft}>
                  <AlertTriangle className={styles.accordionIcon} size={22} style={{ color: '#d97706' }} />
                  <span>7. Limitation of Liability</span>
                </div>
                {openAccordions['limitation-liability'] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>

              {openAccordions['limitation-liability'] && (
                <div className={styles.accordionContent}>
                  <p>
                    To the maximum extent permitted by applicable law, <strong>A&W Pvt. Ltd.</strong> and its officers, directors, employees, and systems architects shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of profits or revenues resulting from your use of the platform.
                  </p>
                </div>
              )}
            </div>

            {/* Section 8: Intellectual Property */}
            <div id="intellectual-property" className={styles.accordionCard}>
              <button 
                className={styles.accordionHeader}
                onClick={() => toggleAccordion('intellectual-property')}
                aria-expanded={openAccordions['intellectual-property']}
              >
                <div className={styles.accordionHeaderLeft}>
                  <Award className={styles.accordionIcon} size={22} />
                  <span>8. Intellectual Property & Trademarks</span>
                </div>
                {openAccordions['intellectual-property'] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>

              {openAccordions['intellectual-property'] && (
                <div className={styles.accordionContent}>
                  <p>
                    All platform source code, user interfaces, branding, logos, chart styling algorithms, documentation, and product designs under <strong>Aveniq DataViz</strong> and <strong>A&W Pvt. Ltd.</strong> are the exclusive property of A&W Pvt. Ltd., protected by international copyright, trademark, and trade secret laws.
                  </p>
                </div>
              )}
            </div>

            {/* Section 9: Governing Law */}
            <div id="governing-law" className={styles.accordionCard}>
              <button 
                className={styles.accordionHeader}
                onClick={() => toggleAccordion('governing-law')}
                aria-expanded={openAccordions['governing-law']}
              >
                <div className={styles.accordionHeaderLeft}>
                  <Scale className={styles.accordionIcon} size={22} />
                  <span>9. Governing Law & Dispute Resolution</span>
                </div>
                {openAccordions['governing-law'] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>

              {openAccordions['governing-law'] && (
                <div className={styles.accordionContent}>
                  <p>
                    These Terms shall be governed by, construed, and enforced in accordance with the laws of India. Any dispute arising out of or in connection with these Terms shall first be attempted to be resolved through amicable executive negotiation, and if unresolved, submitted to the jurisdiction of the competent courts in Telangana, India.
                  </p>
                </div>
              )}
            </div>

            {/* Interactive Legal Inquiry Form */}
            <div className={styles.contactBox} id="legal-inquiry-form" style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <Mail size={28} color="var(--primary, #4f46e5)" />
                <h2 style={{ margin: 0 }}>Enterprise Legal & Terms Inquiries</h2>
              </div>
              <p style={{ marginBottom: '1.5rem', color: 'var(--text-secondary)' }}>
                For commercial agreements, custom Service Level Agreements (SLAs), or legal notices, submit your inquiry below. Submissions are delivered directly to our legal team at <strong style={{ color: 'var(--text-primary)' }}>datavizstudioai@gmail.com</strong>.
              </p>

              {legalStatus === 'success' ? (
                <div style={{ textAlign: 'center', padding: '2rem 1rem', background: 'var(--success-light)', border: '1px solid rgba(5, 150, 105, 0.2)', borderRadius: '12px' }}>
                  <CheckCircle2 size={48} color="var(--success, #059669)" style={{ margin: '0 auto 1rem' }} />
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                    Legal Inquiry Dispatched!
                  </h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 1.25rem' }}>
                    {legalMsg || 'Your inquiry has been delivered directly to datavizstudioai@gmail.com. We will respond within 48 hours.'}
                  </p>
                  <button
                    onClick={() => setLegalStatus('idle')}
                    className={styles.contactBtn}
                  >
                    Submit another inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleLegalSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {legalError && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--error-light)', color: 'var(--error)', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.875rem' }}>
                      <AlertCircle size={16} /> <span>{legalError}</span>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                    <div>
                      <label htmlFor="legal-name" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                        Your Full Name *
                      </label>
                      <input
                        id="legal-name"
                        type="text"
                        required
                        placeholder="e.g. Legal Counsel Name"
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                        style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                      />
                    </div>

                    <div>
                      <label htmlFor="legal-email" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                        Corporate Email Address *
                      </label>
                      <input
                        id="legal-email"
                        type="email"
                        required
                        placeholder="counsel@organization.com"
                        value={legalEmail}
                        onChange={(e) => setLegalEmail(e.target.value)}
                        style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="legal-subject" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Inquiry Category *
                    </label>
                    <select
                      id="legal-subject"
                      value={legalSubject}
                      onChange={(e) => setLegalSubject(e.target.value)}
                      style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
                    >
                      <option value="Enterprise MSA / Custom SLA">Enterprise Master Services Agreement (MSA) / Custom SLA</option>
                      <option value="Data Processing Addendum (DPA)">Data Processing Addendum (DPA) Request</option>
                      <option value="Intellectual Property & Licensing">Intellectual Property & Licensing Query</option>
                      <option value="Formal Legal Notice / Regulatory Filing">Formal Legal Notice / Regulatory Filing</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="legal-message" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      Inquiry Description & Company Details *
                    </label>
                    <textarea
                      id="legal-message"
                      required
                      rows={4}
                      placeholder="Specify your entity details, regulatory inquiries, or agreement requirements..."
                      value={legalMessage}
                      onChange={(e) => setLegalMessage(e.target.value)}
                      style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-light)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem', resize: 'vertical' }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="submit"
                      disabled={legalStatus === 'loading'}
                      className={styles.contactBtn}
                    >
                      <Send size={16} /> {legalStatus === 'loading' ? 'Submitting Inquiry...' : 'Submit Legal Inquiry'}
                    </button>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                      Routes directly to datavizstudioai@gmail.com
                    </span>
                  </div>
                </form>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* Back to Top FAB */}
      {showBackToTop && (
        <button 
          className={styles.backToTop} 
          onClick={scrollToTop}
          title="Back to Top"
          aria-label="Back to Top"
        >
          <ArrowUp size={20} />
        </button>
      )}
    </div>
  );
}
