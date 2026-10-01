import { useState, useEffect } from 'react';
import { Sparkles, Palette, BarChart3, Wand2 } from 'lucide-react';
import styles from './CreativeLoader.module.css';

interface CreativeLoaderProps {
  fullScreen?: boolean;
  title?: string;
  subtitle?: string;
  showEqualizer?: boolean;
  compact?: boolean;
}

const CREATIVE_MESSAGES = [
  'Composing visual harmonies from dataset dimensions...',
  'Sculpting statistical distributions & trend lines...',
  'Painting multi-axis intelligence onto canvas...',
  'Harmonizing metrics with enterprise precision...',
  'Weaving dataset correlations into crystal clarity...',
  'Synthesizing real-time analytical models...',
];

const ICONS = [Sparkles, Palette, BarChart3, Wand2];

export default function CreativeLoader({
  fullScreen = false,
  title = 'Aveniq Creative Engine',
  subtitle,
  showEqualizer = true,
  compact = false,
}: CreativeLoaderProps) {
  const [msgIdx, setMsgIdx] = useState(0);
  const [iconIdx, setIconIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % CREATIVE_MESSAGES.length);
      setIconIdx((prev) => (prev + 1) % ICONS.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  const ActiveIcon = ICONS[iconIdx];
  const activeSubtitle = subtitle || CREATIVE_MESSAGES[msgIdx];

  return (
    <div className={`${styles.container} ${fullScreen ? styles.fullScreen : ''}`}>
      <div className={styles.loaderCard} style={{ padding: compact ? '2rem 2.25rem' : undefined }}>
        {/* Artistic Fluid Orbs & Geometric Orbit Stage */}
        <div className={styles.creativeOrbStage} style={{ transform: compact ? 'scale(0.85)' : undefined }}>
          <div className={styles.fluidOrb1} />
          <div className={styles.fluidOrb2} />
          <div className={styles.fluidOrb3} />
          <div className={styles.outerOrbit}>
            <div className={styles.outerParticle} />
          </div>
          <div className={styles.innerOrbit} />
          <div className={styles.centerEmblem}>
            <ActiveIcon size={compact ? 22 : 26} />
          </div>
        </div>

        {/* Artistic Equalizer Rhythm Waves */}
        {showEqualizer && !compact && (
          <div className={styles.creativeEqualizer}>
            <div className={styles.equalizerBar} />
            <div className={styles.equalizerBar} />
            <div className={styles.equalizerBar} />
            <div className={styles.equalizerBar} />
            <div className={styles.equalizerBar} />
            <div className={styles.equalizerBar} />
            <div className={styles.equalizerBar} />
            <div className={styles.equalizerBar} />
            <div className={styles.equalizerBar} />
          </div>
        )}

        {/* Typography using root design tokens */}
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.subtitle}>{activeSubtitle}</p>

        {/* Shimmer Progress Track */}
        <div className={styles.progressTrack}>
          <div className={styles.progressBar} />
        </div>

        {/* Creativity Badge */}
        <div className={styles.creativePill}>
          <div className={styles.pulseDot} />
          <span>Creative Intelligence &bull; Adaptive Stream</span>
        </div>
      </div>
    </div>
  );
}
