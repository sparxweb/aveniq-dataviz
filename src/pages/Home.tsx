import { Link } from 'react-router-dom';
import { ChevronRight, UploadCloud, PieChart, Zap } from 'lucide-react';
import styles from './Home.module.css';
import HeroPreview from '../components/HeroPreview';
import { useSEO } from '../hooks/useSEO';

// Static particle data to prevent re-render jitter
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

export default function Home() {
  useSEO({
    title: 'AI-Powered Business Intelligence & Data Visualization',
    description: 'Upload CSV, Excel, or JSON datasets, analyze them instantly with AI, generate professional interactive charts, and export stunning reports in minutes. The ultimate data platform for modern teams.',
    canonical: '/',
  });

  return (
    <div className={styles.home}>
      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.heroBg}>
          <div className={styles.glowTop}></div>
          <div className={styles.glowBottom}></div>
          
          {/* Animated Particles */}
          <div className={styles.particlesContainer}>
            {PARTICLES.map((p, i) => (
              <div key={i} className={styles.particle} style={{
                left: p.left,
                top: p.top,
                animationDelay: p.delay,
                animationDuration: p.duration
              }}></div>
            ))}
          </div>
        </div>
        
        <div className={styles.heroContent}>
          <div className={styles.pill} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <img src="/logo-64.webp" alt="Aveniq" width="18" height="18" style={{ width: '18px', height: '18px', borderRadius: '4px', objectFit: 'contain' }} />
            <span>Introducing Aveniq DataViz 2.0</span>
          </div>
          
          <h1 className={styles.title}>
            Transform Data Into <br/>
            <span className="text-gradient-accent">Actionable Insights</span>
          </h1>
          
          <p className={styles.subtitle}>
            Upload structured datasets, analyze them instantly with AI, generate professional interactive charts, and export stunning reports within minutes. The ultimate tool for data-driven teams.
          </p>
          
          <div className={styles.ctaGroup}>
            <Link to="/dashboard" className={styles.primaryBtn}>
              Start Analyzing for Free <ChevronRight size={18} />
            </Link>
            <Link to="/workflow" className={styles.secondaryBtn}>
              See How It Works
            </Link>
          </div>
        </div>

        {/* Dashboard Preview Mockup with GPU-accelerated CSS float */}
        <div className={styles.previewWrapper}>
          <div className={styles.previewFloat}>
            <HeroPreview />
          </div>
        </div>
      </section>

      {/* Workflow Highlights */}
      <section className={styles.featuresSection}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>A Seamless Workflow</h2>
          <p className={styles.sectionSubtitle}>From raw data to beautiful presentations in three simple steps.</p>
        </div>

        <div className={styles.featuresGrid}>
          <div className={styles.featureCard}>
            <div className={styles.featureIconWrapper}>
              <UploadCloud size={24} color="var(--accent-primary)" />
            </div>
            <h3>1. Upload & Clean</h3>
            <p>Drag and drop your CSV, Excel, or JSON files. Our engine automatically detects data types and cleans formatting issues.</p>
          </div>
          
          <div className={styles.featureCard}>
            <div className={styles.featureIconWrapper}>
              <Zap size={24} color="var(--success)" />
            </div>
            <h3>2. Instant Analysis</h3>
            <p>Our smart algorithms identify trends, outliers, and key metrics, generating an interactive dashboard instantly.</p>
          </div>
          
          <div className={styles.featureCard}>
            <div className={styles.featureIconWrapper}>
              <PieChart size={24} color="var(--warning)" />
            </div>
            <h3>3. Export Reports</h3>
            <p>Customize your charts and export them as pixel-perfect PDFs, PNGs, or shareable web links in seconds.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
