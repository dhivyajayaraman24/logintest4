const icons = {
  terminal: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m7 9 3 3-3 3m6 0h4" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></>,
  moon: <path d="M20 15.3A8.5 8.5 0 0 1 8.7 4 8.5 8.5 0 1 0 20 15.3Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>,
  pulse: <path d="M2 12h5l3-7 4 14 3-7h5" />,
  shield: <path d="M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5m0 3h.01" /></>,
};

export function Icon({ name }) {
  return (
    <svg
      aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}

export default function VerificationPanel() {
  return (
    <aside className="verification-panel" aria-labelledby="verification-heading">
      <p className="verification-label"><Icon name="pulse" /> Credential verification</p>
      <div className="verification-art" aria-hidden="true">
        <svg viewBox="0 0 300 172" focusable="false" fill="none">
          <g stroke="currentColor" opacity=".55">
            <path d="M27 47h43l18 18h20m-83 52h41l22-22h20m84-30h20l18-18h43m-81 48h20l22 22h41M150 24V8m0 137v19" />
            <circle cx="24" cy="47" r="3" /><circle cx="22" cy="117" r="3" />
            <circle cx="276" cy="47" r="3" /><circle cx="278" cy="117" r="3" />
            <circle cx="150" cy="86" r="60" strokeDasharray="3 6" />
          </g>
          <path
            d="M150 43c13 8 24 11 37 13v27c0 22-15 36-37 47-22-11-37-25-37-47V56c13-2 24-5 37-13Z"
            fill="#213665" stroke="currentColor" strokeWidth="2"
          />
          <path d="m134 86 11 11 22-23" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="verification-copy">
        <h2 id="verification-heading">A check, not a sign-in</h2>
        <p>The result appears here on the same page. No signed-in session is created.</p>
      </div>
    </aside>
  );
}
