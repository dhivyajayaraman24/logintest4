import { expect, test, type APIResponse } from '@playwright/test';
import { backendURL, loadFoundationCheck } from '../../support/preview';

const { path, expectedStatus, expectedResponse } = loadFoundationCheck('FAC-002');
const endpoint = new URL(path, backendURL).href;
if (expectedStatus === undefined || expectedResponse === undefined) {
  throw new Error('FAC-002 seed is missing the expected health response');
}

test('The preview backend reports that it is healthy', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ request }) => {
  let response: APIResponse;

  await test.step('Given the preview backend is running', async () => {
    await (await request.get(endpoint, { maxRedirects: 0 })).dispose();
  });

  await test.step('When I request the backend health endpoint', async () => {
    response = await request.get(endpoint, { maxRedirects: 0 });
  });

  await test.step('Then the response has HTTP status 200', async () => {
    expect(response.status()).toBe(expectedStatus);
  });

  await test.step('And the JSON response has a status of "ok"', async () => {
    expect(await response.json()).toHaveProperty('status', expectedResponse.status);
  });
});
