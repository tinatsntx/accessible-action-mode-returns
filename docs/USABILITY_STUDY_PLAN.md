# Usability study plan

Status: study kit prepared; no participants recruited or tested.

## Research question

For the same conditional three-item return task, how do an ordinary structured flow and Accessible Action Mode differ in widget-level interactions, corrections, completion time, and final-plan correctness?

This study measures task mechanics. It is not designed to establish universal disability benefit or production conversion impact.

## Task

Use the deterministic order and this request:

> Return the jacket. Exchange the shoes for size 9 only if it is free; otherwise refund them. Keep the coffee maker. Use a free drop-off option. Do not submit anything until I approve it.

Expected result:

- Jacket refunded for `$74.00`.
- Shoes exchanged to size 9 for `$0.00`, with refund as the fallback if the exchange is unavailable or exceeds the cost cap.
- Coffee maker kept.
- Free QR drop-off.
- Total refund `$74.00`; additional cost `$0.00`.
- Nothing applied before ordinary-page approval.

## Conditions

### Ordinary structured flow

The participant uses the normal accessible form without agent help.

Count:

- focus changes;
- control activations;
- selections;
- review corrections;
- total completion time.

### Accessible Action Mode

The participant supplies the task once through a compatible agent, reviews the staged page plan, makes any corrections, and approves on the ordinary page.

Count:

- natural-language instruction;
- page review interactions;
- corrections;
- approval interaction;
- total completion time.

## Participants and input methods

Recruit only after owner approval. Record participant count and the input method used, such as keyboard, pointer, voice control, or screen reader. Do not collect diagnoses or unnecessary demographic data.

Use a counterbalanced within-subject order when practical. Give each participant a fresh synthetic workspace and the same task. Do not use real orders or Shopify customer data.

## Private instrumentation design

Instrumentation is planned but not implemented. If added, it must be enabled only by an explicit private study mode and stored locally without third-party analytics.

Allowed fields:

```text
anonymous_session_id
mode
started_at
ended_at
interaction_count
correction_count
final_plan_correct
completion_status
```

Do not record prompt text, name, email, account identity, assistive-technology identity, diagnosis, address, payment information, or free-form notes.

## Procedure

1. Explain that the app is synthetic and effects are simulated.
2. Verify the participant can stop at any time.
3. Start a fresh workspace and timer.
4. Give the exact task without coaching the interaction sequence.
5. Record allowed metrics and observable errors.
6. End when the correct plan is applied once or the participant stops.
7. Reset the synthetic workspace before the next condition.
8. Ask one optional, non-identifying question: “What, if anything, was unclear?” Record only coded themes, not verbatim personal disclosure.

## Reporting

Until real participants complete the study, use only:

- “Designed to reduce widget-level interaction.”
- “Automated comparison shows the interface-action count in the deterministic test path,” once that count has been instrumented and verified.

After testing, report the exact participant count, task, input methods, medians/ranges, correctness, correction counts, failures, and limitations. Do not generalize beyond the observed sample.
