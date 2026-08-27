import { describe, expect, it } from 'vitest';
import type { IntakeRequest, RequestStatus } from '../lib/contracts';
import { evaluateRecoveryPolicy, POLICY_VERSION } from '../lib/policy';

const now = new Date('2026-08-27T15:00:00.000Z');

function request(overrides: Partial<IntakeRequest> & { id: string; status?: RequestStatus }): IntakeRequest {
  const { id, status = 'stalled', ...rest } = overrides;
  return {
    id,
    status,
    missingStep: 'Registration form',
    stalledSince: '2026-08-24T15:00:00.000Z',
    ageHours: 72,
    lastOutreachAt: null,
    lastOutreach: 'No outreach recorded',
    outreachCount: 0,
    nextAllowedAction: '',
    version: 1,
    updatedAt: '2026-08-24T15:00:00.000Z',
    ...rest,
  };
}

describe('deterministic recovery policy', () => {
  it.each([
    ['IR-1047', 'Insurance images', 'insurance_document_reminder'],
    ['IR-1058', 'Scheduling preferences', 'scheduling_reminder'],
    ['IR-1099', 'Registration form', 'registration_reminder'],
  ] as const)('permits the mapped reminder for %s', (id, missingStep, action) => {
    const decision = evaluateRecoveryPolicy(request({ id, missingStep }), now);
    expect(decision).toMatchObject({
      policyVersion: POLICY_VERSION,
      ruleId: 'IR-POL-001',
      allowed: true,
      action,
      blockedReason: null,
    });
  });

  it('blocks a reminder inside the 48-hour cooldown', () => {
    const decision = evaluateRecoveryPolicy(
      request({ id: 'IR-1042', lastOutreachAt: '2026-08-26T13:00:00.000Z', outreachCount: 1 }),
      now,
    );
    expect(decision).toMatchObject({ ruleId: 'IR-POL-002', allowed: false, action: null });
    expect(decision.blockedReason).toContain('cooldown');
    expect(decision.nextAllowedAction).toContain('22h');
  });

  it('routes an already-reminded consent request to manual staff review', () => {
    const decision = evaluateRecoveryPolicy(
      request({
        id: 'IR-1051',
        missingStep: 'Consent signature',
        lastOutreachAt: '2026-08-26T14:00:00.000Z',
        outreachCount: 1,
      }),
      now,
    );
    expect(decision).toMatchObject({
      ruleId: 'IR-POL-003',
      allowed: true,
      action: 'manual_staff_review',
    });
    expect(decision.preview).toContain('No message will be sent');
  });

  it.each([
    ['ready_for_staff_review', 'ready for staff review'],
    ['waiting_on_staff', 'staff review'],
  ] as const)('blocks recovery for %s', (status, reason) => {
    const decision = evaluateRecoveryPolicy(request({ id: 'IR-X', status }), now);
    expect(decision).toMatchObject({ ruleId: 'IR-POL-004', allowed: false, action: null });
    expect(decision.blockedReason?.toLowerCase()).toContain(reason);
  });

  it('blocks unsupported administrative steps without inference', () => {
    const decision = evaluateRecoveryPolicy(request({ id: 'IR-X', missingStep: 'Unknown external exception' }), now);
    expect(decision).toMatchObject({ ruleId: 'IR-POL-005', allowed: false, action: null });
    expect(decision.blockedReason).toContain('Unsupported');
  });

  it('blocks requests that have not reached the stall threshold', () => {
    const decision = evaluateRecoveryPolicy(
      request({ id: 'IR-X', stalledSince: '2026-08-27T03:00:00.000Z', ageHours: 12 }),
      now,
    );
    expect(decision).toMatchObject({ ruleId: 'IR-POL-001', allowed: false, action: null });
    expect(decision.blockedReason).toContain('threshold');
  });
});
