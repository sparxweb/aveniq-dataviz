import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children?: ReactNode;
  fallbackMessage?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    // Check if error is due to stale dynamic chunk / module fetch failure
    const msg = error?.message || '';
    const isChunkLoadError = 
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('error loading dynamically imported module') ||
      msg.includes('Loading chunk') ||
      msg.includes('Importing a module script failed');

    if (isChunkLoadError && typeof window !== 'undefined') {
      try {
        const reloadKey = 'chunk_reload_' + window.location.pathname;
        const lastReload = sessionStorage.getItem(reloadKey);
        const now = Date.now();
        // Prevent infinite reload loops with a 15-second cooldown guard
        if (!lastReload || (now - parseInt(lastReload, 10)) > 15000) {
          sessionStorage.setItem(reloadKey, now.toString());
          window.location.reload();
          return { hasError: false, error: null };
        }
      } catch (e) {
        console.warn('ErrorBoundary reload guard note:', e);
      }
    }

    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught runtime error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{
          height: '100%',
          width: '100%',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-primary, #0a0a0a)',
          padding: '2rem',
          boxSizing: 'border-box'
        }}>
          <div style={{
            maxWidth: '600px',
            width: '100%',
            background: 'var(--bg-secondary, #1a1a1a)',
            padding: '3rem',
            borderRadius: '16px',
            border: '1px solid var(--border-light, #333)',
            boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
            textAlign: 'center'
          }}>
            <div style={{
              width: 80,
              height: 80,
              background: 'rgba(239, 68, 68, 0.1)',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.5rem auto'
            }}>
              <AlertTriangle size={40} color="var(--error, #ef4444)" />
            </div>
            
            <h1 style={{fontSize: '24px', fontWeight: 600, color: 'var(--text-primary, #fff)', marginBottom: '1rem'}}>
              Runtime Exception Encountered
            </h1>
            
            <p style={{color: 'var(--text-secondary, #a1a1aa)', marginBottom: '2rem', lineHeight: 1.6}}>
              {this.props.fallbackMessage || 'A critical error occurred while rendering this module. Our automated systems have logged the exception.'}
            </p>
            
            <div style={{
              background: 'rgba(0,0,0,0.3)', 
              padding: '1rem', 
              borderRadius: '8px', 
              textAlign: 'left',
              marginBottom: '2rem',
              overflowX: 'auto',
              border: '1px solid var(--border-light, #333)'
            }}>
              <code style={{color: 'var(--error, #ef4444)', fontSize: '13px', fontFamily: 'monospace'}}>
                {this.state.error?.message || 'Unknown Error'}
              </code>
            </div>

            <div style={{display: 'flex', gap: '1rem', justifyContent: 'center'}}>
              <button 
                onClick={() => window.location.reload()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'var(--accent-primary, #4f46e5)',
                  color: 'white',
                  border: 'none',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={18} />
                Reload Application
              </button>
              
              <button 
                onClick={() => {
                  window.location.href = '/dashboard';
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'transparent',
                  color: 'var(--text-primary, #fff)',
                  border: '1px solid var(--border-light, #333)',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                <Home size={18} />
                Return to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
