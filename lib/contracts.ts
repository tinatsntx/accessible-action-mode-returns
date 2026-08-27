export type RequestStatus = 'stalled' | 'ready_for_staff_review' | 'waiting_on_staff';
export type RecoveryActionType =
  | 'registration_reminder'
  | 'insurance_document_reminder'
  | 'scheduling_reminder'
  | 'manual_staff_review';
export type BatchStatus = 'draft' | 'approved' | 'rejected' | 'applied';
export type ActionStatus = 'proposed' | 'blocked' | 'applied';
export type ClinicRole = 'owner' | 'intake_staff' | 'auditor';
export type ClinicCapability = 'read' | 'stage' | 'decide' | 'apply' | 'complete_inbound' | 'reset';

export type Principal = {
  id: string;
  email: string | null;
  displayName: string;
  localDevelopment: boolean;
};

export type IntakeRequest = {
  id: string;
  status: RequestStatus;
  missingStep: string | null;
  stalledSince: string | null;
  ageHours: number | null;
  lastOutreachAt: string | null;
  lastOutreach: string;
  outreachCount: number;
  nextAllowedAction: string;
  version: number;
  updatedAt: string;
};

export type PolicyDecision = {
  policyVersion: string;
  ruleId: string;
  allowed: boolean;
  action: RecoveryActionType | null;
  rationale: string;
  blockedReason: string | null;
  preview: string | null;
  nextAllowedAction: string;
};

export type RecoveryAction = {
  id: string;
  requestId: string;
  requestVersion: number;
  policyVersion: string;
  ruleId: string;
  actionType: RecoveryActionType | null;
  rationale: string;
  blockedReason: string | null;
  preview: string | null;
  status: ActionStatus;
  createdAt: string;
  appliedAt: string | null;
};

export type RecoveryBatch = {
  id: string;
  status: BatchStatus;
  queueRevision: string;
  version: number;
  policyVersion: string;
  createdBy: string;
  approvedBy: string | null;
  rejectedBy: string | null;
  rejectionReason: string | null;
  createdAt: string;
  approvedAt: string | null;
  rejectedAt: string | null;
  appliedAt: string | null;
  actions: RecoveryAction[];
  proposedCount: number;
  blockedCount: number;
};

export type AuditEvent = {
  id: string;
  sequence: number;
  eventType: string;
  actorId: string;
  toolName: string | null;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
};

export type QueueSummary = {
  totalRequests: number;
  stalledRequests: number;
  readyForStaffReview: number;
  waitingOnStaff: number;
  oldestStalledHours: number;
  thresholdHours: number;
  dataClassification: 'synthetic_demo_data';
};

export type WorkspaceSnapshot = {
  clinic: {
    id: string;
    name: string;
    dataMode: 'synthetic_only';
    retentionDays: number;
  };
  viewer: {
    actorId: string;
    displayName: string;
    email: string | null;
    localDevelopment: boolean;
    role: ClinicRole;
    capabilities: ClinicCapability[];
  };
  queueRevision: string;
  summary: QueueSummary;
  requests: IntakeRequest[];
  batches: RecoveryBatch[];
  auditEvents: AuditEvent[];
  generatedAt: string;
  readOnly: true;
};

export type ApiSuccess<T> = T & { workspace: WorkspaceSnapshot };

export type ApiFailure = {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
};
