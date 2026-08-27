import type { ClinicCapability, ClinicRole } from './contracts';
import { WorkflowError } from './errors';

const ROLE_CAPABILITIES: Record<ClinicRole, readonly ClinicCapability[]> = {
  owner: ['read', 'stage', 'decide', 'apply', 'complete_inbound', 'reset'],
  intake_staff: ['read', 'stage', 'decide', 'apply', 'complete_inbound'],
  auditor: ['read'],
};

export function isClinicRole(value: string): value is ClinicRole {
  return value === 'owner' || value === 'intake_staff' || value === 'auditor';
}

export function capabilitiesForRole(role: ClinicRole): ClinicCapability[] {
  return [...ROLE_CAPABILITIES[role]];
}

export function requireClinicCapability(role: ClinicRole, capability: ClinicCapability) {
  if (!ROLE_CAPABILITIES[role].includes(capability)) {
    throw new WorkflowError(
      403,
      'insufficient_clinic_role',
      `The ${role.replace('_', ' ')} role cannot perform this clinic operation.`,
      { requiredCapability: capability, currentRole: role },
    );
  }
}
