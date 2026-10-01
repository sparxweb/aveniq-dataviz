import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Briefcase, Sparkles, Rocket, Brain, Code2, Cpu, ShieldCheck, 
  HeartHandshake, Compass, Trophy, Send, CheckCircle2, 
  AlertCircle, ChevronRight, Globe, Layers, Laptop, Coffee, 
  GraduationCap, Award, Plane, DollarSign, ArrowUp,
  TrendingUp, Headphones, Target, Palette, Cloud, Server
} from 'lucide-react';
import { submitTalentForm } from '../services/api';
import styles from './Careers.module.css';
import { useSEO } from '../hooks/useSEO';

export default function Careers() {
  useSEO({
    title: 'Careers — Join the Aveniq Team',
    description: 'Explore career opportunities at Aveniq DataViz. We are looking for talented engineers, data scientists, and product designers to help build the future of business intelligence.',
    canonical: '/careers',
  });

  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Frontend Engineering (React / TypeScript)',
    experience: '1-3 Years (Mid-Level)',
    portfolio_url: '',
    linkedin_url: '',
    github_url: '',
    introduction: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Scroll listener for progress bar and back to top button
  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        setScrollProgress((window.scrollY / totalHeight) * 100);
      }
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const stats = [
    { value: '4+', label: 'Flagship Platforms in Pipeline' },
    { value: '100%', label: 'Remote & Distributed Culture' },
    { value: 'Modern', label: 'React, Python, R & AI Stack' },
    { value: 'High', label: 'Engineering Autonomy & Ownership' }
  ];

  const values = [
    {
      icon: <Brain size={24} />,
      title: 'Continuous Learning',
      desc: 'We cultivate curious minds who thrive on exploring AI architectures, cutting-edge data science, and modern web frameworks.'
    },
    {
      icon: <Rocket size={24} />,
      title: 'Real-World Scale',
      desc: 'Tackle high-throughput telemetry, vectorized calculation engines, and corporate intelligence systems used by businesses worldwide.'
    },
    {
      icon: <Code2 size={24} />,
      title: 'Modern Tech Stack',
      desc: 'Work with Vite, React 19, TypeScript, Python FastAPI, R, PostgreSQL, and LLM reasoning models without legacy baggage.'
    },
    {
      icon: <Globe size={24} />,
      title: 'Flexible Remote Culture',
      desc: 'Work from anywhere with asynchronous communication, high trust, and flexible hours built around your peak productivity.'
    },
    {
      icon: <Trophy size={24} />,
      title: 'Deep Product Ownership',
      desc: 'No corporate bureaucracy. Every engineer, designer, and writer directly shapes architecture, UX, and company vision.'
    },
    {
      icon: <HeartHandshake size={24} />,
      title: 'Mentorship & Growth',
      desc: 'Work alongside experienced systems architects with regular 1-on-1 guidance, architecture reviews, and skill masteries.'
    },
    {
      icon: <Compass size={24} />,
      title: 'Open Communication',
      desc: 'Transparent roadmaps, open retrospectives, and an inclusive culture where the best ideas win regardless of seniority.'
    },
    {
      icon: <ShieldCheck size={24} />,
      title: 'Mission-Driven Impact',
      desc: 'We are engineering platforms under A&W Pvt. Ltd. that democratize business intelligence and enterprise productivity.'
    }
  ];

  const disciplines = [
    {
      icon: <Laptop size={22} />,
      title: 'Software Engineering',
      desc: 'Craft ultra-fast, accessible, and responsive visual interfaces using React, TypeScript, Vite, CSS Modules, and Recharts.',
      tags: ['React', 'TypeScript', 'Vite', 'Recharts', 'CSS Modules', 'Web Workers']
    },
    {
      icon: <Cpu size={22} />,
      title: 'Backend Engineering',
      desc: 'Architect high-throughput REST APIs, asynchronous task workers, connection pools, and database indexing with FastAPI.',
      tags: ['Python', 'FastAPI', 'PostgreSQL', 'SQLAlchemy', 'Redis', 'Docker']
    },
    {
      icon: <Brain size={22} />,
      title: 'Artificial Intelligence & ML',
      desc: 'Build automated insight narrative generators, anomaly detection algorithms, and LLM reasoning pipelines.',
      tags: ['PyTorch', 'HuggingFace', 'LangChain', 'Scikit-Learn', 'Statistical Inference']
    },
    {
      icon: <Layers size={22} />,
      title: 'Data Science & Analytics',
      desc: 'Design correlation matrix engines, multivariate hypothesis testing, PCA, and vectorized data profiling with R & Python.',
      tags: ['R Programming', 'Pandas', 'NumPy', 'SciPy', 'Econometrics']
    },
    {
      icon: <Palette size={22} />,
      title: 'Product Design & UI/UX',
      desc: 'Define design systems, micro-interactions, responsive chart visualizations, design tokens, and user research workflows.',
      tags: ['Figma', 'Design Systems', 'Data Visualization', 'WCAG 2.2 AA', 'Prototyping']
    },
    {
      icon: <Server size={22} />,
      title: 'DevOps & Site Reliability',
      desc: 'Deploy resilient multi-region infrastructure, automated CI/CD pipelines, SSL automation, and distributed telemetry.',
      tags: ['Docker', 'Kubernetes', 'GitHub Actions', 'Prometheus', 'Cloudflare', 'AWS']
    },
    {
      icon: <Cloud size={22} />,
      title: 'Cloud Infrastructure',
      desc: 'Optimize database clustering, storage buckets, asynchronous task queues, and zero-downtime rolling releases.',
      tags: ['PostgreSQL', 'SQLite WAL', 'Edge Functions', 'Object Storage', 'Terraform']
    },
    {
      icon: <Headphones size={22} />,
      title: 'Customer Success & Support',
      desc: 'Partner with global business users, provide architectural onboarding, and ensure seamless deployment workflows.',
      tags: ['Technical Support', 'Onboarding', 'Customer Success', 'Troubleshooting']
    },
    {
      icon: <TrendingUp size={22} />,
      title: 'Growth Marketing & Content',
      desc: 'Drive organic acquisition, create in-depth developer tutorials, product walkthroughs, and technical thought leadership.',
      tags: ['Technical SEO', 'Developer Relations', 'Growth', 'Content Marketing']
    },
    {
      icon: <Target size={22} />,
      title: 'Product Management',
      desc: 'Bridge user feedback, technical feasibility, and business metrics to guide feature roadmaps and public releases.',
      tags: ['Product Strategy', 'Agile Roadmaps', 'User Research', 'Data Metrics']
    }
  ];

  const timeline = [
    { step: '01', title: 'Application Submitted', desc: 'Submit your portfolio, GitHub, resume, and short introduction via our Talent Network form.' },
    { step: '02', title: 'Resume & Code Review', desc: 'Our engineering leadership reviews your past projects, code quality, and architectural mindset.' },
    { step: '03', title: 'Practical Mini-Challenge', desc: 'A real-world technical exercise mirroring actual challenges at Aveniq DataViz.' },
    { step: '04', title: 'System Design Discussion', desc: 'Deep-dive conversation on architecture, data pipelines, and problem-solving trade-offs.' },
    { step: '05', title: 'Founder & Culture Sync', desc: 'Meet Founder Syed Abdul Wadood (~Ayaz) to align on company vision, values, and career goals.' },
    { step: '06', title: 'Offer & Mentor Onboarding', desc: 'Receive a competitive offer package and embark on our structured, mentor-backed onboarding.' }
  ];

  const benefits = [
    { icon: <DollarSign size={20} />, title: 'Competitive Compensation', desc: 'Top-tier base salary plus performance bonuses and early startup equity opportunities.' },
    { icon: <Globe size={20} />, title: '100% Remote Flexibility', desc: 'Work from wherever you are happiest with flexible hours and asynchronous standups.' },
    { icon: <GraduationCap size={20} />, title: 'Annual Learning Budget', desc: 'Generous stipend for books, online courses, technical certifications, and software tools.' },
    { icon: <Plane size={20} />, title: 'Flexible Paid Time Off', desc: 'Generous vacation policy and company-wide recharge days so you always perform at your best.' },
    { icon: <Award size={20} />, title: 'Conference Sponsorship', desc: 'Full financial support to attend or speak at global developer and data science conferences.' },
    { icon: <Coffee size={20} />, title: 'Home Office Equipment', desc: 'Stipend to upgrade your laptop, 4K monitor, ergonomic chair, and high-speed workspace.' }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const res = await submitTalentForm(formData);
      if (res.success) {
        setSuccessMsg(res.message);
        setFormData({
          name: '',
          email: '',
          role: 'Frontend Engineering (React / TypeScript)',
          experience: '1-3 Years (Mid-Level)',
          portfolio_url: '',
          linkedin_url: '',
          github_url: '',
          introduction: ''
        });
      } else {
        setErrorMsg(res.message || 'Failed to submit application. Please reach out to datavizstudioai@gmail.com.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while submitting. Please email datavizstudioai@gmail.com directly.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className={styles.pageWrapper}>
      {/* Scroll Progress Bar */}
      <div 
        className={styles.scrollProgress} 
        style={{ width: `${scrollProgress}%` }}
        role="progressbar"
        aria-label="Page reading progress"
        aria-valuenow={Math.round(scrollProgress)}
        aria-valuemin={0}
        aria-valuemax={100}
      />

      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.heroGlow} />
        <div className={styles.container}>
          {/* Breadcrumb Navigation */}
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <Link to="/" className={styles.breadcrumbLink}>Home</Link>
            <ChevronRight size={14} />
            <Link to="/about" className={styles.breadcrumbLink}>Company</Link>
            <ChevronRight size={14} />
            <span className={styles.breadcrumbCurrent}>Careers</span>
          </nav>

          <div className={styles.badge}>
            <Sparkles size={16} /> A&W Pvt. Ltd. Careers
          </div>
          <h1 className={styles.title}>
            Build the Future of <span className={styles.highlight}>Intelligent Business Software</span>
          </h1>
          <p className={styles.subtitle}>
            A&W Pvt. Ltd. is building next-generation AI-powered enterprise platforms that empower modern organizations worldwide to transform raw data into instant strategic intelligence.
          </p>

          <div className={styles.statsGrid}>
            {stats.map((stat, idx) => (
              <div key={idx} className={styles.statCard}>
                <div className={styles.statValue}>{stat.value}</div>
                <div className={styles.statLabel}>{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Join Section */}
      <section className={styles.container}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Why Join A&W Pvt. Ltd.?</h2>
          <p className={styles.sectionSubtitle}>
            We are engineering an ambitious, product-first culture where talent is celebrated and every team member has real architectural ownership.
          </p>
        </div>

        <div className={styles.valuesGrid}>
          {values.map((val, idx) => (
            <div key={idx} className={styles.valueCard}>
              <div className={styles.valueIcon}>{val.icon}</div>
              <h3 className={styles.valueTitle}>{val.title}</h3>
              <p className={styles.valueDesc}>{val.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Disciplines Section */}
      <section className={styles.container}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Our Departments & Disciplines</h2>
          <p className={styles.sectionSubtitle}>
            Explore our engineering, product, AI, design, and growth disciplines driving Aveniq DataViz forward.
          </p>
        </div>

        <div className={styles.disciplinesGrid}>
          {disciplines.map((disc, idx) => (
            <div key={idx} className={styles.disciplineCard}>
              <div className={styles.disciplineHeader}>
                <div className={styles.disciplineIcon}>{disc.icon}</div>
                <h3 className={styles.disciplineTitle}>{disc.title}</h3>
              </div>
              <p className={styles.disciplineDesc}>{disc.desc}</p>
              <div className={styles.tagList}>
                {disc.tags.map((tag, tIdx) => (
                  <span key={tIdx} className={styles.tag}>{tag}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recruitment Timeline */}
      <section className={styles.container}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Our Transparent Hiring Journey</h2>
          <p className={styles.sectionSubtitle}>
            Our hiring process is prompt, feedback-driven, and focused on practical real-world engineering problem-solving.
          </p>
        </div>

        <div className={styles.timeline}>
          {timeline.map((step, idx) => (
            <div key={idx} className={styles.timelineCard}>
              <div className={styles.stepHeader}>
                <div className={styles.stepNumber}>{step.step}</div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
              </div>
              <p className={styles.stepDesc}>{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Benefits Section */}
      <section className={styles.container}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Employee Benefits & Perks</h2>
          <p className={styles.sectionSubtitle}>
            We take care of our people with comprehensive benefits designed to support your health, career growth, and work-life balance.
          </p>
        </div>

        <div className={styles.benefitsGrid}>
          {benefits.map((b, idx) => (
            <div key={idx} className={styles.benefitCard}>
              <div className={styles.benefitIcon}>{b.icon}</div>
              <div className={styles.benefitText}>
                <h3>{b.title}</h3>
                <p>{b.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Open Positions & Talent Network Form */}
      <section className={styles.container}>
        <div className={styles.talentSection}>
          <div className={styles.talentBanner}>
            <Briefcase size={22} color="#4f46e5" />
            <div>
              <strong>Current Cohort Status:</strong> We have filled our immediate cohort openings, but we are actively reviewing visionary candidates for upcoming quarters.
            </div>
          </div>

          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <h2 className={styles.sectionTitle} style={{ fontSize: '1.8rem' }}>Join Our Talent Network</h2>
            <p className={styles.sectionSubtitle}>
              Introduce yourself! Submit your background, code repositories, or design portfolios. Our executive team reviews every submission.
            </p>
          </div>

          {successMsg && (
            <div className={styles.successMessage} style={{ marginBottom: '24px' }}>
              <CheckCircle2 size={20} />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className={styles.errorMessage} style={{ marginBottom: '24px' }}>
              <AlertCircle size={20} />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className={styles.formGrid}>
              <div className={styles.formGroup}>
                <label htmlFor="name">Full Name *</label>
                <input 
                  id="name"
                  type="text" 
                  required 
                  placeholder="e.g. Alex Mercer"
                  className={styles.formInput}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="email">Email Address *</label>
                <input 
                  id="email"
                  type="email" 
                  required 
                  placeholder="e.g. alex@example.com"
                  className={styles.formInput}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="role">Preferred Discipline *</label>
                <select 
                  id="role"
                  className={styles.formSelect}
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                >
                  <option value="Frontend Engineering (React / TypeScript)">Frontend Engineering (React / TypeScript)</option>
                  <option value="Backend Engineering (Python / FastAPI)">Backend Engineering (Python / FastAPI)</option>
                  <option value="Data Science (R / Statistical Analysis)">Data Science (R / Statistical Analysis)</option>
                  <option value="Artificial Intelligence & ML (LLMs & Inference)">Artificial Intelligence & ML (LLMs & Inference)</option>
                  <option value="DevOps & Site Reliability">DevOps & Site Reliability</option>
                  <option value="Product Design & UI/UX">Product Design & UI/UX</option>
                  <option value="Cloud Infrastructure">Cloud Infrastructure</option>
                  <option value="Customer Success & Support">Customer Success & Support</option>
                  <option value="Product Management">Product Management</option>
                  <option value="Growth Marketing & Content">Growth Marketing & Content</option>
                </select>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="experience">Years of Experience *</label>
                <select 
                  id="experience"
                  className={styles.formSelect}
                  value={formData.experience}
                  onChange={(e) => setFormData({ ...formData, experience: e.target.value })}
                >
                  <option value="0-1 Years (Junior / Fresh Graduate)">0-1 Years (Junior / Fresh Graduate)</option>
                  <option value="1-3 Years (Mid-Level)">1-3 Years (Mid-Level)</option>
                  <option value="3-5 Years (Senior Engineer)">3-5 Years (Senior Engineer)</option>
                  <option value="5+ Years (Staff / Lead Architect)">5+ Years (Staff / Lead Architect)</option>
                </select>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="portfolio">Portfolio / Website URL</label>
                <input 
                  id="portfolio"
                  type="url" 
                  placeholder="https://yourportfolio.dev"
                  className={styles.formInput}
                  value={formData.portfolio_url}
                  onChange={(e) => setFormData({ ...formData, portfolio_url: e.target.value })}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="linkedin">LinkedIn Profile URL</label>
                <input 
                  id="linkedin"
                  type="url" 
                  placeholder="https://linkedin.com/in/username"
                  className={styles.formInput}
                  value={formData.linkedin_url}
                  onChange={(e) => setFormData({ ...formData, linkedin_url: e.target.value })}
                />
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="github">GitHub Profile URL</label>
                <input 
                  id="github"
                  type="url" 
                  placeholder="https://github.com/username"
                  className={styles.formInput}
                  value={formData.github_url}
                  onChange={(e) => setFormData({ ...formData, github_url: e.target.value })}
                />
              </div>

              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label htmlFor="intro">Short Introduction & Proudest Project *</label>
                <textarea 
                  id="intro"
                  required 
                  placeholder="Tell us about yourself, the complex engineering problems you enjoy solving, and what you are looking to build next..."
                  className={styles.formTextarea}
                  value={formData.introduction}
                  onChange={(e) => setFormData({ ...formData, introduction: e.target.value })}
                />
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: '16px' }}>
              <button type="submit" disabled={isSubmitting} className={styles.submitBtn}>
                {isSubmitting ? (
                  <span>Submitting Application...</span>
                ) : (
                  <>
                    <Send size={18} /> Submit Talent Application
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* CTA Banner */}
        <div className={styles.ctaBox}>
          <h2 className={styles.ctaTitle}>Shape the Future of Analytics</h2>
          <p className={styles.ctaSubtitle}>
            Have questions about working at A&W Pvt. Ltd. or our engineering vision? Reach out directly to our talent team at <strong>datavizstudioai@gmail.com</strong>.
          </p>
          <a href="mailto:datavizstudioai@gmail.com" className={styles.submitBtn}>
            Contact Talent Team <ChevronRight size={18} />
          </a>
        </div>
      </section>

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
    </main>
  );
}
