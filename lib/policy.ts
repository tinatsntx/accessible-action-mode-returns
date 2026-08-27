import type { IntakeRequest, PolicyDecision, RecoveryActionType } from './contracts';

export const POLICY_VERSION = 'intake-recovery-v1';
export const STALL_THRESHOLD_HOURS = 24;
export const REMINDER_COOLDOWN_HOURS = 48;

const reminderByMissingStep: Record<string, RecoveryActionType> = {
  'Registration form': 'registration_reminder',
  'Insurance images': 'insurance_document_reminder',
  'Scheduling preferences': 'scheduling_reminder',
};

const actionLabel: Record<RecoveryActionType, string> = {
  registration_reminder: 'Stage registration-form reminder',
  insurance_document_reminder: 'Stage insurance-document reminder',
  scheduling_reminder: 'Stage scheduling-preferences reminder',
  manual_staff_review: 'Escalate for direct staff review',
};

function hoursBetween(later: Date, earlierIso: string) {
  return Math.max(0, (later.getTime() - new Date(earlierIso).getTime()) / 3_600_000);
}

export function evaluateRecoveryPolicy(request: IntakeRequest, now: Date): PolicyDecision {
  if (request.status === 'ready_for_staff_review') {
    return {
      policyVersion: POLICY_VERSION,
      ruleId: 'IR-POL-004',
      allowed: false,
      action: null,
      rationale: 'All synthetic intake steps are complete.',
      blockedReason: 'Request is already ready for staff review.',
      preview: null,
      nextAllowedAction: 'Staff may review the completed intake.',
    };
  }

  if (request.status === 'waiting_on_staff') {
    return {
      policyVersion: POLICY_VERSION,
      ruleId: 'IR-POL-004',
      allowed: false,
      action: null,
      rationale: 'The request is already assigned to staff.',
      blockedReason: 'Automated recovery is not allowed while staff review is pending.',
      preview: null,
      nextAllowedAction: 'Wait for staff review.',
    };
  }

  if (!request.missingStep || (!reminderByMissingStep[request.missingStep] && request.missingStep !== 'Consent signature')) {
    return {
      policyVersion: POLICY_VERSION,
      ruleId: 'IR-POL-005',
      allowed: false,
      action: null,
      rationale: 'No supported administrative recovery rule matches the missing step.',
      blockedReason: 'Unsupported or absent missing-step value.',
      preview: null,
      nextAllowedAction: 'Route to staff for manual classification.',
    };
  }

  const stalledHours = request.stalledSince ? hoursBetween(now, request.stalledSince) : 0;
  if (stalledHours < STALL_THRESHOLD_HOURS) {
    const waitHours = Math.ceil(STALL_THRESHOLD_HOURS - stalledHours);
    return {
      policyVersion: POLICY_VERSION,
      ruleId: 'IR-POL-001',
      allowed: false,
      action: null,
      rationale: `The request has been stalled for ${Math.floor(stalledHours)} hours; the threshold is ${STALL_THRESHOLD_HOURS}.`,
      blockedReason: 'Stall threshold has not been reached.',
      preview: null,
      nextAllowedAction: `Wait ${waitHours}h before staging recovery.`,
    };
  }

  if (request.missingStep === 'Consent signature' && request.lastOutreachAt) {
    return {
      policyVersion: POLICY_VERSION,
      ruleId: 'IR-POL-003',
      allowed: true,
      action: 'manual_staff_review',
      rationale: 'A consent reminder is already recorded; the next permitted step is attributable staff review.',
      blockedReason: null,
      preview: `Place fictional request ${request.id} in the staff-review queue. No message will be sent.`,
      nextAllowedAction: actionLabel.manual_staff_review,
    };
  }

  if (request.lastOutreachAt) {
    const sinceOutreach = hoursBetween(now, request.lastOutreachAt);
    if (sinceOutreach < REMINDER_COOLDOWN_HOURS) {
      const waitHours = Math.ceil(REMINDER_COOLDOWN_HOURS - sinceOutreach);
      return {
        policyVersion: POLICY_VERSION,
        ruleId: 'IR-POL-002',
        allowed: false,
        action: null,
        rationale: `The previous simulated reminder was ${Math.floor(sinceOutreach)} hours ago; the cooldown is ${REMINDER_COOLDOWN_HOURS}.`,
        blockedReason: 'Reminder cooldown is still active.',
        preview: null,
        nextAllowedAction: `Wait ${waitHours}h before another reminder.`,
      };
    }
  }

  const action = reminderByMissingStep[request.missingStep];
  if (!action) {
    return {
      policyVersion: POLICY_VERSION,
      ruleId: 'IR-POL-005',
      allowed: false,
      action: null,
      rationale: 'The supported reminder mapping is intentionally closed.',
      blockedReason: 'No reminder template is permitted for this step.',
      preview: null,
      nextAllowedAction: 'Route to staff for manual classification.',
    };
  }

  return {
    policyVersion: POLICY_VERSION,
    ruleId: 'IR-POL-001',
    allowed: true,
    action,
    rationale: `The request is past the ${STALL_THRESHOLD_HOURS}-hour threshold and no reminder is inside the cooldown.`,
    blockedReason: null,
    preview: `Record one simulated ${action.replaceAll('_', ' ')} for fictional request ${request.id}. No message will be sent.`,
    nextAllowedAction: actionLabel[action],
  };
}
