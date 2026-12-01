# Requirements — COM-321: Subscription pause and resume

**Status:** Blocked pending product decisions  
**Source:** Jira `COM-321`  
**Source title:** US-321 Subscription pause and resume  
**Input:** Story Intake form at `http://127.0.0.1:8000/stories/new`  
**Original acceptance criteria:** “Customers can pause a subscription for 1–3 billing cycles, with prorated billing and confirmation.”

## Story summary

As a customer with an eligible subscription, I want to pause it for one, two, or three billing cycles and resume it afterward, so that I can temporarily stop service while receiving a clear and correct billing adjustment and confirmation.

## Actors

- **Primary:** Authenticated customer who manages their own subscription.
- **Supporting:** Subscription billing system, which calculates and records billing adjustments.

## Functional requirements

- **FR-001 — Select pause duration:** The customer must be able to select a pause duration of one, two, or three billing cycles.
- **FR-002 — Validate duration:** The system must reject a pause request whose duration is less than one or greater than three billing cycles, and must not change the subscription.
- **FR-003 — Show billing impact:** Before the customer confirms, the system must show the billing adjustment for the pause, calculated using the approved billing policy. The deterministic calculation fixture below is for requirement/test validation only and does not approve a production billing policy.
- **FR-004 — Confirm before applying:** The system must require an explicit customer confirmation before applying the pause. The confirmation must identify the selected duration and resulting billing adjustment.
- **FR-005 — Apply pause:** After confirmation, the system must record the pause against the correct subscription and return a success confirmation containing the pause duration and effective date.
- **FR-006 — Resume after pause:** The system must resume the subscription after the selected number of billing cycles has elapsed and notify the customer of the resumption.
- **FR-007 — Prevent duplicate requests:** Repeated submission of the same confirmed pause request must not create duplicate pauses or duplicate billing adjustments.
- **FR-008 — Preserve traceability:** The system must retain the pause request, customer confirmation, billing adjustment, effective date, and resumption outcome for support and audit purposes.

## Non-functional requirements

- **NFR-001 — Billing correctness:** The displayed and recorded adjustment must be derived from the same authoritative billing calculation; the system must not silently substitute an estimate for a final charge or credit.
- **NFR-002 — Data integrity:** A pause, its billing adjustment, and its confirmation record must remain consistent if processing fails or is retried.
- **NFR-003 — Authorization:** A customer may pause only a subscription they are authorized to manage.
- **NFR-004 — Auditability:** Pause and resume events must be attributable and timestamped without storing payment credentials in the event record.
- **NFR-005 — Clear errors:** If the billing service cannot calculate or apply the adjustment, the system must report that the request was not completed and leave the subscription unchanged.

## Acceptance criteria

- **AC-001 (FR-001, FR-002):** Given an eligible subscription, when a customer submits a duration of 1, 2, or 3 billing cycles, the system accepts that duration; when the duration is 0 or greater than 3, the request is rejected and the subscription remains unchanged.
- **AC-002 (FR-003, FR-004):** Given a valid duration, before the pause is applied, the customer can review the duration and billing adjustment and must explicitly confirm the request. For the calculation fixture below, the preview must show a credit of **$20.00 USD**.
- **AC-003 (FR-005):** Given a confirmed valid request and successful billing calculation, the subscription is recorded as paused and the customer receives a confirmation with the effective date, selected duration, and adjustment.
- **AC-004 (FR-006):** Given a subscription paused for a selected duration, when that number of billing cycles elapses, the subscription resumes and a resume event is recorded and communicated to the customer.
- **AC-005 (FR-007):** Given a confirmed request submitted more than once with the same idempotency key, only one pause and one associated billing adjustment are recorded.
- **AC-006 (NFR-001, NFR-005):** Given the billing calculation or application fails, no pause or adjustment is committed, and the customer receives an actionable failure message.
- **AC-007 (NFR-003, NFR-004):** Given a customer who does not have permission to manage the subscription, the request is rejected without disclosing or modifying another customer's subscription; successful and rejected attempts are logged without payment credentials.

## Assumptions

- “Pause” means temporarily suspending the subscription, not canceling it.
- The customer must be authenticated and authorized for the target subscription.
- Billing-cycle count is an integer in the inclusive range 1–3.
- The billing owner will provide the production proration policy; the numeric fixture below is only a deterministic example for testing the Requirements Agent and future implementation.
- The application has a notification mechanism for confirmations and resumption notices.
- An idempotency key or equivalent request identity can be associated with a confirmed operation.

## Billing and proration test fixture

Use this explicit example to verify requirement interpretation and calculation. It is **not** a production billing decision:

- Currency: USD
- Subscription price for the current cycle: **$30.00**
- Current billing-cycle length: **30 days**
- Eligible service days elapsed before an immediate pause: **10 days**
- Eligible unused service days: `30 - 10 = 20 days`
- Example formula: `credit = round-half-up(monthly_price × unused_days ÷ cycle_days, 2)`
- Expected calculation: `round-half-up($30.00 × 20 ÷ 30, 2) = $20.00 USD`

For this fixture, the billing preview must display a **$20.00 USD credit** before confirmation. Do not infer tax, discount, charge timing, posting, or renewal-date behavior from this calculation; those remain subject to product and billing-owner decisions.

## Open questions

These are blocking because they change billing behavior or the subscription lifecycle:

1. **Production proration policy:** Is the test-fixture formula the intended production policy, or should the system defer charges or use another adjustment? How are taxes, discounts, and outstanding balances handled? **Expected decision:** approve the production formula, currency/rounding rules, and treatment of taxes, discounts, and balances with the billing owner.
2. **Pause effective time:** Does the pause start immediately or at the next billing-cycle boundary? **Expected decision:** select the effective-time rule and timezone.
3. **Resume behavior:** Does the subscription automatically resume after the selected number of cycles, and when is the next payment due? **Expected decision:** approve the automatic/manual resume behavior and first post-resume charge timing.
4. **Eligibility:** Which subscription states and plans may be paused, and are there limits on repeat pauses or a minimum interval between them? **Expected decision:** provide eligibility and repeat-pause rules.
5. **Customer cancellation/change:** Can a customer resume early, extend a pause, or cancel while paused? **Expected decision:** define supported actions and their billing effects.
6. **Notifications:** Which channels and delivery guarantees are required for confirmation and resume notices? **Expected decision:** identify channels and required delivery behavior.

## Dependencies

- Subscription service and its authoritative subscription status.
- Billing/proration service and approved policy from the billing owner.
- Authentication and subscription-level authorization.
- Durable storage for pause schedule, idempotency, billing adjustment, and audit records.
- Background scheduler or billing-cycle event that triggers resume.
- Customer notification service.

## Out of scope

- Changing plan tiers or subscription pricing.
- Cancellation, refunds unrelated to pausing, or payment-method management.
- Defining a new proration formula before the billing owner approves the policy.
- Jira integration behavior beyond retaining the source reference `COM-321`.

## Requirement-to-test traceability

| Requirement / criterion | Verification |
|---|---|
| FR-001, FR-002 / AC-001 | Unit and API tests for accepted durations 1/2/3 and rejected durations 0/4, asserting no state change for invalid input |
| FR-003, FR-004 / AC-002 | UI test verifies adjustment and duration are shown before an explicit confirmation; cancel leaves subscription unchanged |
| FR-005 / AC-003 | API/integration test verifies the confirmed request persists pause and adjustment and returns the effective date |
| FR-006 / AC-004 | Scheduler or billing-cycle integration test advances the subscription after the configured cycle count and records notification/audit events |
| FR-007 / AC-005 | API/integration test repeats an identical idempotent request and asserts one pause and one billing adjustment |
| NFR-001, NFR-005 / AC-006 | Billing adapter failure test asserts no partial state or adjustment is committed and a clear failure is returned |
| NFR-003, NFR-004 / AC-007 | Authorization and audit tests verify cross-customer access is denied and audit records omit payment credentials |

## Handoff status

Requirements are captured from the submitted application form, but the stage is **blocked** until the billing owner and product owner answer the blocking questions above. Do not approve architecture or implementation planning against assumed proration or resume rules.
