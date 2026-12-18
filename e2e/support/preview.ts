import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const frontendURL = 'http://127.0.0.1:4173';
export const backendURL = 'http://127.0.0.1:8001';

type FoundationSeed = {
  checks: {
    id: string;
    path: string;
    expectedHeading?: string;
    expectedStatus?: number;
    expectedResponse?: { status: string };
  }[];
  scenarios: Record<string, string[]>;
};

export function loadFoundationCheck(facId: string) {
  const seedPath = resolve(__dirname, '../fixtures/feat-000-foundation.seed.json');
  const seed: FoundationSeed = JSON.parse(readFileSync(seedPath, 'utf8'));
  const records = seed.scenarios[facId];
  const check = seed.checks.find(({ id }) => records?.includes(id));
  if (records?.length !== 1 || !check) {
    throw new Error(`Expected one foundation check for ${facId}`);
  }
  return check;
}
