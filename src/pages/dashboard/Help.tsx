import { useState, useMemo } from 'react';
import { 
  Search, BookOpen, Upload, BarChart2, Download, Settings, PlayCircle, 
  FileText, ChevronRight, HelpCircle, Mail, Send, CheckCircle2 
} from 'lucide-react';
import styles from './Help.module.css';
import { useNavigate } from 'react-router-dom';
import { submitContactForm } from '../../services/api';
import { useSEO } from '../../hooks/useSEO';

type Category = 'getting-started' | 'upload' | 'analysis' | 'export' | 'settings' | 'faq' | 'contact';

export default function Help() {
  useSEO({
    title: 'Help Center & Documentation | Aveniq DataViz',
    description: 'Guides, frequently asked questions, and support documentation for Aveniq DataViz.',
    noIndex: true,
  });

  const [activeCategory, setActiveCategory] = useState<Category>('getting-started');
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  // Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [submitMessage, setSubmitMessage] = useState('');

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName || !contactEmail || !contactMessage) {
      setSubmitStatus('error');
      setSubmitMessage('Please fill in all required fields.');
      return;
    }

    setSubmitStatus('loading');
    try {
      const res = await submitContactForm({
        name: contactName,
        email: contactEmail,
        subject: contactSubject || 'Enterprise Support Query',
        message: contactMessage,
      });

      if (res.success) {
        setSubmitStatus('success');
        setSubmitMessage('Your support request has been submitted successfully! Our engineering team will follow up promptly.');
        setContactName('');
        setContactEmail('');
        setContactSubject('');
        setContactMessage('');
      } else {
        setSubmitStatus('error');
        setSubmitMessage(res.message || 'Failed to submit request. Please try again.');
      }
    } catch {
      setSubmitStatus('error');
      setSubmitMessage('Connection error. Please reach out directly to datavizstudioai@gmail.com.');
    }
  };

  const navCategories = useMemo(() => [
    {
      group: 'Platform Overview',
      items: [
        { id: 'getting-started' as Category, label: 'Getting Started', icon: BookOpen, keywords: 'introduction overview tutorial workflow' }
      ]
    },
    {
      group: 'Features',
      items: [
        { id: 'upload' as Category, label: 'Data Upload & Profiling', icon: Upload, keywords: 'excel csv json format upload schema parse' },
        { id: 'analysis' as Category, label: 'Visualizations & Workspace', icon: BarChart2, keywords: 'charts bar pie line scatter area radar builder' },
        { id: 'export' as Category, label: 'Export Center', icon: Download, keywords: 'download pdf csv png svg report presentation' },
        { id: 'settings' as Category, label: 'Preferences & Formatting', icon: Settings, keywords: 'currency numbers lakh crore formatting theme' }
      ]
    },
    {
      group: 'Support',
      items: [
        { id: 'faq' as Category, label: 'FAQ & Troubleshooting', icon: HelpCircle, keywords: 'questions errors blank chart volatility issues help' },
        { id: 'contact' as Category, label: 'Contact Support', icon: FileText, keywords: 'email phone ticket technical inquiry assistance' }
      ]
    }
  ], []);

  const filteredNavCategories = useMemo(() => {
    if (!searchQuery.trim()) return navCategories;
    const q = searchQuery.toLowerCase();

    return navCategories
      .map(group => ({
        ...group,
        items: group.items.filter(item => 
          item.label.toLowerCase().includes(q) || 
          item.keywords.toLowerCase().includes(q)
        )
      }))
      .filter(group => group.items.length > 0);
  }, [navCategories, searchQuery]);

  const renderContent = () => {
    switch (activeCategory) {
      case 'getting-started':
        return (
          <div className={styles.article}>
            <header className={styles.articleHeader}>
              <h1 className={styles.articleTitle}>Welcome to Aveniq DataViz</h1>
              <p className={styles.articleDesc}>
                Your complete guide to mastering enterprise business intelligence, automated statistical profiling, and corporate-grade visualization.
              </p>
            </header>

            <div className={styles.articleBody}>
              <div className={styles.infoBox}>
                <p>Aveniq DataViz automatically processes raw datasets and transforms them into interactive Bar, Line, Pie, Area, and Scatter charts with statistical anomaly detection.</p>
              </div>

              <h3>The 4-Step Core Workflow</h3>
              <div className={styles.stepGrid}>
                <div className={styles.stepCard}>
                  <span className={styles.stepNumber}>1</span>
                  <h4>Upload & Profile</h4>
                  <p>Upload Excel (.xlsx/.xls), CSV, TSV, or JSON. The engine profiles data types, nulls, and distributions.</p>
                </div>
                <div className={styles.stepCard}>
                  <span className={styles.stepNumber}>2</span>
                  <h4>Automated Intelligence</h4>
                  <p>Review auto-generated executive summaries, Pearson correlations, and statistical outliers.</p>
                </div>
                <div className={styles.stepCard}>
                  <span className={styles.stepNumber}>3</span>
                  <h4>Interactive Visualizations</h4>
                  <p>Explore recommended Bar, Pie, Line, and Area charts or customize X/Y axes and aggregation functions dynamically.</p>
                </div>
                <div className={styles.stepCard}>
                  <span className={styles.stepNumber}>4</span>
                  <h4>Export & Presentation</h4>
                  <p>Download high-resolution PNG, SVG, CSV, or executive PDF reports ready for corporate presentations.</p>
                </div>
              </div>

              <div className={styles.tourContainer}>
                <div className={styles.tourHeader}>
                  <div className={styles.tourIcon}>
                    <PlayCircle size={24} />
                  </div>
                  <div>
                    <h3>Quick Access Tour</h3>
                    <p>Jump directly to any workspace tool.</p>
                  </div>
                </div>
                
                <div className={styles.tourList}>
                  <div className={styles.tourItem} onClick={() => navigate('/dashboard/upload')}>
                    <Upload size={18} className={styles.tourItemIcon} />
                    <div className={styles.tourItemContent}>
                      <h4>Upload Dataset</h4>
                      <p>Drop an Excel or CSV file to trigger instantaneous client-side and backend profiling.</p>
                    </div>
                    <ChevronRight size={16} className={styles.tourItemIcon} style={{marginLeft: 'auto'}} />
                  </div>
                  
                  <div className={styles.tourItem} onClick={() => navigate('/dashboard/analysis')}>
                    <BarChart2 size={18} className={styles.tourItemIcon} />
                    <div className={styles.tourItemContent}>
                      <h4>Analytics Studio & Charts</h4>
                      <p>Open interactive Bar, Line, Pie, and Area visualizations with custom aggregation.</p>
                    </div>
                    <ChevronRight size={16} className={styles.tourItemIcon} style={{marginLeft: 'auto'}} />
                  </div>

                  <div className={styles.tourItem} onClick={() => navigate('/dashboard/spreadsheet')}>
                    <FileText size={18} className={styles.tourItemIcon} />
                    <div className={styles.tourItemContent}>
                      <h4>Data Viewer & Spreadsheet</h4>
                      <p>Search, sort, filter, and inspect raw dataset records with zero latency.</p>
                    </div>
                    <ChevronRight size={16} className={styles.tourItemIcon} style={{marginLeft: 'auto'}} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'upload':
        return (
          <div className={styles.article}>
            <header className={styles.articleHeader}>
              <h1 className={styles.articleTitle}>Data Ingestion & Profiling</h1>
              <p className={styles.articleDesc}>Learn about supported formats, size limits, and schema validation.</p>
            </header>
            <div className={styles.articleBody}>
              <h3>Supported File Types</h3>
              <ul>
                <li><strong>Microsoft Excel (.xlsx, .xls):</strong> Ingests all standard workbooks and multi-column spreadsheets.</li>
                <li><strong>Delimited Files (.csv, .tsv):</strong> Auto-detects headers, delimiters, and string escape sequences.</li>
                <li><strong>JavaScript Object Notation (.json):</strong> Parses JSON records and arrays of tabular objects.</li>
              </ul>
              <h3>Automatic Data Profiling</h3>
              <p>During upload, our engine validates data types (Numerical, Temporal, String Categorical), counts missing or null values, and calculates quartile distributions ($Q1$, Median, $Q3$, IQR) instantly.</p>
            </div>
          </div>
        );

      case 'analysis':
        return (
          <div className={styles.article}>
            <header className={styles.articleHeader}>
              <h1 className={styles.articleTitle}>Visualizations & Workspace</h1>
              <p className={styles.articleDesc}>Master interactive chart types and aggregation methods.</p>
            </header>
            <div className={styles.articleBody}>
              <h3>Corporate Chart Suite</h3>
              <ul>
                <li><strong>Executive Bar Charts:</strong> Compare measure volume across categorical segments.</li>
                <li><strong>Market Share Pie & Donut:</strong> Visualize category proportions and percentage shares.</li>
                <li><strong>Temporal Line Charts:</strong> Analyze time-series trajectories and velocity.</li>
                <li><strong>Multi-Metric Area Charts:</strong> Cumulative distribution and concurrent volume.</li>
                <li><strong>Composed Hybrid Charts:</strong> Overlay bar volumes with KPI performance lines.</li>
                <li><strong>Scatter Plots & Pearson Heatmaps:</strong> Identify linear correlations and outlier records.</li>
              </ul>
            </div>
          </div>
        );

      case 'export':
        return (
          <div className={styles.article}>
            <header className={styles.articleHeader}>
              <h1 className={styles.articleTitle}>Export Center</h1>
              <p className={styles.articleDesc}>Share and download your visual reports in multiple standard formats.</p>
            </header>
            <div className={styles.articleBody}>
              <h3>Export Options</h3>
              <ul>
                <li><strong>CSV Spreadsheet:</strong> Export filtered and sorted records directly from the Data Viewer.</li>
                <li><strong>High-Resolution PNG / SVG:</strong> Download vector chart images for pitch decks and slides.</li>
                <li><strong>Executive PDF Summary:</strong> Generate a unified business report with statistical insights.</li>
              </ul>
            </div>
          </div>
        );

      case 'settings':
        return (
          <div className={styles.article}>
            <header className={styles.articleHeader}>
              <h1 className={styles.articleTitle}>Preferences & Formatting</h1>
              <p className={styles.articleDesc}>Customize currency units, numbering systems, and workspace themes.</p>
            </header>
            <div className={styles.articleBody}>
              <h3>Number Formatting Systems</h3>
              <ul>
                <li><strong>International System:</strong> Thousands (K), Millions (M), Billions (B).</li>
                <li><strong>Indian Numbering System:</strong> Thousands (K), Lakhs (L), Crores (Cr).</li>
              </ul>
              <h3>Currencies</h3>
              <p>Supports USD ($), EUR (&euro;), GBP (&pound;), and INR (&#8377;) with automatic financial metric formatting.</p>
            </div>
          </div>
        );

      case 'faq':
        return (
          <div className={styles.article}>
            <header className={styles.articleHeader}>
              <h1 className={styles.articleTitle}>FAQ & Troubleshooting</h1>
              <p className={styles.articleDesc}>Common questions and answers for seamless data analysis.</p>
            </header>
            <div className={styles.articleBody}>
              <h3>Why is my chart blank?</h3>
              <p>Ensure that numerical columns are selected for the Y-Axis. In Scatter plots, verify that both X and Y axes are assigned numerical fields.</p>
              
              <h3>How does the AI determine the business domain?</h3>
              <p>The semantic engine detects keywords across column headers (e.g. "Revenue", "Profit", "Units Sold", "Region") to classify commercial, financial, and operational contexts.</p>
              
              <h3>What does "Statistical Anomaly" mean?</h3>
              <p>Observations with a Z-score $|z| &gt; 3$ deviate significantly from the mean and are flagged for quality inspection.</p>
            </div>
          </div>
        );

      case 'contact':
        return (
          <div className={styles.article}>
            <header className={styles.articleHeader}>
              <h1 className={styles.articleTitle}>Contact Support & Engineering</h1>
              <p className={styles.articleDesc}>
                Reach out to our technical support team for assistance, feature requests, or custom enterprise deployments.
              </p>
            </header>

            <div className={styles.contactGrid}>
              <div className={styles.contactCard}>
                <h4>Direct Channels</h4>
                <p>We are available 24/7 to resolve technical inquiries and data pipeline requests.</p>
                
                <div className={styles.contactInfoItem}>
                  <Mail size={18} color="var(--accent-primary)" />
                  <span><strong>Email:</strong> datavizstudioai@gmail.com</span>
                </div>
                <div className={styles.contactInfoItem}>
                  <CheckCircle2 size={18} color="var(--success)" />
                  <span><strong>Status:</strong> Cloud Systems Fully Operational</span>
                </div>
              </div>

              <div className={styles.contactCard}>
                <h4>Send a Support Request</h4>
                
                {submitStatus === 'success' && (
                  <div className={styles.infoBox} style={{ borderColor: 'var(--success)', background: 'rgba(16, 185, 129, 0.1)' }}>
                    <p style={{ color: 'var(--success)', fontWeight: 600 }}>{submitMessage}</p>
                  </div>
                )}

                {submitStatus === 'error' && (
                  <div className={styles.infoBox} style={{ borderColor: 'var(--error)', background: 'rgba(239, 68, 68, 0.1)' }}>
                    <p style={{ color: 'var(--error)', fontWeight: 600 }}>{submitMessage}</p>
                  </div>
                )}

                <form className={styles.contactForm} onSubmit={handleContactSubmit}>
                  <div className={styles.formGroup}>
                    <label>Full Name *</label>
                    <input 
                      type="text" 
                      className={styles.formInput} 
                      placeholder="Your name" 
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Email Address *</label>
                    <input 
                      type="email" 
                      className={styles.formInput} 
                      placeholder="your.email@example.com" 
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Subject</label>
                    <input 
                      type="text" 
                      className={styles.formInput} 
                      placeholder="Brief topic or question" 
                      value={contactSubject}
                      onChange={(e) => setContactSubject(e.target.value)}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Message / Description *</label>
                    <textarea 
                      className={styles.formTextarea} 
                      placeholder="Describe your question or issue in detail..." 
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      required
                    />
                  </div>

                  <button 
                    type="submit" 
                    className={styles.submitBtn} 
                    disabled={submitStatus === 'loading'}
                  >
                    <Send size={16} />
                    {submitStatus === 'loading' ? 'Sending Request...' : 'Submit Support Ticket'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className={styles.container}>
      <aside className={styles.sidebar}>
        <div className={styles.searchHeader}>
          <div className={styles.searchContainer}>
            <Search size={18} className={styles.searchIcon} />
            <input 
              type="text" 
              placeholder="Search documentation..." 
              className={styles.searchInput}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        
        <nav className={styles.navList}>
          {filteredNavCategories.map((catGroup, groupIdx) => (
            <div key={groupIdx} className={styles.navCategory}>
              <div className={styles.categoryTitle}>{catGroup.group}</div>
              {catGroup.items.map((item) => (
                <div 
                  key={item.id}
                  className={`${styles.navItem} ${activeCategory === item.id ? styles.navItemActive : ''}`}
                  onClick={() => setActiveCategory(item.id)}
                >
                  <item.icon size={16} /> {item.label}
                </div>
              ))}
            </div>
          ))}

          {filteredNavCategories.length === 0 && (
            <div style={{ padding: '1.5rem', color: 'var(--text-tertiary)', fontSize: '0.875rem' }}>
              No matching documentation topics found.
            </div>
          )}
        </nav>
      </aside>

      <main className={styles.content}>
        {renderContent()}
      </main>
    </div>
  );
}
