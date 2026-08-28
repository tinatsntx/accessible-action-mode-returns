# Decision Log

## 2026-08-27 — Pivot from Intake Rescue

### Decision

Build **Accessible Action Mode — Returns & Exchanges** as the challenge submission. Preserve Intake Rescue untouched.

### Why

The clinic recovery prototype was technically strong but depended on production integrations for real usefulness and overlapped with existing healthcare automation products.

Research identified a stronger combination:

- Accessible Action Mode offers a WebMCP-native way to reduce widget-level interaction.
- Returns and exchanges offer a common problem, lower regulatory risk, and a plausible commerce-platform distribution path.
- Existing Intake Rescue infrastructure can be reused without making architecture the product.

## 2026-08-27 — Returns and exchanges are the first Action Mode

### Decision

Do not build a generic accessibility platform.

### Reason

A broad platform would be difficult to explain, validate, and finish. One concrete authenticated task provides a credible product and demo.

## 2026-08-27 — Conditional multi-item scenario

### Decision

The hero journey uses three items with different outcomes and a cost-dependent exchange fallback.

### Reason

A one-item return does not make the agent or WebMCP sufficiently necessary. The multi-item conditional request creates a visible advantage over a conventional step-by-step form.

## 2026-08-27 — Website remains authoritative

### Decision

The agent does not calculate eligibility, inventory, fees, or refund values from prose.

### Reason

The active merchant website owns policy and state. WebMCP lets it expose those rules directly.

## 2026-08-27 — No approval tool

### Decision

Approval occurs only on the ordinary authenticated page.

### Reason

The agent may prepare and explain; it may not create its own authority.

## 2026-08-27 — Keep normal accessibility

### Decision

The product must work without an agent.

### Reason

WebMCP is an additional interaction mode, not a substitute for an accessible site.

## 2026-08-27 — Shopify is the real-world path, not the critical-path dependency

### Decision

Use synthetic data for the reliable public demo. Attempt an authorized Shopify development-store path after the vertical slice works.

### Reason

The challenge entry must remain testable even when credentials or platform configuration are unavailable. The post-hackathon path must still be concrete.

## Rejected directions

- Intake Rescue unchanged
- Generic WebMCP safety framework
- Generic agent-readiness auditor
- Government benefits navigator
- Financial dispute agent
- Patient-portal assistant
- Student-aid agent
- Broad small-business exception desk
- Broad Accessible Action Mode platform
