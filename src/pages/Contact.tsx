import { motion } from 'framer-motion';
import { Mail, MapPin, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { submitContactForm } from '../services/api';
import { useSEO } from '../hooks/useSEO';

// Social Icon SVG Components (Strictly: Instagram, LinkedIn, Portfolio, Twitter (X))
const InstagramIcon = ({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const LinkedInIcon = ({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect x="2" y="9" width="4" height="12" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const PortfolioIcon = ({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

const XTwitterIcon = ({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export default function Contact() {
  useSEO({
    title: 'Contact Us — Get in Touch',
    description: 'Contact the Aveniq DataViz team for support, enterprise inquiries, partnership opportunities, or feedback. We typically respond within 24 hours.',
    canonical: '/contact',
  });

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Feedback / Support Request');
  const [message, setMessage] = useState('');

  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    setError('');

    const fullName = `${firstName} ${lastName}`.trim();

    try {
      const res = await submitContactForm({
        name: fullName,
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });

      if (res.success) {
        setStatus('sent');
        setFirstName('');
        setLastName('');
        setEmail('');
        setMessage('');
      } else {
        setError(res.message || 'Failed to submit feedback.');
        setStatus('idle');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred. Please reach out to datavizstudioai@gmail.com directly.');
      setStatus('idle');
    }
  };

  const socialLinks = [
    { name: 'Instagram', icon: InstagramIcon, color: '#E4405F', href: 'https://instagram.com/aveniq_dataviz' },
    { name: 'LinkedIn', icon: LinkedInIcon, color: '#0A66C2', href: 'https://linkedin.com/company/aveniq-dataviz' },
    { name: 'Portfolio', icon: PortfolioIcon, color: '#8B5CF6', href: 'https://aveniq.com' },
    { name: 'Twitter (X)', icon: XTwitterIcon, color: '#F8FAFC', href: 'https://x.com/aveniq_dataviz' },
  ];

  return (
    <div style={{ minHeight: '100vh', paddingTop: '100px', paddingBottom: '100px', background: 'var(--bg-primary)' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 2rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
          <h1
            style={{ fontSize: '3rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--text-primary)' }}
          >
            Get in Touch with Us
          </h1>
          <p
            style={{ fontSize: '1.25rem', color: 'var(--text-secondary)' }}
          >
            Have feedback, questions, or custom enterprise requirements? Send us a message directly.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '4rem' }}>
          {/* Left Column: Contact Info & Socials */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            <h2 style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2rem' }}>
              Direct Contact Details
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', marginBottom: '3rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ padding: '0.75rem', background: 'var(--bg-panel)', borderRadius: '12px', color: 'var(--accent-primary)', border: '1px solid var(--border-light)' }}>
                  <Mail size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>Direct Inquiries & Support</h3>
                  <a href="mailto:datavizstudioai@gmail.com" style={{ color: 'var(--accent-primary)', fontWeight: 500, textDecoration: 'none' }}>
                    datavizstudioai@gmail.com
                  </a>
                  <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    Direct communication with Founder & Systems Leadership
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ padding: '0.75rem', background: 'var(--bg-panel)', borderRadius: '12px', color: 'var(--accent-primary)', border: '1px solid var(--border-light)' }}>
                  <MapPin size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>Headquarters</h3>
                  <p style={{ color: 'var(--text-secondary)' }}>A&W Pvt. Ltd. Intelligence Suite<br />India & Global Distributed Team</p>
                </div>
              </div>
            </div>

            {/* Social Media Links */}
            <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '1rem' }}>
              Connect with us on Social Media
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
              {socialLinks.map((item) => {
                const IconComponent = item.icon;
                return (
                  <a
                    key={item.name}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Visit our ${item.name} profile`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.875rem 1.25rem',
                      background: 'var(--bg-panel)',
                      border: '1px solid var(--border-light)',
                      borderRadius: '12px',
                      color: 'var(--text-primary)',
                      textDecoration: 'none',
                      fontSize: '0.9rem',
                      fontWeight: 500,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <IconComponent size={20} color={item.color} />
                    <span>{item.name}</span>
                  </a>
                );
              })}
            </div>
          </motion.div>

          {/* Right Column: Feedback Form */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            style={{ background: 'var(--bg-panel)', padding: '2.5rem', borderRadius: '20px', border: '1px solid var(--border-light)' }}
          >
            {status === 'sent' ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                <CheckCircle2 size={64} color="var(--success)" style={{ margin: '0 auto 1.5rem' }} />
                <h2 style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '1rem' }}>
                  Feedback Sent Successfully!
                </h2>
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  Thank you for your valuable message. Your feedback has been delivered directly to <strong>datavizstudioai@gmail.com</strong>.
                </p>
                <button
                  onClick={() => setStatus('idle')}
                  style={{
                    marginTop: '2rem',
                    background: 'var(--accent-primary)',
                    color: 'white',
                    border: 'none',
                    padding: '0.75rem 1.5rem',
                    borderRadius: '8px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <h2 style={{ fontSize: '1.375rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                  Send Us Your Feedback
                </h2>

                {error && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--error-light)', color: 'var(--error)', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.875rem' }}>
                    <AlertCircle size={16} /> <span>{error}</span>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '1rem' }}>
                  <div style={{ flex: 1 }}>
                    <label htmlFor="contact-first-name" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>First Name</label>
                    <input
                      id="contact-first-name"
                      required
                      type="text"
                      placeholder="Jane"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      style={{ width: '100%', padding: '0.75rem', background: 'var(--bg-primary)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'var(--text-primary)' }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label htmlFor="contact-last-name" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Last Name</label>
                    <input
                      id="contact-last-name"
                      required
                      type="text"
                      placeholder="Doe"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      style={{ width: '100%', padding: '0.75rem', background: 'var(--bg-primary)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'var(--text-primary)' }}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-email" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Your Email Address</label>
                  <input
                    id="contact-email"
                    required
                    type="email"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', background: 'var(--bg-primary)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label htmlFor="contact-subject" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Subject</label>
                  <input
                    id="contact-subject"
                    required
                    type="text"
                    placeholder="Feedback / Inquiry"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', background: 'var(--bg-primary)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label htmlFor="contact-message" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Message / Feedback</label>
                  <textarea
                    id="contact-message"
                    required
                    rows={4}
                    placeholder="How can we help you?"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', background: 'var(--bg-primary)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'var(--text-primary)', resize: 'vertical' }}
                  ></textarea>
                </div>

                <button
                  type="submit"
                  disabled={status === 'sending'}
                  style={{
                    padding: '0.875rem',
                    background: 'var(--accent-primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '0.5rem',
                    fontSize: '1rem',
                  }}
                >
                  {status === 'sending' ? 'Sending Feedback...' : (
                    <>Send Message <Send size={18} /></>
                  )}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
