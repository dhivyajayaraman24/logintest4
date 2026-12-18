export default async function credentialCheck(credentials, signal) {
  const response = await globalThis.fetch('/api/credential-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    signal,
  });

  if (!response.redirected && (response.status === 200 || response.status === 400)) {
    const result = await response.json();
    if (result && typeof result === 'object' && !Array.isArray(result)) {
      const keys = Object.keys(result);
      if (
        response.status === 200 && keys.length === 1 && Object.hasOwn(result, 'matched')
        && typeof result.matched === 'boolean'
      ) {
        return { kind: result.matched ? 'accepted' : 'mismatch' };
      }

      const { code, fields } = result;
      if (
        response.status === 400 && keys.length === 2 && Object.hasOwn(result, 'code')
        && Object.hasOwn(result, 'fields') && code === 'BLANK_FIELDS'
        && Array.isArray(fields) && fields.length > 0
        && fields.every((field) => field === 'email' || field === 'password')
        && new Set(fields).size === fields.length
      ) {
        return { kind: 'blank', fields };
      }
    }
  }

  throw new Error('Credential check unavailable');
}
