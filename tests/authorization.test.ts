import { describe, expect, it } from 'vitest';
import { capabilitiesForRole, isClinicRole, requireClinicCapability } from '../lib/authorization';

describe('clinic role authorization', () => {
  it('gives owners every synthetic workspace capability', () => {
    expect(capabilitiesForRole('owner')).toEqual([
      'read',
      'stage',
      'decide',
      'apply',
      'complete_inbound',
      'reset',
    ]);
  });

  it('keeps intake staff out of owner-only reset', () => {
    expect(capabilitiesForRole('intake_staff')).not.toContain('reset');
    expect(() => requireClinicCapability('intake_staff', 'reset')).toThrowError(
      expect.objectContaining({ code: 'insufficient_clinic_role', status: 403 }),
    );
  });

  it('keeps auditors read-only', () => {
    expect(capabilitiesForRole('auditor')).toEqual(['read']);
    expect(() => requireClinicCapability('auditor', 'stage')).toThrowError(
      expect.objectContaining({ code: 'insufficient_clinic_role', status: 403 }),
    );
  });

  it('rejects unknown persisted roles', () => {
    expect(isClinicRole('owner')).toBe(true);
    expect(isClinicRole('administrator')).toBe(false);
  });
});
