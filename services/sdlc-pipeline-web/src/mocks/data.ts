import type { AuditEvent, Artifact, Stage, Story, StoryDetail } from '../api/types';

export const initialStories: Story[] = [
  {
    id: 'US-284',
    title: 'Checkout recovery',
    productArea: 'Commerce',
    currentStage: 'Architecture Review',
    progress: 3,
    totalStages: 6,
    updated: '28 min ago',
    status: 'In review',
  },
  {
    id: 'US-317',
    title: 'Return eligibility',
    productArea: 'Orders',
    currentStage: 'Implementation',
    progress: 4,
    totalStages: 6,
    updated: '1 hr ago',
    status: 'In progress',
  },
  {
    id: 'US-295',
    title: 'B2B invoice approval',
    productArea: 'Admin',
    currentStage: 'Requirements Review',
    progress: 2,
    totalStages: 6,
    updated: '3 hrs ago',
    status: 'In review',
  },
  {
    id: 'US-302',
    title: 'Live inventory alert',
    productArea: 'Catalog',
    currentStage: 'Deployed',
    progress: 6,
    totalStages: 6,
    updated: 'Yesterday',
    status: 'Deployed',
  },
];

export const checkoutStages: Stage[] = [
  {
    id: 'requirements',
    name: 'Requirements',
    status: 'Approved',
    description: 'Customer outcomes, acceptance criteria, and scope.',
  },
  {
    id: 'technical-design',
    name: 'Technical Design',
    status: 'Awaiting approval',
    description: 'Architecture decisions and implementation approach.',
  },
  {
    id: 'implementation',
    name: 'Implementation',
    status: 'Locked',
    description: 'Code changes, tests, and review evidence.',
  },
  {
    id: 'quality-review',
    name: 'Quality Review',
    status: 'Locked',
    description: 'Validation against acceptance criteria.',
  },
  {
    id: 'release-readiness',
    name: 'Release Readiness',
    status: 'Locked',
    description: 'Deployment and operational readiness.',
  },
  {
    id: 'deployed',
    name: 'Deployed',
    status: 'Locked',
    description: 'Production rollout and post-release checks.',
  },
];

export const checkoutArtifacts: Artifact[] = [
  {
    id: 'requirements',
    name: 'requirements.md',
    stage: 'Requirements',
    status: 'Approved',
    updated: 'Dec 1, 2026 · 09:42 UTC',
    owner: 'Maya Chen',
    verification: 'Verified',
  },
  {
    id: 'technical-design',
    name: 'technical-design.md',
    stage: 'Technical Design',
    status: 'Awaiting approval',
    updated: 'Dec 1, 2026 · 09:38 UTC',
    owner: 'Jordan Lee',
    verification: 'Verification failed',
  },
  {
    id: 'implementation-plan',
    name: 'implementation-plan.md',
    stage: 'Implementation',
    status: 'Locked',
    updated: 'Nov 30, 2026 · 16:20 UTC',
    owner: 'Platform team',
    verification: 'Not started',
  },
];

export const initialAuditEvents: AuditEvent[] = [
  {
    id: 'audit-1',
    eventType: 'Stage approved',
    storyId: 'US-284',
    actor: 'Maya Chen',
    reason: 'Acceptance criteria complete',
    timestamp: '2026-12-01 09:42 UTC',
  },
  {
    id: 'audit-2',
    eventType: 'Artifact rejected',
    storyId: 'US-295',
    actor: 'Leo Martins',
    reason: 'Missing rollback criteria',
    timestamp: '2026-12-01 08:17 UTC',
  },
  {
    id: 'audit-3',
    eventType: 'Retry started',
    storyId: 'US-295',
    actor: 'Leo Martins',
    reason: 'Added rollback criteria',
    timestamp: '2026-12-01 08:31 UTC',
  },
  {
    id: 'audit-4',
    eventType: 'Jira issue linked',
    storyId: 'US-317',
    actor: 'System',
    reason: 'COM-317 synchronized',
    timestamp: '2026-11-30 16:20 UTC',
  },
  {
    id: 'audit-5',
    eventType: 'GitHub branch created',
    storyId: 'US-284',
    actor: 'Copilot',
    reason: 'feature/us-284-checkout-recovery',
    timestamp: '2026-11-30 15:06 UTC',
  },
];

export const checkoutDetail: StoryDetail = {
  story: {
    ...initialStories[0],
    productArea: 'Checkout',
    description:
      'Help shoppers recover from an interrupted checkout and complete their purchase without losing cart context.',
    userStory:
      'As a shopper whose checkout was interrupted, I want my cart and progress preserved so I can finish my purchase quickly and confidently.',
    businessOutcome:
      'Reduce preventable checkout abandonment while maintaining a secure, transparent payment experience.',
    priority: 'P1 · High',
    targetRelease: '2026.12 · Winter',
    owner: 'Maya Chen',
    source: 'Jira',
    sourceKey: 'COM-284',
  },
  stages: checkoutStages,
  artifacts: checkoutArtifacts,
  audit: [initialAuditEvents[0]],
};

export function createStoryDetail(story: Story): StoryDetail {
  return {
    story: {
      ...story,
      description: 'A new story submitted to the SDLC workflow for review and traceable delivery.',
      userStory: story.title,
      businessOutcome: 'Deliver the requested product outcome with clear acceptance criteria.',
      priority: 'P2 · Normal',
      targetRelease: 'Unscheduled',
      owner: 'Alex Morgan',
      source: 'Manual entry',
      sourceKey: story.id,
    },
    stages: checkoutStages.map((stage, index) => ({
      ...stage,
      status: index === 0 ? 'Awaiting approval' : 'Locked',
    })),
    artifacts: [],
    audit: [],
  };
}
