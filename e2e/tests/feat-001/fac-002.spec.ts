import { expect, test, type Request } from '@playwright/test';
import { loginCase, loginTags, loginUi, required } from '../../support/test-login';

const record = loginCase('FAC-002', 'match');
const ui = required(record.expectedUi, 'match UI');
const check = required(ui.request, 'match request');

test('The supplied test credentials are accepted without signing in', loginTags('FAC-002'), async ({ page, context }) => {
  const login = loginUi(page);
  const documentNavigations: string[] = [];
  const submissions: Request[] = [];
  const readStorage = () => page.evaluate(() => ({
    local: Object.entries(localStorage),
    session: Object.entries(sessionStorage),
  }));
  let initialURL: string;
  let cookies: Awaited<ReturnType<typeof context.cookies>>;
  let storage: Awaited<ReturnType<typeof readStorage>>;

  await test.step('Given I am on the home page with the supplied test credentials entered', async () => {
    await login.openWithCredentials(record);
    initialURL = page.url();
    cookies = await context.cookies(initialURL);
    storage = await readStorage();
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) documentNavigations.push(frame.url());
    });
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === check.path) submissions.push(request);
    });
  });

  await test.step('When I select "Check credentials"', async () => {
    await login.submit.click();
  });

  await test.step('Then the page sends a POST to /api/credential-check on its own origin', async () => {
    await expect.poll(() => submissions.map((request) => `${request.method()} ${request.url()}`))
      .toContain(`${check.method} ${new URL(check.path, initialURL).href}`);
  });

  await test.step('And I see "Test credentials accepted." on the same page without navigating or signing in', async () => {
    await expect(login.message(required(ui.feedback, 'match feedback'))).toBeVisible();
    await expect(page).toHaveURL(initialURL);
    expect(await context.cookies(initialURL)).toEqual(cookies);
    expect(await readStorage()).toEqual(storage);
    expect(documentNavigations).toEqual([]);
  });
});
