import { Outlet, Link, useLocation } from 'react-router-dom';
import { useState, useEffect, Suspense } from 'react';
import { Menu, X, ChevronRight } from 'lucide-react';
import CreativeLoader from '../components/CreativeLoader';
import styles from './MainLayout.module.css';

export default function MainLayout() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  const [prevPath, setPrevPath] = useState(location.pathname);
  if (location.pathname !== prevPath) {
    setPrevPath(location.pathname);
    setMobileMenuOpen(false);
  }

  const navLinks = [
    { name: 'Features', path: '/features' },
    { name: 'Workflow', path: '/workflow' },
    { name: 'About', path: '/about' },
  ];

  return (
    <div className={styles.layout}>
      <header className={`${styles.header} ${isScrolled ? styles.scrolled : ''}`}>
        <div className={styles.container}>
          <Link to="/" className={styles.logo} aria-label="Aveniq DataViz Home">
            <img src="/logo-64.webp" alt="Aveniq DataViz" width="32" height="32" className={styles.brandLogoImg} />
            <span className={styles.logoText}>Aveniq DataViz</span>
          </Link>

          <nav className={styles.desktopNav} aria-label="Main Navigation">
            {navLinks.map((link) => (
              <Link 
                key={link.name} 
                to={link.path}
                className={`${styles.navLink} ${location.pathname === link.path ? styles.active : ''}`}
              >
                {link.name}
              </Link>
            ))}
          </nav>

          <div className={styles.authButtons}>
            <Link to="/login" className={styles.loginBtn}>Log in</Link>
            <Link to="/dashboard" className={styles.ctaBtn}>
              Get Started <ChevronRight size={16} />
            </Link>
          </div>

          <button 
            className={styles.mobileMenuBtn}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div className={styles.mobileNav}>
          <div className={styles.mobileNavContent}>
            {navLinks.map((link) => (
              <Link 
                key={link.name} 
                to={link.path}
                className={styles.mobileNavLink}
              >
                {link.name}
              </Link>
            ))}
            <div className={styles.mobileAuthDivider}></div>
            <Link to="/login" className={styles.mobileNavLink}>Log in</Link>
            <Link to="/dashboard" className={`${styles.mobileNavLink} ${styles.mobileCta}`}>Get Started</Link>
          </div>
        </div>
      )}

      <Suspense fallback={
        <div style={{ minHeight: 'calc(100vh - var(--nav-height))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CreativeLoader title="Loading Aveniq DataViz..." subtitle="Synchronizing visual engine..." />
        </div>
      }>
        <main className={styles.main}>
          <Outlet />
        </main>

        <footer className={styles.footer}>
        <div className={styles.footerContainer}>
          <div className={styles.footerBrand}>
            <Link to="/" className={styles.logo} style={{ marginBottom: '12px' }} aria-label="Aveniq DataViz Home">
              <img src="/logo-64.webp" alt="Aveniq DataViz" width="40" height="40" className={styles.brandLogoImg} loading="lazy" decoding="async" style={{ width: '40px', height: '40px' }} />
              <span className={styles.logoText} style={{ fontSize: '1.25rem' }}>Aveniq DataViz</span>
            </Link>
            <p className={styles.footerDesc}>
              Founded by <strong>Syed Abdul Wadood (~Ayaz)</strong> under <strong>A&W Pvt. Ltd.</strong> Empowering enterprises globally with instant statistical intelligence, automated profiling, and corporate-grade reporting.
            </p>
            
            {/* Social Links: Instagram, LinkedIn, Portfolio, Twitter (X) */}
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem', alignItems: 'center' }}>
              <a 
                href="https://instagram.com/aveniq_dataviz" 
                target="_blank" 
                rel="noreferrer"
                title="Instagram"
                aria-label="Follow Aveniq DataViz on Instagram"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', background: 'var(--bg-panel)', border: '1px solid var(--border-light)', color: '#E4405F', transition: 'transform 0.2s' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>

              <a 
                href="https://linkedin.com/company/aveniq-dataviz" 
                target="_blank" 
                rel="noreferrer"
                title="LinkedIn"
                aria-label="Connect with Aveniq DataViz on LinkedIn"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', background: 'var(--bg-panel)', border: '1px solid var(--border-light)', color: '#0A66C2', transition: 'transform 0.2s' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>

              <a 
                href="https://aveniq.com" 
                target="_blank" 
                rel="noreferrer"
                title="Portfolio"
                aria-label="Visit Aveniq founder portfolio website"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', background: 'var(--bg-panel)', border: '1px solid var(--border-light)', color: '#8B5CF6', transition: 'transform 0.2s' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
              </a>

              <a 
                href="https://x.com/aveniq_dataviz" 
                target="_blank" 
                rel="noreferrer"
                title="Twitter / X"
                aria-label="Follow Aveniq DataViz on X formerly Twitter"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', background: 'var(--bg-panel)', border: '1px solid var(--border-light)', color: 'var(--text-primary)', transition: 'transform 0.2s' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            </div>
          </div>
          
          <div className={styles.footerLinksGrid}>
            <div className={styles.footerColumn}>
              <p className={styles.columnTitle}>Product</p>
              <Link to="/features">Features</Link>
              <Link to="/workflow">Workflow</Link>
              <Link to="/trust">Trust Center</Link>
            </div>
            <div className={styles.footerColumn}>
              <p className={styles.columnTitle}>Company</p>
              <Link to="/about">About Us & Founder</Link>
              <Link to="/contact">Contact</Link>
              <Link to="/careers">Careers</Link>
            </div>
            <div className={styles.footerColumn}>
              <p className={styles.columnTitle}>Resources</p>
              <Link to="/dashboard/help">Help Center</Link>
              <Link to="/feedback">Submit Feedback</Link>
            </div>
            <div className={styles.footerColumn}>
              <p className={styles.columnTitle}>Trust & Legal</p>
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/terms">Terms of Service</Link>
              <Link to="/trust">Security & Trust</Link>
            </div>
          </div>
        </div>
        <div className={styles.footerBottom}>
          <div style={{ marginBottom: '0.5rem', color: 'var(--text-secondary, #94a3b8)', fontSize: '0.8125rem' }}>
            Aveniq DataViz is engineered with security, transparency, and user privacy in mind under <strong>A&W Pvt. Ltd.</strong>
          </div>
          <p>&copy; {new Date().getFullYear()} A&W Pvt. Ltd. | Founded & Engineered by Syed Abdul Wadood (~Ayaz). All rights reserved.</p>
        </div>
      </footer>
      </Suspense>
    </div>
  );
}
