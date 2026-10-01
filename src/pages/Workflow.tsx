import { motion } from 'framer-motion';
import styles from './Workflow.module.css';
import { useSEO } from '../hooks/useSEO';

const steps = [
  {
    step: '01',
    title: 'Import your dataset',
    desc: 'Connect your database or simply drag and drop your CSV, Excel, or JSON files into the workspace. Our engine handles files up to 1GB effortlessly.'
  },
  {
    step: '02',
    title: 'Automated AI Cleaning',
    desc: 'Our proprietary algorithms instantly detect column types, fill missing values intelligently, and restructure your data for optimal analysis.'
  },
  {
    step: '03',
    title: 'Interactive Analysis',
    desc: 'Watch as Aveniq automatically generates the most relevant statistical summaries and visual charts based on the context of your data.'
  },
  {
    step: '04',
    title: 'Export & Present',
    desc: 'Customize the generated dashboard to fit your brand guidelines and export the final report as a high-resolution PDF or shareable web link.'
  }
];

export default function Workflow() {
  useSEO({
    title: 'How It Works — 4-Step Data Analysis Workflow',
    description: 'Discover how Aveniq DataViz transforms raw data into insights in 4 steps: import, AI-powered cleaning, interactive analysis, and professional export. Start in minutes.',
    canonical: '/workflow',
  });

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.header}>
          <motion.h1
            className={styles.pageTitle}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            How Aveniq Works
          </motion.h1>
          <motion.p
            className={styles.pageSubtitle}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.4 }}
          >
            A streamlined four-step process to transform raw numbers into actionable business intelligence.
          </motion.p>
        </div>

        <div className={styles.timeline}>
          <div className={styles.timelineTrack} aria-hidden="true" />

          {steps.map((step, idx) => (
            <motion.div
              key={idx}
              className={styles.step}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.15 + idx * 0.1, duration: 0.4 }}
            >
              <div className={styles.stepNumber} aria-label={`Step ${step.step}`}>
                {step.step}
              </div>
              <div className={styles.stepCard}>
                <h2 className={styles.stepTitle}>{step.title}</h2>
                <p className={styles.stepDesc}>{step.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
