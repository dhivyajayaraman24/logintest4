# Internal-test artifact (FEAT-001)

This is an internal-test-only build recipe, not a production release path or
evidence of deployment. No platform or release workflow is defined in this
repository. Do not publish or deploy until the release blockers are closed.

## Build and package

Start from a clean checkout with no local `.env*` files or runtime secrets in
the build job. Use an approved runner compatible with the target OS, CPU and
Python version. From the repository root, run in Bash:

```bash
set -euo pipefail
(cd frontend && npm ci && npm run build)
mkdir -p deploy/internal-test/build
stage=$(mktemp -d deploy/internal-test/build/stage.XXXXXXXX)
install -d "$stage/backend/api" "$stage/frontend/dist"
install -m 0644 backend/api/{__init__,main,site,runtime_config,credential_check}.py \
  "$stage/backend/api/"
install -m 0644 backend/requirements.txt "$stage/backend/"
python -m pip install --no-compile --target "$stage/backend/vendor" \
  -r backend/requirements.txt
cp -R frontend/dist/. "$stage/frontend/dist/"
test -s "$stage/frontend/dist/index.html"
test -d "$stage/frontend/dist/assets"
tar -C "$stage" -czf deploy/internal-test/build/internal-test.tar.gz backend frontend
```

The archive contains FastAPI application modules, their requirements and
installed dependencies, and only the built site under `frontend/dist/`. Do
not copy frontend source, `node_modules`, the preview manifest, prototype,
fixtures, tests, environment files, private keys or runtime secrets. Inspect
the archive and bundle before publishing to an approved internal destination.

## Runtime and ingress

- From the extracted `backend/`, start the private listener with:

  ```bash
  PYTHONPATH=vendor python -m uvicorn api.main:app --no-access-log \
    --host "$INTERNAL_BIND_ADDRESS" --port "$INTERNAL_TLS_PORT" \
    --ssl-certfile "$INTERNAL_TLS_CERT_FILE" --ssl-keyfile "$INTERNAL_TLS_KEY_FILE"
  ```

  These listener and certificate variables are placeholders for approved
  platform bindings. Mount TLS materials at runtime. Leave preview docs off.
- Use HTTPS from browser to ingress and verified TLS from ingress to FastAPI.
  Verify the upstream certificate and service name. Network policy must admit
  only ingress and authorized platform health probes on the private listener;
  do not expose a directly reachable backend.
- Require existing platform sign-in and approved tester-group membership
  across the entire browser-facing origin, including `/`, `/assets/*`,
  `/api/credential-check` and `/api/health`. Use an approved private health
  probe for `GET /api/health`, not a public authorization exception. The
  submitted pair never changes platform identity or privileges.
- Inject `TEST_LOGIN_EXPECTED_EMAIL` and `TEST_LOGIN_EXPECTED_PASSWORD` only
  from the encrypted platform secret store at runtime. Separately inject
  `TEST_LOGIN_ENVIRONMENT=internal-test` from trusted runtime configuration,
  never from request data. Do not bake runtime values into source or artifacts.
- Use only existing service-health telemetry, health alerts where configured,
  and platform access-control auditing. Disable request/response body and
  result capture in app, ingress and platform logs, spans, exception reporting
  and metrics. Do not log query strings, cache check responses, log submission
  events or emit outcome counters. Access audits carry authorization data only.

In split BuildIQ preview, keep the existing manifest and Vite API proxy. Vite
serves the page and FastAPI serves the API even without `frontend/dist/`.
Inject isolated values in the backend runner environment; the startup guard
still applies.

## Release blockers

| Blocker | Required evidence before release |
| --- | --- |
| ARC-OQ-001 | Identify the platform service owner, tester group and origin, ingress policy, trusted certificates for both TLS hops, and private listener/network policy. Show signed-out and nonmember requests are denied for the page, assets and API, and direct backend access fails. |
| ARC-OQ-002 | Confirm actual pair and marker bindings, separate injection, and secret-store encryption at rest. Verify the deployed guard rejects missing or invalid configuration and that artifacts and telemetry contain no credentials or results. |
| ARC-OQ-003 | Confirm source roots and the internal build/publish job and destination. Identify the actual production contexts, workflows, artifacts/images and promotion routes. Confirm production inputs and final outputs exclude this feature's app code, routes, assets, prototype, configuration, fixtures and archive. Do not attach this recipe or archive to a production job. |
| ARC-OQ-004 | Confirm classifications and comparison rules. Pending confirmation, expected and submitted values are Restricted and results are Internal. ECMAScript-trimmable whitespace alone counts as blank; otherwise comparison is exact, case-sensitive and untrimmed. |

## Required BuildIQ gates

Require passing BuildIQ results for the release revision: frontend and backend
lint, build, contract and UI regression tests, required coverage, and
vulnerability checks at BuildIQ's configured blocking severity. Jest and pytest
use isolated synthetic inputs, never the deployed pair. Passing these checks
does not count as evidence for the deployed gates below.

## Deployed access and data-handling gates

- Through approved ingress, confirm a signed-in tester can load `/`, its actual
  built `/assets/*`, and use `POST /api/credential-check` on the same origin.
  Confirm both an anonymous client and a signed-in non-tester are blocked by
  ingress for each, including direct requests to concrete asset URLs and to the
  API. Confirm the approved private health probe still works.
- Verify network policy and reachability from outside the approved ingress path:
  there must be no alternate public route, host, port, or directly reachable
  backend listener. Verify browser-to-ingress HTTPS and certificate-validated
  ingress-to-FastAPI TLS independently; browser HTTPS alone is insufficient.
- Inspect the actual shipped HTML, JS, CSS, source maps (if any), and extracted
  internal package. Confirm there are no expected values, embedded comparison
  data, prototypes, test fixtures, environment files, or other secret material.
  During the deployed check, confirm API responses contain only the prescribed
  verdict or safe error fields, with `Cache-Control: no-store`, no application
  `Set-Cookie` or redirect, and no credentials in URLs or browser storage.
- Inspect actual app and platform telemetry for the verification window,
  including ingress and application logs, traces, exception reporting and
  metrics. Verify there are no expected or submitted values, request/response
  bodies, retained attempt records, outcome fields or outcome counters. Do not
  export raw telemetry or capture request bodies as evidence.
- Inspect the actual production build inputs, workflows and promotion rules,
  plus final production bundles, images or archives and route manifests. Verify
  both the test page (including assets) and the credential-check route/code are
  excluded. A startup guard failure, absent secret or inaccessible URL alone is
  not evidence that neither ships to production.

## Manual tester gate

After authorized access, use the exact pair specified by PRD-FR-001 from the
platform-approved internal test configuration. Confirm success, then change
only the email and confirm a mismatch. Restore the exact email, change only
the password, and confirm a mismatch. Re-establish success before each blank
check: blank email only, blank password only, and both blank. Confirm each
blank input is flagged, the first blank receives focus, and no request is sent
for a blank submission. Confirm the URL stays unchanged throughout, edits and
subsequent results clear stale success, and no new application session is
created or existing platform identity changed.

Store only safe release sign-off (revision, approver, gate status and approved
evidence references), never values, per-attempt outcomes, raw telemetry, or
screenshots containing inputs. Do not release until ARC-OQ-001 through ARC-OQ-004
are resolved and the BuildIQ, deployed verification, and manual gates pass.
