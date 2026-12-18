import { expect, test } from '@playwright/test';
import { accepted, credentialApi, establishAccepted, fieldValue, loginCase, loginTags, loginUi, required, type Field } from '../../support/test-login';

const scenarios = [
  {
    id: 'blank-email',
    fields: ['email'],
    title: 'An empty email receives feedback without a credential check',
    when: 'When I clear only the email and select "Check credentials"',
    then: 'Then the accepted result is gone and only Email shows required-field feedback',
    and: 'And focus moves to Email and no credential-check request is sent for this submission',
  },
  {
    id: 'blank-password',
    fields: ['password'],
    title: 'An empty password receives feedback without a credential check',
    when: 'When I clear only the password and select "Check credentials"',
    then: 'Then the accepted result is gone and only Password shows required-field feedback',
    and: 'And focus moves to Password and no credential-check request is sent for this submission',
  },
  {
    id: 'blank-both',
    fields: ['email', 'password'],
    title: 'Both empty fields receive feedback without a credential check',
    when: 'When I clear both fields and select "Check credentials"',
    then: 'Then the accepted result is gone and both fields show required-field feedback',
    and: 'And focus moves to Email, the first blank field, and no credential-check request is sent for this submission',
  },
  {
    id: 'whitespace-only',
    fields: ['email', 'password'],
    title: 'Whitespace-only values count as blank without a credential check',
    when: 'When I replace both field values with only whitespace and select "Check credentials"',
    then: 'Then the accepted result is gone and both fields show required-field feedback',
    and: 'And focus moves to Email, the first blank field, and no credential-check request is sent for this submission',
  },
] satisfies { id: string; fields: Field[]; title: string; when: string; then: string; and: string }[];

for (const scenario of scenarios) {
  const record = loginCase('FAC-004', scenario.id);
  const ui = required(record.expectedUi, `${scenario.id} UI`);

  test(scenario.title, loginTags('FAC-004'), async ({ page }) => {
    const login = loginUi(page);
    const checkRequests: string[] = [];

    await test.step('Given I have received an accepted result for the supplied test credentials', async () => {
      await establishAccepted(page);
    });

    await test.step(scenario.when, async () => {
      page.on('request', (request) => {
        if (new URL(request.url()).pathname === credentialApi.path) {
          checkRequests.push(`${request.method()} ${request.url()}`);
        }
      });
      for (const field of scenario.fields) await login.inputs[field].fill(fieldValue(record, field));
      await login.submit.click();
    });

    await test.step(scenario.then, async () => {
      await expect(login.message(required(ui.feedback, 'blank submission feedback'))).toBeVisible();
      await expect(login.message(accepted)).toBeHidden();
      await login.expectFieldFeedback(required(ui.fieldFeedback, 'blank field feedback'));
    });

    await test.step(scenario.and, async () => {
      await expect(login.inputs[required(ui.focusedField, 'focused field')]).toBeFocused();
      expect(checkRequests).toEqual([]);
    });
  });
}
