import { useEffect, useRef, useState } from 'react';
import VerificationPanel, { Icon } from '../components/VerificationPanel.jsx';
import credentialCheck from '../services/credentialCheck.js';

const fieldMessages = {
  email: 'Enter an email address.',
  password: 'Enter a password.',
};

const feedbackMessages = {
  blank: 'Fill in the required fields and try again.',
  checking: 'Checking credentials…',
  accepted: 'Test credentials accepted.',
  mismatch: 'Test credentials not accepted. Check both fields and try again.',
  unavailable: 'Could not check credentials. Try again.',
};

function CredentialField({ name, value, invalid, inputRef, onChange }) {
  const isEmail = name === 'email';
  const errorId = `${name}-error`;

  return (
    <div className="credential-field">
      <label htmlFor={name}>{isEmail ? 'Email' : 'Password'}</label>
      <input
        id={name}
        name={name}
        ref={inputRef}
        type={isEmail ? 'text' : 'password'}
        inputMode={isEmail ? 'email' : undefined}
        autoComplete="off"
        autoCapitalize={isEmail ? 'none' : undefined}
        spellCheck={isEmail ? false : undefined}
        required
        value={value}
        onChange={onChange}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
      />
      {invalid && <p className="field-error" id={errorId}>{fieldMessages[name]}</p>}
    </div>
  );
}

export default function TestLogin() {
  const [dark, setDark] = useState(false);
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [blankFields, setBlankFields] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const mainRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const activeAttempt = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    const originalTheme = root.getAttribute('data-theme');
    root.dataset.theme = dark ? 'dark' : 'light';
    return () => {
      if (originalTheme === null) {
        root.removeAttribute('data-theme');
      } else {
        root.dataset.theme = originalTheme;
      }
    };
  }, [dark]);

  useEffect(() => () => {
    const attempt = activeAttempt.current;
    activeAttempt.current = null;
    attempt?.abort();
  }, []);

  useEffect(() => {
    if (feedback === 'blank') {
      const firstInvalid = blankFields.includes('email') ? emailRef : passwordRef;
      firstInvalid.current?.focus();
    }
  }, [blankFields, feedback]);

  function handleChange(event) {
    const { name, value } = event.currentTarget;
    const attempt = activeAttempt.current;
    activeAttempt.current = null;
    attempt?.abort();
    setCredentials((previous) => ({ ...previous, [name]: value }));
    setFeedback(null);
    if (value.trim() !== '') {
      setBlankFields((previous) => previous.filter((field) => field !== name));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (activeAttempt.current) {
      return;
    }

    const blanks = Object.keys(fieldMessages).filter((field) => credentials[field].trim() === '');
    setBlankFields(blanks);
    if (blanks.length > 0) {
      setFeedback('blank');
      return;
    }

    const attempt = new AbortController();
    activeAttempt.current = attempt;
    setFeedback('checking');
    try {
      const result = await credentialCheck(credentials, attempt.signal);
      if (activeAttempt.current === attempt) {
        if (result.kind === 'blank') {
          setBlankFields(result.fields);
        }
        setFeedback(result.kind);
      }
    } catch {
      if (activeAttempt.current === attempt) {
        setFeedback('unavailable');
      }
    } finally {
      if (activeAttempt.current === attempt) {
        activeAttempt.current = null;
      }
    }
  }

  const themeLabel = dark ? 'Switch to light theme' : 'Switch to dark theme';
  const checking = feedback === 'checking';
  const accepted = feedback === 'accepted';
  const resultTone = accepted ? 'success' : 'error';

  return (
    <div className="site-shell">
      <a
        className="skip-link" href="#credential-check"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Skip to credential check
      </a>
      <header className="site-header">
        <span className="site-brand"><Icon name="terminal" /> Internal Test Login</span>
        <button
          className="theme-toggle" type="button" title={themeLabel}
          aria-label={themeLabel} aria-pressed={dark} onClick={() => setDark(!dark)}
        >
          <Icon name={dark ? 'sun' : 'moon'} />
        </button>
      </header>

      <main className="login-stage" id="credential-check" tabIndex={-1} ref={mainRef}>
        <div className="workbench">
          <div className="workbench-mark" aria-hidden="true"><Icon name="lock" /></div>
          <p className="environment-badge">Internal test environment</p>
          <h1>Test login</h1>
          <p className="intro">Enter the supplied test credentials to check whether they’re accepted.</p>

          <form className="credential-card" method="post" noValidate onSubmit={handleSubmit}
            aria-labelledby="credentials-title"
          >
            <h2 id="credentials-title">Test credentials</h2>
            <p className="required-note">Both fields are required.</p>
            <CredentialField
              name="email" value={credentials.email} invalid={blankFields.includes('email')}
              inputRef={emailRef} onChange={handleChange}
            />
            <CredentialField
              name="password" value={credentials.password} invalid={blankFields.includes('password')}
              inputRef={passwordRef} onChange={handleChange}
            />
            <button className="check-button" type="submit" disabled={checking}>
              {checking ? 'Checking…' : 'Check credentials'}
            </button>
            <div role="status" aria-atomic="true" className="credential-result">
              {feedback && (
                <p className={`result-message ${checking ? 'result-pending' : resultTone}`}>
                  <Icon name={checking ? 'pulse' : (accepted ? 'check' : 'alert')} />
                  {feedbackMessages[feedback]}
                </p>
              )}
            </div>
            <p className="check-note"><Icon name="info" /> This check does not sign you in.</p>
          </form>
        </div>
        <VerificationPanel />
      </main>

      <footer className="site-footer">
        <span>Internal Test Login</span>
        <span className="footer-note"><Icon name="shield" /> For internal testing only</span>
      </footer>
    </div>
  );
}
