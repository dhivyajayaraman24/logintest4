import { expect, test } from '@playwright/test';
import { fields, fieldValue, loginCase, loginTags, loginUi, required } from '../../support/test-login';

const record = loginCase('FAC-001', 'theme-round-trip');
const ui = required(record.expectedUi, 'theme UI');
const [dark, light] = required(ui.appearances, 'theme appearances');
const [email, password] = required(ui.fields, 'theme field labels');
const feedback = required(ui.feedbackAfterEachChange, 'theme feedback');

test('The home page shows the form and preserves it across theme changes', loginTags('FAC-001'), async ({ page, request }) => {
  const login = loginUi(page);
  const appearance = page.locator(':root');
  let lightBackground: string;

  async function expectPreserved() {
    for (const field of fields) await expect(login.inputs[field]).toHaveValue(fieldValue(record, field));
    await expect(login.message(feedback)).toBeVisible();
  }

  await test.step('Given the test login site is available', async () => {
    const response = await request.get('/');
    expect(response.ok()).toBe(true);
    await response.dispose();
  });

  await test.step('When I open the home page', async () => {
    await page.goto('/');
  });

  await test.step('Then I see the heading "Test login", the Email field, the masked Password field and the "Check credentials" button', async () => {
    await expect(page.getByRole('heading', { name: required(ui.heading, 'heading'), exact: true })).toBeVisible();
    await expect(page.getByLabel(email, { exact: true })).toBeVisible();
    const passwordInput = page.getByLabel(password, { exact: true });
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(page.getByRole('button', { name: required(ui.submitLabel, 'submit label'), exact: true })).toBeVisible();
  });

  await test.step('And I see the explanation "This check does not sign you in."', async () => {
    await expect(login.message(required(ui.explanation, 'explanation'))).toBeVisible();
  });

  await test.step('And the page uses the light appearance', async () => {
    await expect(appearance).toHaveCSS('color-scheme', light);
    lightBackground = await appearance.evaluate((root) => getComputedStyle(root).backgroundColor);
  });

  await test.step('When I check the supplied test credentials, receive an accepted result and switch to the dark theme', async () => {
    for (const field of fields) await login.inputs[field].fill(fieldValue(record, field));
    await login.submit.click();
    await expect(login.message(feedback)).toBeVisible();
    await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
  });

  await test.step('Then the page uses the dark appearance without changing the entered values or accepted result', async () => {
    await expect(appearance).toHaveCSS('color-scheme', dark);
    await expect(appearance).not.toHaveCSS('background-color', lightBackground);
    await expectPreserved();
  });

  await test.step('When I switch back to the light theme', async () => {
    await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
  });

  await test.step('Then the light appearance returns without changing the entered values or accepted result', async () => {
    await expect(appearance).toHaveCSS('color-scheme', light);
    await expect(appearance).toHaveCSS('background-color', lightBackground);
    await expectPreserved();
  });
});
