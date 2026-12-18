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

Through approved ingress, verify same-origin page, assets and API, approved
health probe access, and the ARD's manual matching, nonmatching and blank
checks without navigation or application session creation. Local smoke checks
do not close the release blockers.
