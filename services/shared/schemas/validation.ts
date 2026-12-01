import { z } from 'zod';

const storyIdentifier = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, 'Identifier contains unsupported characters');

export const createStorySchema = z.object({
  title: z.string().trim().min(3).max(200),
  source: z.enum(['Jira', 'Azure Boards', 'Manual entry']),
  sourceKey: z.string().trim().min(2).max(100),
  acceptanceCriteria: z.string().trim().min(10).max(10000),
});

export const storyIdParamsSchema = z.object({ storyId: storyIdentifier });
export const stageParamsSchema = z.object({
  storyId: storyIdentifier,
  stageId: storyIdentifier,
});
export const artifactParamsSchema = z.object({
  storyId: storyIdentifier,
  artifactId: storyIdentifier,
});

export const stageActionSchema = z.object({
  reason: z.string().trim().min(3).max(2000),
});

export const auditQuerySchema = z.object({
  storyId: storyIdentifier.optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  eventType: z
    .enum([
      'Stage approved',
      'Artifact rejected',
      'Retry started',
      'Jira issue linked',
      'GitHub branch created',
    ])
    .optional(),
});

export const createAccountSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

export type CreateStoryInput = z.infer<typeof createStorySchema>;
export type StageActionInput = z.infer<typeof stageActionSchema>;
export type AuditQuery = z.infer<typeof auditQuerySchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
