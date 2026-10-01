import { useState } from 'react';
import { Star, MessageSquare, Send, CheckCircle2, AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { submitFeedbackForm } from '../services/api';
import styles from './Feedback.module.css';
import { useSEO } from '../hooks/useSEO';

export default function Feedback() {
  useSEO({
    title: 'Submit Feedback — Share Your Experience',
    description: 'Help us improve Aveniq DataViz. Share feature requests, bug reports, or general feedback about your data analysis and visualization experience.',
    canonical: '/feedback',
  });

  const user = useAuthStore((state) => state.user);

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [category, setCategory] = useState<string>('Feature Request');
  const [message, setMessage] = useState<string>('');
  const [email, setEmail] = useState<string>(user?.email || '');
  const [name, setName] = useState<string>(user?.name || '');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const ratingDescriptions = [
    'Poor - Needs significant work',
    'Fair - Encountered issues',
    'Good - Meets expectations',
    'Very Good - Impressed with capabilities',
    'Exceptional - Enterprise-grade perfection',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setErrorMsg('Please enter your feedback comments.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await submitFeedbackForm({
        user_name: name.trim() || user?.name || 'Anonymous User',
        user_email: email.trim() || user?.email || 'anonymous@aveniq.internal',
        rating,
        category,
        feedback_text: message.trim(),
      });

      if (res.success) {
        setSubmitted(true);
      } else {
        setErrorMsg(res.message || 'Failed to submit feedback. Please try again.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while submitting. Please email datavizstudioai@gmail.com.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.badge}>
          <MessageSquare size={14} /> Product Experience
        </div>
        <h1 className={styles.title}>Your Feedback Shapes Aveniq</h1>
        <p className={styles.subtitle}>
          Help us build the premier enterprise data intelligence platform. Share feature ideas, usability thoughts, or report any inconsistencies.
        </p>
      </header>

      <div className={styles.card}>
        {submitted ? (
          <div className={styles.successCard}>
            <div className={styles.successIcon}>
              <CheckCircle2 size={36} />
            </div>
            <h2 className={styles.successTitle}>Thank You!</h2>
            <p className={styles.successText}>
              Your feedback has been routed directly to our Principal Product Architect and Engineering Leads. We deeply appreciate your partnership during this public beta.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <Link to="/dashboard" className={styles.returnBtn}>
                <ArrowLeft size={16} /> Return to Dashboard
              </Link>
              <button
                className={styles.returnBtn}
                onClick={() => {
                  setSubmitted(false);
                  setMessage('');
                  setRating(5);
                }}
              >
                Submit More Feedback
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {errorMsg && (
              <div className={styles.errorBanner}>
                <AlertCircle size={16} /> {errorMsg}
              </div>
            )}

            <div className={styles.formGroup}>
              <label className={styles.label}>Overall Platform Rating</label>
              <div className={styles.ratingGroup}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={styles.starBtn}
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                  >
                    <Star
                      size={28}
                      fill={(hoverRating || rating) >= star ? '#f59e0b' : 'none'}
                      stroke={(hoverRating || rating) >= star ? '#f59e0b' : '#64748b'}
                    />
                  </button>
                ))}
                <span className={styles.ratingLabel}>
                  {ratingDescriptions[(hoverRating || rating) - 1]}
                </span>
              </div>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="category">Feedback Category</label>
              <select
                id="category"
                className={styles.select}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Feature Request">Feature Request</option>
                <option value="Visualization Engine">Visualization Engine & Charts</option>
                <option value="Data Ingestion & Pipeline">Data Ingestion & Pipeline</option>
                <option value="Usability & UI">Usability & UI Design</option>
                <option value="Performance & Speed">Performance & Speed</option>
                <option value="Bug Report">Bug Report</option>
                <option value="General Thoughts">General Feedback</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="name">Your Name</label>
              <input
                id="name"
                type="text"
                className={styles.input}
                placeholder="Alex Morgan"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="email">Your Email Address</label>
              <input
                id="email"
                type="email"
                className={styles.input}
                placeholder="alex@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="message">Your Thoughts & Feedback *</label>
              <textarea
                id="message"
                className={styles.textarea}
                placeholder="What did you love? What could be improved? Describe any features or behaviors you would like to see..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />
            </div>

            <button type="submit" className={styles.submitBtn} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Submitting...
                </>
              ) : (
                <>
                  <Send size={18} /> Submit Feedback
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
