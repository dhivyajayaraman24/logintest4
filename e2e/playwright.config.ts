import { defineConfig, devices } from '@playwright/test';
import { testLoginRuntime } from './support/test-login';
import { backendURL, frontendURL } from './support/preview';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: frontendURL,
    headless: true,
    trace: 'on',
    screenshot: 'on',
    video: 'on',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: '([ -x node_modules/.bin/vite ] || npm ci) && npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      cwd: '../frontend',
      env: { BACKEND_PROXY_TARGET: backendURL },
      url: frontendURL,
      reuseExistingServer: false,
      timeout: 180000,
    },
    {
      command: '([ -f ../e2e/.tmp/backend-venv/.installed ] || (python3 -m venv ../e2e/.tmp/backend-venv && ../e2e/.tmp/backend-venv/bin/python -m pip install -r requirements.txt && touch ../e2e/.tmp/backend-venv/.installed)) && ../e2e/.tmp/backend-venv/bin/python -m uvicorn api.main:app --host 127.0.0.1 --port 8001',
      cwd: '../backend',
      env: testLoginRuntime,
      url: `${backendURL}/api/health`,
      reuseExistingServer: false,
      timeout: 180000,
    },
  ],
});
