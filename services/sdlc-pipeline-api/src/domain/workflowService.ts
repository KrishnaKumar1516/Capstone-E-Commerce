import { randomUUID } from 'node:crypto';
import type {
  Artifact,
  AuditEvent,
  AuditEventType,
  CurrentUser,
  Stage,
  Story,
  StoryDetail,
  StoryRecord,
  StageStatus,
} from '../../../shared/types/entities';
import type { CreateStoryInput } from '../../../shared/schemas/validation';
import { ConflictError, NotFoundError, ValidationError } from '../errors/errorTypes';
import type { IDatabaseService } from '../services/interfaces/IDatabaseService';
import type { JiraIssueReference } from '../services/interfaces/IJiraService';

const STAGE_TEMPLATES = [
  ['requirements', 'Requirements', 'Customer outcomes, acceptance criteria, and scope.'],
  ['technical-design', 'Technical Design', 'Architecture decisions and implementation approach.'],
  ['implementation', 'Implementation', 'Code changes, tests, and review evidence.'],
  ['quality-review', 'Quality Review', 'Validation against acceptance criteria.'],
  ['release-readiness', 'Release Readiness', 'Deployment and operational readiness.'],
  ['deployed', 'Deployed', 'Production rollout and post-release checks.'],
] as const;

export class WorkflowService {
  constructor(private readonly database: IDatabaseService) {}

  async createStory(input: CreateStoryInput, user: CurrentUser, jiraIssue?: JiraIssueReference) {
    const now = new Date().toISOString();
    const id = randomUUID();
    const story: StoryRecord = {
      id,
      title: input.title,
      productArea:
        input.source === 'Manual entry'
          ? 'General'
          : input.sourceKey.split(/[-\s]/)[0] || 'General',
      currentStage: 'Requirements',
      progress: 0,
      totalStages: STAGE_TEMPLATES.length,
      updated: now,
      status: 'In progress',
      source: input.source,
      sourceKey: jiraIssue?.key ?? input.sourceKey,
      acceptanceCriteria: input.acceptanceCriteria,
      description: 'A new story submitted to the SDLC workflow for review and traceable delivery.',
      userStory: input.title,
      businessOutcome: 'Deliver the requested product outcome with clear acceptance criteria.',
      priority: 'P2 · Normal',
      targetRelease: 'Unscheduled',
      owner: user.name,
      createdAt: now,
      createdBy: user.id,
    };
    const stages: Stage[] = STAGE_TEMPLATES.map(([stageId, name, description], index) => ({
      id: `${id}-${stageId}`,
      storyId: id,
      name,
      status: index === 0 ? 'Awaiting approval' : 'Locked',
      description,
      sequence: index + 1,
      attempt: 1,
    }));
    await this.database.transaction(async (trx) => {
      await trx.create('stories', story);
      for (const stage of stages) await trx.create('stages', stage);
      if (jiraIssue) {
        await trx.create<AuditEvent>('auditEvents', {
          id: randomUUID(),
          eventType: 'Jira issue linked',
          storyId: id,
          actor: user.name,
          actorId: user.id,
          reason: `Created Jira issue ${jiraIssue.key}`,
          timestamp: now,
          metadata: { jiraIssueId: jiraIssue.id, jiraIssueUrl: jiraIssue.url },
        });
      }
    });
    return { storyId: id, status: story.status, currentStage: story.currentStage };
  }

  async listStories(): Promise<Story[]> {
    return this.database.findAll<Story>('stories', {
      orderBy: 'updated',
      orderDirection: 'desc',
    });
  }

  async getStory(storyId: string): Promise<StoryDetail> {
    const story = await this.database.findById<StoryRecord>('stories', storyId);
    if (!story) throw new NotFoundError('Story', storyId);
    const [stages, artifacts, audit] = await Promise.all([
      this.database.findAll<Stage>('stages', {
        filter: { storyId },
        orderBy: 'sequence',
        orderDirection: 'asc',
      }),
      this.database.findAll<Artifact>('artifacts', {
        filter: { storyId },
        orderBy: 'updated',
        orderDirection: 'desc',
      }),
      this.database.findAll<AuditEvent>('auditEvents', {
        filter: { storyId },
        orderBy: 'timestamp',
        orderDirection: 'desc',
      }),
    ]);
    return { story, stages, artifacts, audit };
  }

  async approveStage(storyId: string, stageId: string, reason: string, user: CurrentUser) {
    return this.decideStage(storyId, stageId, reason, user, 'Approved', 'Stage approved');
  }

  async rejectStage(storyId: string, stageId: string, reason: string, user: CurrentUser) {
    return this.decideStage(storyId, stageId, reason, user, 'Rejected', 'Artifact rejected');
  }

  private async decideStage(
    storyId: string,
    stageId: string,
    reason: string,
    user: CurrentUser,
    decision: Extract<StageStatus, 'Approved' | 'Rejected'>,
    eventType: Extract<AuditEventType, 'Stage approved' | 'Artifact rejected'>,
  ) {
    return this.database.transaction(async (trx) => {
      await trx.lockById('stories', storyId);
      const story = await trx.findById<StoryRecord>('stories', storyId);
      if (!story) throw new NotFoundError('Story', storyId);
      const stage = await trx.findById<Stage>('stages', stageId);
      if (!stage || stage.storyId !== storyId) throw new NotFoundError('Stage', stageId);
      const stages = await trx.findAll<Stage>('stages', {
        filter: { storyId },
        orderBy: 'sequence',
        orderDirection: 'asc',
      });
      if (stage.status !== 'Awaiting approval') {
        throw new ConflictError('Only a stage awaiting approval can be approved or rejected');
      }
      if (
        stages.some(
          (candidate) => candidate.sequence < stage.sequence && candidate.status !== 'Approved',
        )
      ) {
        throw new ConflictError(
          'The prior stage must be approved before this stage can be decided',
        );
      }
      const now = new Date().toISOString();
      const updatedStage: Stage = {
        ...stage,
        status: decision,
        ...(decision === 'Approved'
          ? { approvedBy: user.name, approvedAt: now }
          : { rejectionReason: reason }),
      };
      await trx.update<Stage>('stages', stage.id, updatedStage);
      const next =
        decision === 'Approved'
          ? stages.find((candidate) => candidate.sequence === stage.sequence + 1)
          : undefined;
      const nextStage = next
        ? await trx.update<Stage>('stages', next.id, { status: 'Awaiting approval' })
        : null;
      const approvedCount = stages.filter((candidate) =>
        candidate.id === stage.id ? decision === 'Approved' : candidate.status === 'Approved',
      ).length;
      await trx.update<StoryRecord>('stories', storyId, {
        progress: approvedCount,
        currentStage: nextStage?.name ?? (decision === 'Approved' ? 'Deployed' : stage.name),
        status: decision === 'Approved' && !nextStage ? 'Deployed' : 'In review',
        updated: now,
      });
      const auditEvent = await this.addAudit(trx, eventType, storyId, user, reason, now, {
        stageId,
        stageName: stage.name,
      });
      return { stage: updatedStage, nextStage, auditEvent };
    });
  }

  async retryStage(storyId: string, stageId: string, reason: string, user: CurrentUser) {
    return this.database.transaction(async (trx) => {
      await trx.lockById('stories', storyId);
      const story = await trx.findById<StoryRecord>('stories', storyId);
      if (!story) throw new NotFoundError('Story', storyId);
      const stage = await trx.findById<Stage>('stages', stageId);
      if (!stage || stage.storyId !== storyId) throw new NotFoundError('Stage', stageId);
      if (stage.status !== 'Rejected')
        throw new ConflictError('Only a rejected stage can be retried');
      const now = new Date().toISOString();
      const updatedStage = await trx.update<Stage>('stages', stageId, {
        status: 'In progress',
        attempt: stage.attempt + 1,
        rejectionReason: undefined,
      });
      if (!updatedStage) throw new NotFoundError('Stage', stageId);
      await trx.update<StoryRecord>('stories', storyId, {
        currentStage: stage.name,
        status: 'In progress',
        updated: now,
      });
      const auditEvent = await this.addAudit(trx, 'Retry started', storyId, user, reason, now, {
        stageId,
        stageName: stage.name,
        previousAttempt: stage.attempt,
        attempt: updatedStage.attempt,
      });
      return { stage: updatedStage, attempt: updatedStage.attempt, auditEvent };
    });
  }

  async getArtifact(storyId: string, artifactId: string): Promise<Artifact> {
    const artifact = await this.database.findById<Artifact>('artifacts', artifactId);
    if (!artifact || artifact.storyId !== storyId) throw new NotFoundError('Artifact', artifactId);
    if (!artifact.blobName) throw new NotFoundError('Artifact content', artifactId);
    return artifact;
  }

  async listAudit(filters: {
    storyId?: string;
    from?: string;
    to?: string;
    eventType?: AuditEventType;
  }): Promise<AuditEvent[]> {
    if (filters.from && filters.to && new Date(filters.from) > new Date(filters.to)) {
      throw new ValidationError('"from" must be earlier than or equal to "to"');
    }
    const events = await this.database.findAll<AuditEvent>('auditEvents', {
      ...(filters.storyId ? { filter: { storyId: filters.storyId } } : {}),
      orderBy: 'timestamp',
      orderDirection: 'desc',
    });
    return events.filter(
      (event) =>
        (!filters.eventType || event.eventType === filters.eventType) &&
        (!filters.from || new Date(event.timestamp) >= new Date(filters.from)) &&
        (!filters.to || new Date(event.timestamp) <= new Date(filters.to)),
    );
  }

  private async addAudit(
    database: IDatabaseService,
    eventType: AuditEventType,
    storyId: string,
    user: CurrentUser,
    reason: string,
    timestamp: string,
    metadata?: Record<string, unknown>,
  ): Promise<AuditEvent> {
    return database.create<AuditEvent>('auditEvents', {
      id: randomUUID(),
      eventType,
      storyId,
      actor: user.name,
      actorId: user.id,
      reason,
      timestamp,
      ...(metadata ? { metadata } : {}),
    });
  }
}
