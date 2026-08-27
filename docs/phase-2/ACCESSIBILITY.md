# Accessibility And Failure-State Gate

## Required checks

- Keyboard focus reaches the skip link, navigation, horizontally scrollable queue region, history disclosures, decision controls, demo controls, and notice dismissal.
- Focus is visible and never trapped.
- The queue table has a programmatic caption and its scroll region is keyboard focusable.
- Status changes use concise live regions; the entire activity history is not re-announced.
- Loading and blocking errors expose status or alert semantics.
- The page has no viewport-level horizontal overflow at 390px; the wide queue remains inside its labeled scroll region.
- Reduced-motion preferences remove smooth scrolling, pulse animation, and button motion.
- Unsupported WebMCP mode explains that the ordinary page remains usable.
- Empty, stale, duplicate, unauthorized, and malformed operations fail visibly without partial state.

## Evidence policy

Automated markup checks support but do not replace the live keyboard and narrow-viewport rehearsal. Phase 2 verification records observed behavior and known limits without claiming conformance certification.
