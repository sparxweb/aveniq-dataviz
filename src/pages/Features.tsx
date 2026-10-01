import { motion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { UploadCloud, PieChart, Zap, LayoutDashboard, Database, Download } from 'lucide-react';
import styles from './Features.module.css';
import { useSEO } from '../hooks/useSEO';

const features = [
  {
    icon: <UploadCloud size={28} color="var(--accent-primary)" />,
    title: "Universal Data Ingestion",
    desc: "Drag and drop CSV, JSON, and Excel files. Our intelligent parser instantly reads and structures your dataset."
  },
  {
    icon: <Zap size={28} color="var(--success)" />,
    title: "Auto-Detected Schemas",
    desc: "Aveniq's engine automatically detects dates, categories, booleans, and numerical values for accurate analysis."
  },
  {
    icon: <PieChart size={28} color="var(--warning)" />,
    title: "Smart Chart Recommendations",
    desc: "Stop guessing which chart to use. We automatically recommend and generate the best visualizations for your specific data types."
  },
  {
    icon: <LayoutDashboard size={28} color="var(--accent-primary)" />,
    title: "Interactive Dashboards",
    desc: "Your data is instantly transformed into a stunning dashboard with KPIs, time-series analysis, and correlation scatter plots."
  },
  {
    icon: <Database size={28} color="var(--text-tertiary)" />,
    title: "Spreadsheet Viewer",
    desc: "Browse your raw data alongside your charts using our lightning-fast virtualized spreadsheet viewer with global search."
  },
  {
    icon: <Download size={28} color="var(--error)" />,
    title: "One-Click PDF Exports",
    desc: "Share your findings instantly. Export your entire interactive dashboard into a high-resolution, professional PDF report."
  }
];

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.4, ease: [0.4, 0, 0.2, 1] as const }
  })
};

export default function Features() {
  useSEO({
    title: 'Platform Features \u2014 Charts, Analysis & Exports',
    description: 'Explore Aveniq DataViz features: universal data ingestion, auto-detected schemas, smart chart recommendations, correlation analysis, PDF exports, and real-time collaboration.',
    canonical: 'https://amz8z8u9.insforge.site/features',
  });

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <motion.h1
            className={styles.sectionTitle}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            Powerful Features for Modern Teams
          </motion.h1>
          <motion.p
            className={styles.sectionSubtitle}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.4 }}
          >
            Everything you need to turn raw data into actionable insights, without writing a single line of code.
          </motion.p>
        </div>

        <div className={styles.grid}>
          {features.map((feature, idx) => (
            <motion.div
              key={idx}
              className={styles.card}
              custom={idx}
              initial="hidden"
              animate="visible"
              variants={cardVariants}
            >
              <div className={styles.iconWrapper}>{feature.icon}</div>
              <h2 className={styles.cardTitle}>{feature.title}</h2>
              <p className={styles.cardDesc}>{feature.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </main>
  );
}
