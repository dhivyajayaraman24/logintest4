import { expect, test } from '@playwright/test';
import { accepted, credentialApi, establishAccepted, loginCase, loginTags, loginUi, required } from '../../support/test-login';

const record = loginCase('FAC-005', 'service-failure');
const ui = required(record.expectedUi, 'service failure UI');

test('A failed check after success allows a manual retry', loginTags('FAC-005'), async ({ page }) => {
  const login = loginUi(page);
  const documentNavigations: string[] = [];
  let initialURL: string;

  await test.step('Given I have received an accepted result for the supplied test credentials', async () => {
    await establishAccepted(page);
    initialURL = page.url();
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) documentNavigations.push(frame.url());
    });
  });

  await test.step('And the credential-check service cannot complete the next check', async () => {
    await page.route(new URL(credentialApi.path, initialURL).href, (route) => route.abort('failed'), { times: 1 });
  });

  await test.step('When I check the same credentials again', async () => {
    await login.submit.click();
  });

  await test.step('Then I see "Could not check credentials. Try again." on the same page without the previous accepted result', async () => {
    await expect(login.message(required(ui.feedbackAfterFailure, 'service failure feedback'))).toBeVisible();
    await expect(login.message(accepted)).toBeHidden();
    await expect(page).toHaveURL(initialURL);
    expect(documentNavigations).toEqual([]);
  });

  await test.step('When the service is available again and I manually select "Check credentials"', async () => {
    await login.submit.click();
  });

  await test.step('Then I see "Test credentials accepted." again on the same page', async () => {
    await expect(login.message(required(ui.feedbackAfterManualRetry, 'manual retry feedback'))).toBeVisible();
    await expect(page).toHaveURL(initialURL);
    expect(documentNavigations).toEqual([]);
  });
});
