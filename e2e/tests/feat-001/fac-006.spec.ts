import { expect, test, type APIResponse } from '@playwright/test';
import { backendURL } from '../../support/preview';
import { credentialApi, loginCase, loginTags, required, resolveInput } from '../../support/test-login';

const scenarios = [
  {
    id: 'match',
    title: 'The API returns a boolean match for the supplied test credentials',
    when: 'When I submit the supplied test credentials to the API',
    then: 'Then the response has HTTP status 200 and reports a match as boolean true',
  },
  {
    id: 'wrong-email',
    title: 'The API returns a boolean mismatch for a different email',
    when: 'When I submit a different nonblank email with the supplied test password to the API',
    then: 'Then the response has HTTP status 200 and reports a match as boolean false',
  },
  {
    id: 'wrong-password',
    title: 'The API returns the same boolean mismatch for a different password',
    when: 'When I submit the supplied test email with a different nonblank password to the API',
    then: 'Then the response has HTTP status 200 and reports a match as boolean false',
  },
  {
    id: 'blank-email',
    title: 'The API names only the empty email',
    when: 'When I submit an empty email and the supplied test password to the API',
    then: 'Then the response has HTTP status 400 with a blank-field error naming only email',
  },
  {
    id: 'blank-password',
    title: 'The API names only the empty password',
    when: 'When I submit the supplied test email and an empty password to the API',
    then: 'Then the response has HTTP status 400 with a blank-field error naming only password',
  },
  {
    id: 'blank-both',
    title: 'The API names both fields when both are empty',
    when: 'When I submit both fields empty to the API',
    then: 'Then the response has HTTP status 400 with a blank-field error naming email and password',
  },
  {
    id: 'whitespace-only',
    title: 'The API treats whitespace-only values as blank',
    when: 'When I submit only whitespace in both fields to the API',
    then: 'Then the response has HTTP status 400 with a blank-field error naming email and password',
  },
  {
    id: 'missing-field',
    title: 'The API names the omitted field',
    when: 'When I submit the supplied test email without a password field to the API',
    then: 'Then the response has HTTP status 400 with a blank-field error naming only password',
  },
  {
    id: 'malformed-json',
    title: 'The API rejects malformed JSON with a generic error',
    when: 'When I send malformed JSON to the API',
    then: 'Then the response has HTTP status 400 with a generic invalid-request error rather than a blank-field error',
  },
  {
    id: 'wrong-type',
    title: 'The API rejects a numeric password with the same generic error',
    when: 'When I submit the supplied test email and a number instead of password text to the API',
    then: 'Then the response has HTTP status 400 with a generic invalid-request error rather than a blank-field error',
  },
];

for (const scenario of scenarios) {
  const record = loginCase('FAC-006', scenario.id);
  const expected = required(record.expectedApi, `${scenario.id} API response`);

  test(scenario.title, loginTags('FAC-006'), async ({ request }) => {
    let endpoint: URL;
    let response: APIResponse;

    await test.step('Given I am authorized to call the credential-check API', async () => {
      endpoint = new URL(credentialApi.path, backendURL);
    });

    await test.step(scenario.when, async () => {
      response = await request.fetch(endpoint.href, {
        method: credentialApi.method,
        headers: { 'Content-Type': credentialApi.contentType },
        data: record.rawBody === undefined ? resolveInput(record) : Buffer.from(record.rawBody, 'utf8'),
        maxRedirects: 0,
      });
    });

    await test.step(scenario.then, async () => {
      expect(response.status()).toBe(expected.status);
      const body = await response.json();
      if ('fields' in expected.body) {
        expect(body).toEqual({ code: expected.body.code, fields: expect.arrayContaining(expected.body.fields) });
        expect(body.fields).toHaveLength(expected.body.fields.length);
      } else {
        expect(body).toEqual(expected.body);
      }
    });
  });
}
