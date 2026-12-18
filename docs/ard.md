# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** Internal Test Login Page
- **Version:** 1.0

---

## 1. Architecture Summary

Deploy a standalone React and FastAPI app as one artifact on the company’s existing internal test platform. The platform signs in and authorizes internal testers before they can reach either the page or the API. FastAPI serves the React page and checks the submitted pair against test credentials injected at runtime. The page shows the result in place. The credential check creates no application session, grants no access, and stores no submissions. The artifact is excluded from production release inputs, and FastAPI refuses to start unless trusted platform configuration identifies the environment as internal test.

## 2. Architecture Drivers

- PRD-FR-001 — Accept only the supplied test pair, flag blank fields, and show success or a generic mismatch on the same page without creating a signed-in session.
- PRD-NFR-001 — Make the page and check available only in the internal test environment; verify that neither ships to production.
- CON-001 — Release only to the internal test environment, after a tester manually confirms that the supplied pair succeeds and an incorrect pair does not.

## 3. Architecture Principles

1. Keep the test credential check separate from platform sign-in and authorization.
2. Minimize credential exposure: validate on the server, retain no submissions, and fail closed when required configuration is missing.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- **Internal tester** — Signs in through the existing platform, opens the test page, and submits the test pair to verify the result.
- **Internal test platform** — Hosts the artifact, controls ingress, injects runtime configuration, and provides existing health monitoring and access auditing.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | Internal test platform ingress and identity services | Enforce existing sign-in and tester-group membership on both routes; forward traffic to FastAPI | HTTPS browser ingress; TLS upstream | Internal test platform team (assumption; ARC-OQ-001) |
| EXT-002 | Internal test platform secret and environment configuration | Supply the expected pair and trusted environment identity at startup | Runtime configuration injection; exact binding TBD (ARC-OQ-002) | Internal test platform team (assumption; ARC-OQ-001) |

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React | Use the repository-supported React stack | Standard frontend technology stack for generated applications. |
| Backend | FastAPI | Use the repository-supported FastAPI stack | Standard backend API technology stack for generated applications. |
| Data | In-memory request processing and platform-managed secret configuration | No database, submission store, or application session store | The app checks a single configured pair without retaining submissions. |
| Hosting | Company’s existing internal test platform | One standalone, test-only artifact behind platform ingress | Reuses existing access, runtime configuration, and operational controls. |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — React Test Form

- **Responsibility:** Render email and password fields, submission control, and feedback. Flag each blank field and clear any prior success on a new attempt, including a locally rejected blank submission.
- **Inputs:** Tester-entered email and password; result from ARD-API-001.
- **Outputs:** Same-origin credential-check request and on-page success, generic mismatch, field-level feedback, or service error.
- **Dependencies:** COMP-002 for the page and API; EXT-001 for platform access.
- **Repository Area:** `TBD` (ARC-OQ-003).

#### COMP-002 — FastAPI Host and Credential Check

- **Responsibility:** Serve the built React page, validate the request, compare the pair server-side, and return only the result or safe validation feedback. Enforce startup configuration checks.
- **Inputs:** Platform-gated HTTPS traffic forwarded over TLS and runtime configuration from EXT-002.
- **Outputs:** Frontend assets and credential-check results; no application session or submission records.
- **Dependencies:** EXT-001, EXT-002, and built assets from COMP-001.
- **Repository Area:** `TBD` (ARC-OQ-003).

### 6.2 Data Flow

1. The browser accesses the app over HTTPS. EXT-001 enforces platform sign-in and tester-group membership and forwards authorized traffic to FastAPI over TLS.
2. FastAPI serves the React page. React flags blank fields locally; otherwise it sends the credentials in a same-origin POST body, never in the URL.
3. FastAPI validates the body and reports blank fields if present. For a valid nonblank submission, it compares the pair with the runtime-configured values and returns a match or a generic mismatch, without echoing either value.
4. React replaces the prior result on the same page. The API neither redirects nor creates a session, and the app retains no submission record.

## 7. Architecture Decisions

### ARD-DEC-001 — Standalone, Same-Origin Artifact

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-NFR-001

**Decision**

Package the React assets and FastAPI service together. FastAPI serves both interfaces on one origin on the existing internal test platform.

**Rationale**

One deployable unit avoids coordinating separate frontend and API deployments or configuring cross-origin access for a single form.

**Consequences**

- Frontend and backend changes ship together.

**Alternatives Considered**

- Separate frontend and backend artifacts behind one origin: not selected because they add deployment coordination without a separate scaling or release need.

### ARD-DEC-002 — Stateless Server-Side Check

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-NFR-001

**Decision**

Inject both expected values through the platform’s runtime secret configuration. Refuse startup if either is missing. Process submitted values in request memory only, with no submission storage, application session, or outcome telemetry.

**Rationale**

The page only verifies a fixed test pair; it does not authenticate a user or need historical results.

**Consequences**

- Runtime secret configuration is required for the service to start; historical submissions cannot be reconstructed from the app.

**Alternatives Considered**

- Regular configuration for the expected email and secret configuration for the password: not selected; both values use the same secret mechanism.
- Retain aggregate counts or individual outcomes: not selected; the manual check requires neither.

### ARD-DEC-003 — Platform Access and Transport Protection

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001

**Decision**

Use existing platform sign-in and require tester-group membership for both page and API access. Use HTTPS from the browser to ingress and TLS from ingress to FastAPI. Prevent direct access that bypasses platform ingress.

**Rationale**

Platform identity determines who can use the tool. The test pair grants no privileges, and both network hops carry credential data.

**Consequences**

- The app relies on the platform’s group policy, ingress isolation, and upstream TLS support.

**Alternatives Considered**

- Private network access alone: not selected because it does not enforce tester-group membership.
- HTTPS termination followed by plaintext on a private network: not selected because the upstream hop also carries credentials.

### ARD-DEC-004 — Production Exclusion with Startup Guard

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001

**Decision**

Keep the artifact outside production release inputs and require trusted internal-test environment identification at startup. Reject missing or nonmatching environment configuration.

**Rationale**

Artifact exclusion satisfies the shipping constraint; the startup guard provides an independent safeguard against a misplaced deployment.

**Consequences**

- A wrongly targeted deployment cannot start, but a failed startup does not substitute for verifying that the artifact was not shipped.

**Alternatives Considered**

- Artifact exclusion alone: not selected because it has no runtime safeguard.

### ARD-DEC-005 — Platform-Only Operational Visibility

- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001

**Decision**

Use existing platform service-health monitoring and access auditing. Do not add app-level submission logs, metrics, or traces, or define a separate service-level objective.

**Rationale**

The internal tool needs a working page and a correct check, not a submission history or independently measured service tier.

**Consequences**

- Use platform health and access signals to diagnose availability and access issues, and reproduce result issues manually.

**Alternatives Considered**

- Add separate application diagnostics or service-level targets: not selected for this release.

## 8. API and Integration Architecture

### ARD-API-001 — Test Credential Check (Proposed Contract)

- **Type:** REST
- **Operation/Topic:** `POST /api/credential-check`
- **Provider:** COMP-002
- **Consumers:** COMP-001
- **Authentication:** Existing platform sign-in and tester-group authorization at EXT-001; the submitted pair is not platform authentication.
- **Versioning:** Unversioned internal interface; frontend and backend ship in the same artifact.

**Request/Input Contract**

Send `application/json` with `email` and `password` string fields. Missing or empty fields are reported as blank. Compare nonblank values exactly, without normalization (assumption). Do not apply email-format validation that would give a different error for a nonblank mismatch.

**Response/Output Contract**

Return `200` with `{"matched": true}` or `{"matched": false}` for a well-formed nonblank pair. Render `false` as a generic mismatch. Return `400` with a safe error code and the blank field names for missing or empty fields. Do not return input values or set an application session cookie. Mark check responses `Cache-Control: no-store`.

**Error Handling**

Return a sanitized `400` for malformed JSON or wrong field types; do not expose rejected values or raw validation details. Platform ingress handles unauthorized access separately from credential-check outcomes. React shows a generic service error when the check cannot complete and never treats a transport or parsing failure as success. The check does not mutate application state; no idempotency key or automatic retry is needed. The tester can resubmit manually.

## 9. Data Architecture

### DATA-001 — Expected Test Credential Pair

- **Purpose:** Supply the reference values for the check.
- **System of Record:** EXT-002 platform secret configuration.
- **Classification:** Restricted (assumption pending platform classification; ARC-OQ-004).
- **Retention:** Managed in test platform secret configuration while needed for the feature; loaded into server memory for runtime use, with no application-managed copy at rest.
- **Key Relationships:** Compared by COMP-002 with DATA-002; never sent to COMP-001.

### DATA-002 — Submitted Credential Pair and Result

- **Purpose:** Evaluate one attempt and display its result on the page.
- **System of Record:** None. The browser keeps transient form and display state, and the server processes the submission in request memory only.
- **Classification:** Restricted for submitted credentials; Internal for the result (assumption pending platform classification; ARC-OQ-004).
- **Retention:** No submission records. Do not write credentials or outcomes to browser storage, application persistence, logs, or telemetry. Keep the displayed result only in transient page state.
- **Key Relationships:** COMP-001 submits the pair through ARD-API-001; COMP-002 compares it with DATA-001 and returns the result.

### Data Migration

- **Required:** No.
- **Approach:** Not applicable. Injecting the test pair is configuration, not account or session migration.

## 10. Security Architecture

### ARD-SEC-001 — Test-Only Access Boundary

- **Related Requirements:** PRD-NFR-001, PRD-FR-001

The implementation must:

- Enforce platform sign-in and tester-group authorization for both the page and API, with no direct ingress bypass.
- Protect both traffic hops with TLS and inject expected values through platform secrets at runtime.
- Fail closed on missing credentials or missing or non-test environment identity, and exclude the artifact from production release inputs.

The implementation must not:

- Treat a matching pair as platform sign-in, create an application session, or grant access to other resources.
- Embed expected values in source, assets, or artifacts, or record submitted credentials or outcomes in application storage or telemetry.

### Security Controls

- **Authentication:** Existing platform sign-in at ingress; the check is not authentication.
- **Authorization:** Existing internal tester group covers the page, assets, and API under the app origin.
- **Secrets Management:** Inject both expected values through EXT-002 at runtime; provide no embedded defaults.
- **Encryption:** Browser-to-ingress HTTPS and ingress-to-FastAPI TLS. Use the platform secret store’s encryption at rest for expected values (assumption to verify in ARC-OQ-002); the app stores no submissions at rest.
- **Audit Logging:** Keep existing platform access auditing for identity and access-control events, not credential-check outcomes. Exclude request and response bodies at both platform and app layers.
- **Dependency/CVE Scanning:** Enforced by BuildIQ's build checks
- **SBOM:** Not in scope for now

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Internal Release Verification

- **Target:** An authorized tester can load the page and submit the supplied pair with on-page success, then submit a nonmatching pair with a generic error and no stale success. Neither attempt creates an application session. No separate latency, throughput, or availability target applies.
- **Validation Method:** Manually run both attempts on the deployed internal test app before release, confirm the page does not navigate, and check the app responses for absence of session creation. Run the blank-field and production-exclusion checks in Section 14.

## 12. Observability

- **Logging:** Existing platform service-health logging and access auditing only; no app-level submission logs.
- **Metrics:** Existing platform service-health metrics only; no attempt, match, or mismatch counters from the app.
- **Tracing:** No app-level submission traces. Platform instrumentation must not capture credential payloads or outcomes.
- **Alerting:** Use existing platform service-health alerting where configured; no new app-specific alerts.
- **Sensitive Data Restrictions:** Keep entered and expected values out of URLs, logs, traces, metric labels, and returned error details. Do not record check outcomes or bodies through platform instrumentation.

## 13. Deployment Architecture

- **Environments:** Deploy only to the existing internal test environment. Production release inputs and resulting outputs must exclude both the page and the credential check.
- **Deployment Model:** One standalone artifact containing FastAPI and built React assets, reached through platform-controlled ingress with TLS on both hops.
- **Configuration Management:** Use platform-managed runtime secrets for the expected pair and trusted platform configuration for environment identity. Refuse startup if either expected value is missing or if the environment identity is absent or not internal test.
- **Rollback:** Not in scope for now
- **Infrastructure as Code:** Not in scope for now

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Verify exact-match behavior, separate nonblank email and password mismatches, and each blank-field combination. Verify the UI clears prior success on subsequent nonmatching or blank submissions.
- **Integration tests:** Verify startup with valid internal-test configuration and refusal with a missing expected value, missing environment identity, or non-test environment identity.
- **Contract tests:** Verify the request and response shapes, including sanitized malformed input, generic mismatch, blank field names, and no credential echo.
- **End-to-end tests:** Manually use `xyz@gmail.com` and password `xyz` in the deployed internal test app, then an incorrect pair. Confirm same-page results, no stale success, and no application session. Confirm blank fields receive field-level feedback.
- **Security tests:** Verify both page and API are denied without platform sign-in or tester-group membership, FastAPI is not directly reachable around ingress, and both hops use TLS. Inspect assets and operational telemetry for credential exposure, and inspect production release inputs and outputs to verify the page and check are absent.
- **Performance tests, where applicable:** No dedicated performance or load test is required; verify that the deployed page loads and the API completes the manual check under ARD-OPS-001.

Minimum quality expectations:

- **Coverage Threshold:** Enforced by BuildIQ's build checks
- **Blocking Security Severity:** Enforced by BuildIQ's build checks
- **Required Build/Lint Checks:** Enforced by BuildIQ's build checks

## 15. Architecture Constraints

- ARC-CON-001 — The implementation must follow the mandated technology stack in Section 5: React for the frontend and FastAPI for the backend.
- ARC-CON-002 — Ship one standalone artifact to the internal test platform only. Exclude it from production release inputs and enforce the fail-closed environment check at startup.
- ARC-CON-003 — Protect the page and API with existing platform sign-in, tester-group authorization, and TLS on both traffic hops.
- ARC-CON-004 — Inject the expected pair through platform secrets. Retain no submission records or app-level submission telemetry and create no application session.
- ARC-CON-005 — Release only after an internal tester manually confirms the supplied pair succeeds and a nonmatching pair does not, per CON-001.

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | The test artifact enters production release inputs. | Test-only functionality or assets could ship to production. | Verify exclusion from production inputs and outputs; independently enforce the startup environment guard. |
| ARC-RISK-002 | Platform ingress is bypassed or its policy covers the page but not the API. | Unauthorized users could reach the check. | Limit backend reachability to platform ingress and verify access controls for both routes. |
| ARC-RISK-003 | Default error handling or platform instrumentation captures credentials. | Test credential data could persist outside request memory. | Sanitize validation errors, disable payload capture, and verify telemetry during security testing. |
| ARC-RISK-004 | No retained application outcomes. | Individual historical attempts cannot be reconstructed. | Reproduce result issues manually; use existing platform health and access signals for service and access issues. |

## 17. Open Architecture Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | Confirm the platform service owner, the tester-group binding, and the ingress and upstream TLS configuration. | Internal test platform team (assumption) | Open | TBD |
| ARC-OQ-002 | Confirm the platform’s secret injection and trusted environment marker bindings, and verify secret-store encryption at rest. | Internal test platform team (assumption) | Open | TBD |
| ARC-OQ-003 | Confirm the repository paths for React and FastAPI and identify the production release inputs and outputs used to verify exclusion. | Application team (assumption) | Open | TBD |
| ARC-OQ-004 | Confirm platform classifications for test credentials and transient results, and whether blank handling or exact matching needs a different whitespace policy. | Application team with platform security (assumption) | Open | TBD |

## 18. Feature Mapping

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 | COMP-001, COMP-002 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003, ARD-DEC-004, ARD-DEC-005 | ARD-API-001 | ARD-SEC-001 |