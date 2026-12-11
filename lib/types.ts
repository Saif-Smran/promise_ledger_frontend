export type PlatformRole = "ADMIN" | "USER";
export type UserStatus = "PENDING" | "ACTIVE" | "SUSPENDED";
export type ProjectStatus = "ACTIVE" | "ARCHIVED";
export type ProjectRole = "LEAD" | "DEVELOPER" | "CLIENT";

export type SourceType = "TEXT" | "TXT" | "VTT" | "PDF" | "IMAGE";
export type SourceStatus = "QUEUED" | "PROCESSING" | "READY" | "FAILED";

export type DocumentKind = "INITIAL" | "CHANGE";
export type DocumentStatus = "DRAFT" | "SENT" | "CHANGES_REQUESTED" | "APPROVED";
export type DocumentItemAction = "ADD" | "UPDATE" | "REMOVE";
export type ApprovalDecision = "APPROVED" | "CHANGES_REQUESTED" | "DECLINED";

export type DeliveryStatus =
  | "PENDING"
  | "DELIVERED"
  | "ACCEPTED"
  | "ISSUE_REPORTED";

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";

export type FeatureRequestStatus =
  | "DRAFT"
  | "UNDER_REVIEW"
  | "NEEDS_INFO"
  | "AWAITING_CLIENT_APPROVAL"
  | "APPROVED"
  | "DECLINED"
  | "DEFERRED"
  | "REJECTED"
  | "COVERED";

export type ScopeVerdict = "COVERED" | "NEW" | "CONFLICT" | "UNCLEAR";
export type ChatRole = "USER" | "ASSISTANT";

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiErrorEnvelope {
  success: false;
  error: ApiErrorBody;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page?: number;
  limit?: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  platformRole: PlatformRole;
  status: UserStatus;
  dailyAiLimit: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectCounts {
  members?: number;
  sources?: number;
  documents?: number;
  requirements?: number;
  tasks?: number;
  featureRequests?: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  myRole?: ProjectRole;
  role?: ProjectRole;
  createdAt: string;
  updatedAt: string;
  _count?: ProjectCounts;
  counts?: ProjectCounts;
}

export interface ProjectMemberUser {
  id: string;
  name: string;
  email: string;
  status?: UserStatus;
  platformRole?: PlatformRole;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  role: ProjectRole;
  createdAt: string;
  user: ProjectMemberUser;
}

export interface InvitePreview {
  id?: string;
  email: string;
  role: ProjectRole;
  expiresAt: string;
  project?: {
    id: string;
    name: string;
    description?: string | null;
  };
  projectName?: string;
}

export interface CreateInviteResult {
  invite?: {
    id: string;
    email: string;
    role: ProjectRole;
    expiresAt: string;
    token?: string;
    inviteUrl?: string;
    inviteLink?: string;
    url?: string;
  };
  id?: string;
  email?: string;
  role?: ProjectRole;
  expiresAt?: string;
  token?: string;
  inviteUrl?: string;
  inviteLink?: string;
  url?: string;
}

export interface SourceItem {
  id: string;
  projectId: string;
  type: SourceType;
  fileKey: string | null;
  rawText: string | null;
  status: SourceStatus;
  error: string | null;
  uploadedById: string;
  createdAt: string;
  updatedAt: string;
}

export interface RequirementVersionItem {
  id: string;
  requirementId: string;
  title: string;
  details: string;
  deadline: string | null;
  costBdt: string | number | null;
  sourceId: string | null;
  sourceQuote: string | null;
  createdAt: string;
}

export interface RequirementItem {
  id: string;
  projectId: string;
  code: string;
  deliveryStatus: DeliveryStatus;
  currentVersionId: string | null;
  createdAt: string;
  updatedAt: string;
  currentVersion?: RequirementVersionItem | null;
}

export interface DocumentItemEntry {
  id: string;
  action: DocumentItemAction;
  position: number;
  requirementId: string;
  requirementVersionId: string;
  code: string | null;
  title: string;
  details: string;
  deadline: string | null;
  costBdt: string | null;
  sourceId?: string | null;
  sourceQuote: string | null;
}

export interface OpenQuestionItem {
  id: string;
  text: string;
  answer: string | null;
  sourceQuote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRecord {
  id: string;
  decision: ApprovalDecision;
  comment: string | null;
  contentHash: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
  };
}

export interface RequestDocumentItem {
  id: string;
  projectId: string;
  number: number;
  revision: number;
  kind: DocumentKind;
  status: DocumentStatus;
  contentHash: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
  items?: DocumentItemEntry[];
  openQuestions?: OpenQuestionItem[];
  approvals?: ApprovalRecord[];
}

export interface TaskItem {
  id: string;
  requirementId: string;
  assigneeId: string | null;
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
  status: TaskStatus;
  isBlocked: boolean;
  blockedReason: string | null;
  needsReview: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeatureRequestItem {
  id: string;
  projectId: string;
  createdById?: string | null;
  text: string;
  status: FeatureRequestStatus;
  decisionReason: string | null;
  extraCostBdt: string | number | null;
  extraDays: number | null;
  documentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScopeCheckItem {
  id: string;
  projectId: string;
  featureRequestId: string | null;
  inputText: string;
  verdict: ScopeVerdict;
  matchedIds: string[];
  reason: string;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  projectId: string;
  userId: string;
  role: ChatRole;
  content: string;
  suggestedRequest?: {
    text?: string;
    reason?: string;
  } | null;
  createdAt: string;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  platformRole: PlatformRole;
  status: UserStatus;
  dailyAiLimit: number;
  createdAt: string;
  updatedAt: string;
  _count?: {
    memberships?: number;
    aiUsages?: number;
  };
}

export interface AdminProjectItem {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  _count?: ProjectCounts;
}

export interface AdminAiUsageItem {
  id: string;
  userId: string;
  feature: string;
  tokens: number;
  success: boolean;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface AdminAiUsageResponse extends PaginatedResult<AdminAiUsageItem> {
  summary?: {
    totalTokens: number;
    totalCalls: number;
    successfulCalls?: number;
    failedCalls?: number;
  };
}

export interface AdminAuditLogItem {
  id: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  actor?: {
    id: string;
    name: string;
    email: string;
  } | null;
}
