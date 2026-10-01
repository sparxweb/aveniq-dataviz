import { motion } from 'framer-motion';
import { ShieldCheck, Zap, BarChart3, Award, Mail, MapPin, Sparkles, UserCheck } from 'lucide-react';
import styles from './About.module.css';
import { useSEO } from '../hooks/useSEO';

export default function About() {
  useSEO({
    title: 'About Aveniq DataViz — Founder & Mission',
    description: 'Aveniq DataViz is built by Syed Abdul Wadood under A&W Pvt. Ltd. — empowering enterprises globally with instant statistical intelligence, automated profiling, and corporate-grade reporting.',
    canonical: '/about',
  });

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.iconWrapper} style={{ background: 'transparent', padding: 0 }}>
            <img src="/logo-64.webp" alt="Aveniq DataViz" width="64" height="64" fetchPriority="high" style={{ width: '64px', height: '64px', borderRadius: '14px', objectFit: 'contain', boxShadow: '0 4px 16px rgba(79, 70, 229, 0.25)' }} />
          </div>

          <h1 className={styles.pageTitle}>
            About Aveniq DataViz
          </h1>
          <motion.p
            className={styles.pageSubtitle}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.4 }}
          >
            Pioneering the future of next-generation enterprise business intelligence and automated statistical analytics.
          </motion.p>
        </div>

        {/* Founder Spotlight Card */}
        <motion.div
          className={styles.founderCard}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22, duration: 0.5 }}
        >
          <div className={styles.founderHeader}>
            <div className={styles.founderAvatar}>
              <UserCheck size={36} color="#ffffff" />
            </div>
            <div className={styles.founderInfo}>
              <div className={styles.founderBadge}>
                <Sparkles size={14} /> Founder & Chief Architect
              </div>
              <h2 className={styles.founderName}>Syed Abdul Wadood (~Ayaz)</h2>
              <p className={styles.founderTitle}>Founder, Managing Director & Lead Systems Architect — A&W Pvt. Ltd.</p>
            </div>
          </div>

          <div className={styles.founderQuote}>
            <p>
              "Our vision for <strong>Aveniq DataViz</strong> is to eliminate the friction between raw organizational datasets and executive decision-making. We built an ultra-fast, vectorized analytics engine that delivers immediate clarity, beautiful corporate visualization, and accurate statistical intelligence without technical overhead."
            </p>
          </div>

          <div className={styles.founderTags}>
            <span className={styles.tag}><Award size={14} /> Systems Architecture</span>
            <span className={styles.tag}><Zap size={14} /> High-Speed Vectorized Engines</span>
            <span className={styles.tag}><BarChart3 size={14} /> Business Intelligence</span>
            <span className={styles.tag}><ShieldCheck size={14} /> Enterprise Security</span>
          </div>
        </motion.div>

        {/* Mission & Story Card */}
        <motion.div
          className={styles.card}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          <h2 className={styles.sectionHeading}>The Aveniq Story & Mission</h2>
          <p className={styles.bodyText}>
            Founded by <strong>Syed Abdul Wadood (~Ayaz)</strong> under <strong>A&W Pvt. Ltd.</strong>, Aveniq DataViz was engineered to solve a fundamental corporate bottleneck: modern businesses capture terabytes of data daily, yet extracting meaningful pictorial representations and actionable statistical insights remained slow, costly, and cumbersome.
          </p>
          <p className={styles.bodyText}>
            We engineered <strong>Aveniq DataViz</strong> as a high-performance, full-stack data analytics workstation. Combining high-speed client-side vectorized aggregation, Python FastAPI statistical intelligence, and an automated chart recommendation matrix, Aveniq transforms spreadsheets (.xlsx, .csv, .json) into corporate-grade Bar, Line, Area, Scatter, and Composed visual reports in milliseconds.
          </p>
          <p className={styles.bodyText}>
            From automatic Indian and International number formatting (<strong>2L, 20L, 1.5 Cr</strong>) to instant multi-chart executive PDF & Excel exports, every module has been crafted for precision, elegance, and zero-lag performance.
          </p>
        </motion.div>

        {/* Pillars Section */}
        <div style={{ marginBottom: '1.25rem' }}>
          <h2 className={styles.sectionHeading}>Core Architectural Pillars</h2>
        </div>

        {/* Pillars Grid */}
        <div className={styles.pillarsGrid}>
          <motion.div 
            className={styles.pillarCard}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.4 }}
          >
            <div className={styles.pillarIcon}><Zap size={24} color="var(--primary)" /></div>
            <h3>Ultra-Fast Vectorized Analytics</h3>
            <p>Processes up to 1,000 observations with zero UI lag, real-time memoized aggregation, and instantaneous 60 FPS re-rendering.</p>
          </motion.div>

          <motion.div 
            className={styles.pillarCard}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.4 }}
          >
            <div className={styles.pillarIcon}><Sparkles size={24} color="#10b981" /></div>
            <h3>Executive AI Chart Insights</h3>
            <p>Automated peak performer detection, anomaly boundaries (Z-score &gt; 3), Pearson correlation coefficients, and plain-English narrative interpretations.</p>
          </motion.div>

          <motion.div 
            className={styles.pillarCard}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.4 }}
          >
            <div className={styles.pillarIcon}><ShieldCheck size={24} color="#8b5cf6" /></div>
            <h3>Enterprise-Grade Security</h3>
            <p>PostgreSQL BaaS backed by InsForge cloud infrastructure, secure tokenized OTP authentication, and automated multi-chart export centers.</p>
          </motion.div>
        </div>

        {/* Contact & Support Section */}
        <motion.div
          className={styles.contactCard}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5 }}
        >
          <h2 className={styles.sectionHeading}>Connect with Our Leadership & Engineering Team</h2>
          <p>Have an enterprise inquiry, custom integration requirement, or partnership proposal?</p>
          
          <div className={styles.contactDetails}>
            <div className={styles.contactItem}>
              <Mail size={18} color="var(--primary)" />
              <span><strong>Email:</strong> <a href="mailto:datavizstudioai@gmail.com">datavizstudioai@gmail.com</a></span>
            </div>
            <div className={styles.contactItem}>
              <MapPin size={18} color="var(--primary)" />
              <span><strong>Entity:</strong> A&W Pvt. Ltd. (Aveniq Global)</span>
            </div>
          </div>
        </motion.div>

      </div>
    </div>
  );
}
