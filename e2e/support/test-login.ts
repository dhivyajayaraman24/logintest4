import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';

export const testLoginRuntime = {
  TEST_LOGIN_ENVIRONMENT: 'internal-test',
  TEST_LOGIN_EXPECTED_EMAIL: 'playwright-login@example.test',
  TEST_LOGIN_EXPECTED_PASSWORD: 'synthetic-playwright-password',
};

export const fields = ['email', 'password'] as const;
export type Field = typeof fields[number];
type RuntimeKey = keyof typeof testLoginRuntime;
type RuntimeRef = { runtimeRef: string } & (
  { operation?: never } | { operation: 'append'; suffix: string }
);
type SeedCase = {
  id: string;
  input?: Partial<Record<Field, string | number | RuntimeRef>>;
  rawBody?: string;
  expectedUi?: {
    heading?: string;
    fields?: [string, string];
    submitLabel?: string;
    explanation?: string;
    appearances?: string[];
    feedback?: string;
    feedbackAfterEachChange?: string;
    fieldFeedback?: Partial<Record<Field, string>>;
    focusedField?: Field;
    request?: { method: string; path: string };
    feedbackAfterFailure?: string;
    feedbackAfterManualRetry?: string;
  };
  expectedApi?: {
    status: number;
    body: { matched: boolean } | { code: 'BLANK_FIELDS'; fields: Field[] } | { code: 'INVALID_REQUEST' };
  };
};

const seed: {
  runtimeData: { references: Record<string, RuntimeKey> };
  api: { method: string; path: string; contentType: string };
  cases: SeedCase[];
  scenarios: Record<string, string[]>;
} = JSON.parse(readFileSync(resolve(__dirname, '../fixtures/feat-001-test-login-page.seed.json'), 'utf8'));

export const credentialApi = seed.api;
export const loginTags = (facId: string) => ({ tag: ['@FEAT-001', `@${facId}`] });

export function required<T>(value: T | undefined, label: string): T {
  if (value === undefined) throw new Error(`Missing login seed value: ${label}`);
  return value;
}

export function loginCase(facId: string, caseId: string) {
  if (!seed.scenarios[facId]?.includes(caseId)) {
    throw new Error(`Login seed case ${caseId} is not mapped to ${facId}`);
  }
  return required(seed.cases.find(({ id }) => id === caseId), caseId);
}

export function resolveInput(record: SeedCase) {
  return Object.fromEntries(Object.entries(required(record.input, `${record.id} input`)).map(([field, value]) => {
    if (typeof value !== 'object') return [field, value];
    const binding = required(seed.runtimeData.references[value.runtimeRef], value.runtimeRef);
    const base = required(testLoginRuntime[binding], binding);
    return [field, value.operation === 'append' ? base + value.suffix : base];
  }));
}

export function fieldValue(record: SeedCase, field: Field) {
  const value = resolveInput(record)[field];
  if (typeof value !== 'string') throw new Error(`Expected text for ${record.id} ${field}`);
  return value;
}

const match = loginCase('FAC-002', 'match');
const requiredFields = loginCase('FAC-004', 'blank-both');
export const accepted = required(match.expectedUi?.feedback, 'accepted feedback');

export function loginUi(page: Page) {
  const inputs = {
    email: page.getByLabel('Email', { exact: true }),
    password: page.getByLabel('Password', { exact: true }),
  };
  const submit = page.getByRole('button', { name: 'Check credentials', exact: true });

  return {
    inputs,
    submit,
    message: (text: string) => page.getByText(text, { exact: true }),
    async openWithCredentials(record = match) {
      await page.goto('/');
      for (const field of fields) await inputs[field].fill(fieldValue(record, field));
    },
    async expectFieldFeedback(expected: Partial<Record<Field, string>>) {
      for (const field of fields) {
        const text = expected[field];
        if (text !== undefined) {
          await expect(inputs[field]).toHaveAccessibleDescription(text);
          await expect(page.getByText(text, { exact: true })).toBeVisible();
        } else {
          await expect(inputs[field]).not.toHaveAttribute('aria-invalid', 'true');
          await expect(page.getByText(required(requiredFields.expectedUi?.fieldFeedback?.[field], field), {
            exact: true,
          })).toBeHidden();
        }
      }
    },
  };
}

export async function establishAccepted(page: Page) {
  const login = loginUi(page);
  await login.openWithCredentials();
  await login.submit.click();
  await expect(login.message(accepted)).toBeVisible();
}
