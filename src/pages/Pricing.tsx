import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useSEO } from '../hooks/useSEO';

export default function Pricing() {
  useSEO({
    title: 'Pricing & Plans | Aveniq DataViz',
    description: 'Explore transparent pricing plans for Aveniq DataViz. Start free with automated insights or upgrade to Professional for unlimited charts and enterprise exports.',
    canonical: 'https://amz8z8u9.insforge.site/pricing',
  });

  const plans = [
    {
      name: 'Free',
      price: '$0',
      period: 'forever',
      desc: 'Perfect for individuals exploring data visualization.',
      features: ['Up to 50MB file size', 'CSV, JSON support', 'Basic automated insights', 'Standard chart types', 'Community support'],
      buttonText: 'Get Started Free',
      primary: false
    },
    {
      name: 'Professional',
      price: '$29',
      period: 'per user / month',
      desc: 'Ideal for data analysts and business teams.',
      features: ['Up to 1GB file size', 'Excel (XLSX) support', 'Advanced AI insights', 'Export to PDF/PNG', 'Priority email support', 'Custom brand colors'],
      buttonText: 'Start 14-Day Trial',
      primary: true
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      period: 'annually',
      desc: 'For organizations with stringent security needs.',
      features: ['Unlimited file sizes', 'Database connections', 'SSO & Advanced Auth', 'Dedicated success manager', 'SLA guarantees', 'White-labeled reports'],
      buttonText: 'Contact Sales',
      primary: false
    }
  ];

  return (
    <div style={{minHeight: '100vh', paddingTop: '100px', paddingBottom: '100px', background: 'var(--bg-primary)'}}>
      <div style={{maxWidth: '1200px', margin: '0 auto', padding: '0 2rem'}}>
        <div style={{textAlign: 'center', marginBottom: '4rem'}}>
          <motion.h1 
            initial={{opacity: 0, y: 20}}
            animate={{opacity: 1, y: 0}}
            style={{fontSize: '3rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--text-primary)'}}
          >
            Simple, transparent pricing
          </motion.h1>
          <motion.p 
            initial={{opacity: 0, y: 20}}
            animate={{opacity: 1, y: 0}}
            transition={{delay: 0.1}}
            style={{fontSize: '1.25rem', color: 'var(--text-secondary)', maxWidth: '600px', margin: '0 auto'}}
          >
            No hidden fees. No surprise charges. Choose the plan that best fits your workflow.
          </motion.p>
        </div>

        <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem', alignItems: 'center'}}>
          {plans.map((plan, idx) => (
            <motion.div 
              key={idx}
              initial={{opacity: 0, y: 20}}
              animate={{opacity: 1, y: 0}}
              transition={{delay: 0.1 * idx}}
              style={{
                background: 'var(--bg-panel)', 
                padding: '3rem 2rem', 
                borderRadius: '16px', 
                border: `1px solid ${plan.primary ? 'var(--accent-primary)' : 'var(--border-light)'}`,
                boxShadow: plan.primary ? '0 20px 40px -10px rgba(129, 140, 248, 0.15)' : 'none',
                position: 'relative',
                transform: plan.primary ? 'scale(1.05)' : 'scale(1)',
                zIndex: plan.primary ? 2 : 1
              }}
            >
              {plan.primary && (
                <div style={{position: 'absolute', top: 0, left: '50%', transform: 'translate(-50%, -50%)', background: 'var(--accent-primary)', color: 'white', padding: '4px 12px', borderRadius: '20px', fontSize: '0.875rem', fontWeight: 600}}>
                  Most Popular
                </div>
              )}
              <h2 style={{fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.5rem'}}>{plan.name}</h2>
              <p style={{color: 'var(--text-secondary)', marginBottom: '1.5rem', minHeight: '48px'}}>{plan.desc}</p>
              <div style={{marginBottom: '2rem'}}>
                <span style={{fontSize: '2.5rem', fontWeight: 700, color: 'var(--text-primary)'}}>{plan.price}</span>
                <span style={{color: 'var(--text-secondary)', marginLeft: '0.5rem'}}>{plan.period}</span>
              </div>
              
              <ul style={{listStyle: 'none', padding: 0, margin: '0 0 2rem 0', minHeight: '220px'}}>
                {plan.features.map((feature, fIdx) => (
                  <li key={fIdx} style={{display: 'flex', alignItems: 'center', marginBottom: '1rem', color: 'var(--text-secondary)'}}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={plan.primary ? "var(--accent-primary)" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: '0.75rem'}} aria-hidden="true">
                      <path d="M20 6L9 17l-5-5"/>
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>

              <Link 
                to="/register" 
                aria-label={`${plan.buttonText} for ${plan.name} plan`}
                style={{
                  display: 'block', 
                  textAlign: 'center', 
                  padding: '1rem', 
                  borderRadius: '8px', 
                  background: plan.primary ? 'var(--accent-primary)' : 'var(--bg-secondary)', 
                  color: plan.primary ? 'white' : 'var(--text-primary)',
                  fontWeight: 600,
                  textDecoration: 'none',
                  border: `1px solid ${plan.primary ? 'transparent' : 'var(--border-light)'}`,
                  transition: 'all 0.2s'
                }}
              >
                {plan.buttonText}
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
