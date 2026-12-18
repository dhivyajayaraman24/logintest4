import { expect, test } from '@playwright/test';
import { loadFoundationCheck } from '../../support/preview';

const { path, expectedHeading } = loadFoundationCheck('FAC-001');
if (expectedHeading === undefined) {
  throw new Error('FAC-001 seed is missing the expected heading');
}

test('The preview opens without a credential form', { tag: ['@FEAT-000', '@FAC-001'] }, async ({ page, request }) => {
  await test.step('Given the frontend preview is running', async () => {
    await (await request.get(path)).dispose();
  });

  await test.step('When I open the preview home page', async () => {
    await page.goto(path);
  });

  await test.step('Then I see the heading "Internal Test Login"', async () => {
    await expect(page.getByRole('heading', { name: expectedHeading, exact: true })).toBeVisible();
  });

  await test.step('And I do not see a credential form', async () => {
    const signInNames = /credentials?|log\s*in|sign\s*in/i;
    const signInForms = page.locator('form').or(page.getByRole('form'))
      .filter({ has: page.getByRole('button', { name: signInNames }) })
      .filter({ has: page.getByRole('textbox', { name: /user\s*name|e-?mail/i }) });
    const credentialUI = page.getByRole('form', { name: signInNames })
      .or(page.getByLabel(/password/i))
      .or(page.locator('input[type="password"]'))
      .or(signInForms);

    await expect(credentialUI.filter({ visible: true })).toHaveCount(0);
  });
});
