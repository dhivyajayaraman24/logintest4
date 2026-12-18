import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import TestLogin from './TestLogin.jsx';

const sample = { email: ' \u00a0not-an-email ', password: ' Sample value ' };
let container;
let root;
let originalFetch;
let originalActEnvironment;

function response(status, body, redirected = false) {
  return { status, redirected, json: async () => body };
}

function field(name) {
  return container.querySelector(`[name="${name}"]`);
}

function edit(name, value) {
  const input = field(name);
  const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  act(() => {
    set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function fillFields() {
  edit('email', sample.email);
  edit('password', sample.password);
}

function submit() {
  const event = new Event('submit', { bubbles: true, cancelable: true });
  container.querySelector('form').dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
}

function statusRegion() {
  return container.querySelector('[role="status"]');
}

function submitButton() {
  return container.querySelector('button[type="submit"]');
}

beforeEach(() => {
  originalFetch = globalThis.fetch;
  originalActEnvironment = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.fetch = jest.fn();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<StrictMode><TestLogin /></StrictMode>));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
  globalThis.IS_REACT_ACT_ENVIRONMENT = originalActEnvironment;
});

/** FEAT-001, TASK-002, AC-002: verifies landmarks, skip focus and a reversible theme. */
/** FEAT-001, TASK-004, AC-005: toggling the theme preserves both inputs and feedback. */
test('renders one screen and toggles theme without resetting inputs or feedback', async () => {
  expect(container.querySelector('header').textContent).toContain('Internal Test Login');
  expect(container.querySelector('main h1').textContent).toBe('Test login');
  expect(container.querySelectorAll('form')).toHaveLength(1);
  expect(container.querySelector('aside').textContent).toContain('A check, not a sign-in');
  expect(container.querySelector('footer').textContent).toContain('For internal testing only');
  expect(statusRegion().textContent).toBe('');
  expect(statusRegion().getAttribute('aria-atomic')).toBe('true');

  container.querySelector('.skip-link').click();
  expect(document.activeElement).toBe(container.querySelector('main'));
  fillFields();
  globalThis.fetch.mockResolvedValueOnce(response(200, { matched: true }));
  await act(async () => submit());

  const toggle = container.querySelector('header button');
  expect(toggle.getAttribute('aria-label')).toBe('Switch to dark theme');
  expect(document.documentElement.dataset.theme).toBe('light');
  act(() => toggle.click());
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  expect(toggle.getAttribute('aria-label')).toBe('Switch to light theme');
  expect(toggle.title).toBe('Switch to light theme');
  expect(field('email').value).toBe(sample.email);
  expect(field('password').value).toBe(sample.password);
  expect(statusRegion().textContent).toBe('Test credentials accepted.');
  act(() => toggle.click());
  expect(document.documentElement.dataset.theme).toBe('light');
});

/** FEAT-001, TASK-002, AC-003: verifies blank handling, field associations and focus. */
test('marks every blank field without sending a request', () => {
  edit('email', ' \u00a0\uFEFF');
  const liveRegion = statusRegion();
  act(() => submit());

  expect(globalThis.fetch).not.toHaveBeenCalled();
  expect(statusRegion()).toBe(liveRegion);
  expect(liveRegion.textContent).toBe('Fill in the required fields and try again.');
  expect(field('password').type).toBe('password');
  expect(field('email').getAttribute('inputmode')).toBe('email');
  expect(document.activeElement).toBe(field('email'));
  expect(field('email').getAttribute('aria-invalid')).toBe('true');
  expect(field('password').getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(field('email').getAttribute('aria-describedby')).textContent)
    .toBe('Enter an email address.');
  expect(document.getElementById(field('password').getAttribute('aria-describedby')).textContent)
    .toBe('Enter a password.');

  edit('email', sample.email);
  expect(liveRegion.textContent).toBe('');
  expect(field('email').hasAttribute('aria-invalid')).toBe(false);
  act(() => submit());
  expect(document.activeElement).toBe(field('password'));
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

/** FEAT-001, TASK-002, AC-003: verifies exact submission and replacement of prior success. */
/** FEAT-001, TASK-004, AC-005: verifies the relative POST and same-page verdict transitions. */
test('posts verbatim input and replaces success on mismatch or an interrupted request', async () => {
  fillFields();
  const originalUrl = window.location.href;
  globalThis.fetch
    .mockResolvedValueOnce(response(200, { matched: true }))
    .mockResolvedValueOnce(response(200, { matched: false }))
    .mockResolvedValueOnce(response(200, { matched: true }))
    .mockRejectedValueOnce(new Error('Network interrupted'));

  await act(async () => submit());
  expect(globalThis.fetch).toHaveBeenCalledWith('/api/credential-check', expect.objectContaining({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sample),
    redirect: 'error',
    credentials: 'same-origin',
    cache: 'no-store',
  }));
  expect(statusRegion().textContent).toBe('Test credentials accepted.');
  edit('email', 'different@example.test');
  expect(statusRegion().textContent).toBe('');
  await act(async () => submit());
  expect(statusRegion().textContent)
    .toBe('Test credentials not accepted. Check both fields and try again.');
  await act(async () => submit());
  expect(statusRegion().textContent).toBe('Test credentials accepted.');
  await act(async () => submit());
  expect(statusRegion().textContent).toBe('Could not check credentials. Try again.');
  expect(submitButton().disabled).toBe(false);
  expect(globalThis.fetch).toHaveBeenCalledTimes(4);
  expect(window.location.href).toBe(originalUrl);
});

/** FEAT-001, TASK-004, AC-005: blanks replace success locally and focus the first blank. */
test.each([
  [['email'], 'email'],
  [['password'], 'password'],
  [['email', 'password'], 'email'],
])('replaces success when fields %j become blank', async (blanks, firstBlank) => {
  fillFields();
  globalThis.fetch.mockResolvedValueOnce(response(200, { matched: true }));
  await act(async () => submit());
  expect(statusRegion().textContent).toBe('Test credentials accepted.');

  blanks.forEach((name) => edit(name, '\u00a0\uFEFF'));
  expect(statusRegion().textContent).toBe('');
  act(() => submit());

  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(statusRegion().textContent).toBe('Fill in the required fields and try again.');
  expect(document.activeElement).toBe(field(firstBlank));
  expect(field('email').hasAttribute('aria-invalid')).toBe(blanks.includes('email'));
  expect(field('password').hasAttribute('aria-invalid')).toBe(blanks.includes('password'));
});

/** FEAT-001, TASK-002, AC-003: verifies duplicate blocking and stale-response invalidation. */
/** FEAT-001, TASK-004, AC-005: a late response cannot overwrite a newer mismatch. */
test('ignores an old success after an edit and a new mismatch', async () => {
  fillFields();
  let resolveOld;
  globalThis.fetch
    .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
    .mockResolvedValueOnce(response(200, { matched: false }));

  act(() => submit());
  expect(submitButton().disabled).toBe(true);
  expect(statusRegion().textContent).toBe('Checking credentials…');
  act(() => submit());
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);

  edit('email', 'changed');
  expect(globalThis.fetch.mock.calls[0][1].signal.aborted).toBe(true);
  expect(statusRegion().textContent).toBe('');
  await act(async () => submit());
  await act(async () => resolveOld(response(200, { matched: true })));
  expect(statusRegion().textContent)
    .toBe('Test credentials not accepted. Check both fields and try again.');
});

/** FEAT-001, TASK-002, AC-003: verifies server blank reports use the same field and focus UI. */
/** FEAT-001, TASK-004, AC-005: a valid API blank response renders safe field feedback. */
test('uses valid server blank-field reports as field errors', async () => {
  fillFields();
  globalThis.fetch.mockResolvedValueOnce(response(400, { code: 'BLANK_FIELDS', fields: ['password'] }));
  await act(async () => submit());

  expect(statusRegion().textContent).toBe('Fill in the required fields and try again.');
  expect(field('email').hasAttribute('aria-invalid')).toBe(false);
  expect(field('password').getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(field('password'));
});

/** FEAT-001, TASK-002, AC-003: verifies malformed, redirected and unexpected replies fail closed. */
/** FEAT-001, TASK-004, AC-005: missing or invalid verdicts and failed requests render safely. */
test('shows a retryable service error for unexpected responses', async () => {
  fillFields();
  const invalidReplies = [
    response(200, { matched: sample.email }),
    response(200, { matched: null }),
    response(200, {}),
    response(200, null),
    response(200, { matched: true, email: sample.email }),
    response(200, { matched: true }, true),
    response(201, { matched: true }),
    response(400, { code: 'BLANK_FIELDS', fields: ['unexpected'] }),
    response(503, { detail: sample.email }),
    { status: 200, json: async () => { throw new SyntaxError(sample.email); } },
  ];
  for (const reply of invalidReplies) {
    globalThis.fetch.mockResolvedValueOnce(reply);
    await act(async () => submit());
    expect(statusRegion().textContent).toBe('Could not check credentials. Try again.');
    expect(submitButton().disabled).toBe(false);
  }
  expect(globalThis.fetch).toHaveBeenCalledTimes(invalidReplies.length);
});
