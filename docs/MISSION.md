# Mission

## Mission statement

Make authenticated online returns and exchanges easier to complete by letting shoppers describe the outcome they want in plain language, while the merchant website provides the authoritative options and the shopper remains in control of every consequential action.

## Who we serve

The first users are online shoppers who find multi-step return interfaces difficult, including people dealing with:

- Visual complexity
- Fine-motor interaction burdens
- Cognitive load
- Reading or language complexity
- Multiple items requiring different outcomes
- Confusing merchant-specific fees, deadlines, and exchange rules

The product is not limited to people with a diagnosed disability, and the public build does not claim validated disability outcomes.

## The problem

A return can require a shopper to open an order, inspect item eligibility, compare refund and exchange choices, check replacement inventory, understand fees, select a drop-off method, verify the refund destination, and review a final submission.

These operations already exist on many merchant sites, but they are expressed through page-specific widgets. A browser agent must otherwise infer meaning from labels and click through the interface. The merchant's rules and current order state remain authoritative, so the safest solution is for the active website to expose explicit WebMCP tools.

## What the product does

Accessible Action Mode enables a shopper and browser agent to collaborate on the active merchant page:

- Read the authenticated order.
- Retrieve current item-level return and exchange options.
- Interpret a conditional natural-language request.
- Stage one coherent resolution plan.
- Show the exact effects in a plain-language page review.
- Require explicit shopper approval.
- Revalidate the order and plan.
- Apply the approved unchanged resolution exactly once.
- Record a visible action history.

## Product principle

> **The agent understands. The merchant site decides what is allowed. The shopper approves.**

## Hackathon mission

For the OpenAI WebMCP Challenge, prove one undeniable interaction:

> A shopper describes a complex three-item return and exchange outcome once; the browser agent uses page-provided WebMCP tools to produce one authoritative, accessible plan; nothing is submitted until the shopper approves it; stale or duplicate execution is rejected.

## Boundaries

The hackathon build does not:

- Replace a merchant's return policy.
- Let the agent invent eligibility, fees, inventory, or refund amounts.
- Let the agent approve its own plan.
- Perform real refunds, payments, or shipping operations.
- Claim that WebMCP makes an inaccessible site compliant.
- Claim proven benefits for disabled users without real testing.
- Require an agent for ordinary use.
- Build a full storefront, checkout, or merchant administration system.

## Mission success criteria

The mission is complete when:

1. ChatGPT discovers the five intended tools from the live page.
2. The agent selects the correct read and staging tools for the demo request.
3. The page and agent use the same order and plan state.
4. The staged plan displays item-level outcomes, costs, deadlines, and method.
5. The agent cannot approve the plan.
6. Apply fails before page approval.
7. An approved unchanged plan applies exactly once.
8. A duplicate apply is rejected.
9. A stale order or plan is rejected.
10. The full ordinary-page flow remains keyboard- and screen-reader-friendly.
