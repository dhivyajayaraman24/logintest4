import { expect, test } from '@playwright/test';
import { accepted, establishAccepted, fieldValue, loginCase, loginTags, loginUi, required, type Field } from '../../support/test-login';

const scenarios = [
  {
    id: 'wrong-email',
    field: 'email',
    title: 'Changing only the email replaces success with a generic mismatch',
    when: 'When I replace only the email with a different nonblank email and check the credentials',
  },
  {
    id: 'wrong-password',
    field: 'password',
    title: 'Changing only the password replaces success with a generic mismatch',
    when: 'When I replace only the password with a different nonblank password and check the credentials',
  },
] satisfies { id: string; field: Field; title: string; when: string }[];

for (const scenario of scenarios) {
  const record = loginCase('FAC-003', scenario.id);
  const ui = required(record.expectedUi, `${scenario.id} UI`);

  test(scenario.title, loginTags('FAC-003'), async ({ page }) => {
    const login = loginUi(page);

    await test.step('Given I have received an accepted result for the supplied test credentials', async () => {
      await establishAccepted(page);
    });

    await test.step(scenario.when, async () => {
      await login.inputs[scenario.field].fill(fieldValue(record, scenario.field));
      await login.submit.click();
    });

    await test.step('Then "Test credentials not accepted. Check both fields and try again." replaces the accepted result', async () => {
      await expect(login.message(required(ui.feedback, 'mismatch feedback'))).toBeVisible();
      await expect(login.message(accepted)).toBeHidden();
    });

    await test.step('And neither field is singled out as incorrect', async () => {
      await login.expectFieldFeedback(required(ui.fieldFeedback, 'mismatch field feedback'));
    });
  });
}
