# YouTube publication package

The corrected demo is public at `https://www.youtube.com/watch?v=SdPH6nQEkvc` with its title, public description, custom thumbnail, English timed captions, audience setting, and copyright checks complete. Anonymous playback was verified on 2026-08-31.

## Video title

Accessible Action Mode: Safer WebMCP Returns & Exchanges | Human Approval Demo

## Public description

Accessible Action Mode is a WebMCP returns-and-exchanges workflow that lets an agent understand a shopper's intent and prepare one exact resolution plan while the signed-in person keeps control of the consequential step.

In this synthetic demo, the fictional AAM-2048 order contains a jacket, shoes, and a coffee maker. The shopper asks to refund the jacket, exchange the shoes for size 9 only when the exchange costs nothing, keep the coffee maker, and use a free drop-off. The page exposes exactly five structured WebMCP tools:

- get_order
- get_return_exchange_options
- stage_resolution_plan
- get_resolution_plan
- apply_approved_resolution

The video shows the tools being used in sequence, an exact plan marked NOT SUBMITTED, an apply attempt blocked with approval required, ordinary-page approval with actor/version/time attribution, one simulated apply, and a second apply rejected as duplicate execution.

Safety and testing disclosure: this is a fictional, isolated demonstration. The connected Shopify development store supplies read-only evidence only. The return deadline and free drop-off method shown here are local simulated policy. The apply step does not process a Shopify return, issue a real refund, reserve real inventory, create a live shipping label, or mutate a real customer order. No real customer data, credentials, payments, or production commerce actions are used.

WebMCP keeps the workflow explicit and synchronized with the normal page: the agent can understand and prepare, the merchant source supplies current facts, the page enforces the rules, and the shopper approves. English captions are included with this upload and the source repository.

The final candidate uses OpenAI's `marin` text-to-speech voice. The narration is AI-generated and is not a human voice; English captions are provided for accessibility.

Live demo: https://accessible-action-mode-returns.tinatsntx.chatgpt.site/
Public source repository: https://github.com/tinatsntx/accessible-action-mode-returns-public

Built for the WebMCP Challenge.

#WebMCP #Shopify #Accessibility

## Chapters

00:00 What this demo proves
00:18 Five WebMCP tools and read-only evidence
00:53 Stage the exact multi-item plan
01:18 Approval is page-only
01:33 Approved plan attribution
01:48 Apply once in a synthetic workspace
02:13 Duplicate execution is rejected
02:33 Activity history and audit sequence

## Recommended tags

WebMCP, Model Context Protocol, AI agents, agentic commerce, Shopify, Shopify development store, returns and exchanges, ecommerce, human in the loop, human approval, accessible design, accessibility, web standards, workflow automation, synthetic demo, safe AI actions, post-purchase experience, OpenAI

## Upload checklist

- Use the uploaded `accessible-action-mode-demo-redacted-final.mp4` from the local `submission-video-v3` working folder.
- Attach `accessible-action-mode-demo.en.srt` as English subtitles, then review the first, middle, and final captions in YouTube Studio.
- Keep the clear AI-narration disclosure: the voice is OpenAI `marin` text-to-speech, AI-generated, and not a human voice.
- The public Site and clean-snapshot repository links were inserted and verified before publication.
- Final action-time publication confirmation was received; the video is public and anonymously playable.
- Keep the safety disclosure intact. Do not add live-store credentials, customer information, payment data, or claims that the demo performs real refunds or fulfillment.
- Confirm the uploaded runtime remains under three minutes and that audio is present.

## Reviewer testing notes

Reviewers should open the live demo link, authenticate through the supported browser flow if prompted, and inspect the five captured WebMCP tools. The intended journey is `get_order` → `get_return_exchange_options` → `stage_resolution_plan` → ordinary-page approval → `get_resolution_plan` → `apply_approved_resolution`. Applying before page approval must fail; applying the same approved plan a second time must be rejected as a duplicate without a second simulated effect.

No testing credentials are required. The dataset is fictional and synthetic. The public release should retain the page's ordinary human approval boundary and should not be tested against a real Shopify store or real customer order.

## Release placeholders

- Video file: local working copy retained outside the repository as `accessible-action-mode-demo-redacted-final.mp4`; public YouTube URL: `https://www.youtube.com/watch?v=SdPH6nQEkvc`
- Captions: `docs/submission/accessible-action-mode-demo.en.srt`
- Live demo: `https://accessible-action-mode-returns.tinatsntx.chatgpt.site/`
- Public repository: `https://github.com/tinatsntx/accessible-action-mode-returns-public`
- Thumbnail: `public/og.png` (or the approved social-preview asset)
