import {
  Button,
  Card,
  CardHeader,
  Field,
  MessageBar,
  MessageBarBody,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  Textarea,
  Title1,
} from '@fluentui/react-components';
import {
  ArrowClockwiseRegular,
  ArrowDownloadRegular,
  CheckmarkRegular,
  CheckmarkCircleRegular,
  ClockRegular,
  DismissRegular,
  DocumentRegular,
  HistoryRegular,
  LockClosedRegular,
  PersonRegular,
} from '@fluentui/react-icons';
import { useCallback, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import type { Stage } from '../api/types';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useResource } from '../hooks/useResource';

type DetailTab = 'overview' | 'artifacts' | 'activity';

function StageBadge({ status }: { status: Stage['status'] }) {
  const tone =
    status === 'Approved'
      ? 'success'
      : status === 'Awaiting approval'
        ? 'warning'
        : status === 'Rejected'
          ? 'danger'
          : 'neutral';
  return <span className={`status-pill status-pill--${tone}`}>{status}</span>;
}

export function StoryDetailPage() {
  const { storyId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const loadStory = useCallback(() => api.getStory(storyId), [storyId]);
  const { data: detail, loading, error, retry } = useResource(loadStory);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(
    location.state?.created
      ? location.state?.jiraIssue?.key
        ? `Story created and linked to Jira issue ${location.state.jiraIssue.key}.`
        : 'Story created. Your workflow is ready for its first review.'
      : null,
  );
  const [saving, setSaving] = useState(false);

  async function decide(action: 'approve' | 'reject' | 'retry') {
    if (reason.trim().length < 8) {
      setActionError('Add a reason of at least 8 characters before recording this decision.');
      return;
    }
    if (!detail) return;
    const stage = detail.stages.find(
      (candidate) => candidate.status === 'Awaiting approval' || candidate.status === 'Rejected',
    );
    if (!stage) {
      setActionError('There is no available stage action for this story.');
      return;
    }
    setSaving(true);
    setActionError(null);
    setActionNotice(null);
    try {
      if (action === 'approve') await api.approveStage(storyId, stage.id, { reason });
      if (action === 'reject') await api.rejectStage(storyId, stage.id, { reason });
      if (action === 'retry') await api.retryStage(storyId, stage.id, { reason });
      setActionNotice(
        action === 'approve'
          ? `${stage.name} approved and recorded in audit history.`
          : action === 'reject'
            ? `${stage.name} rejected and recorded in audit history.`
            : `${stage.name} retry started.`,
      );
      setReason('');
      retry();
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : 'The stage decision could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function previewArtifact(artifactId: string) {
    try {
      const artifact = await api.getArtifact(storyId, artifactId);
      setActionNotice(`Artifact ready to preview: ${artifact.name}`);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Unable to open the artifact.');
    }
  }

  return (
    <div className="page-stack">
      {loading ? (
        <LoadingState label="Loading story details" />
      ) : error || !detail ? (
        <ErrorState error={error ?? 'Story not found.'} retry={retry} />
      ) : detail.stages.length === 0 ? (
        <EmptyState
          title="No workflow details available"
          description="This story has no stage records in the current view."
          action={
            <Button appearance="primary" onClick={() => navigate('/stories/new')}>
              Create a story
            </Button>
          }
        />
      ) : (
        <>
          <div className="breadcrumb">
            <Button appearance="subtle" onClick={() => navigate('/')}>
              Stories
            </Button>
            <span>/</span>
            <Text>{detail.story.id}</Text>
          </div>
          <div className="detail-heading">
            <div>
              <div className="detail-meta">
                <span className="status-pill status-pill--info">{detail.story.id}</span>
                <Text>{detail.story.productArea} &amp; payments</Text>
              </div>
              <Title1 as="h1">{detail.story.title}</Title1>
              <Text className="page-subtitle">{detail.story.description}</Text>
            </div>
            <Button
              appearance="secondary"
              icon={<HistoryRegular />}
              onClick={() => navigate('/audit')}
            >
              View audit history
            </Button>
          </div>

          {actionNotice && (
            <MessageBar intent="success">
              <MessageBarBody>
                {actionNotice}
                {location.state?.jiraIssue?.url && (
                  <>
                    {' '}
                    <a href={location.state.jiraIssue.url} target="_blank" rel="noreferrer">
                      Open Jira issue
                    </a>
                  </>
                )}
              </MessageBarBody>
            </MessageBar>
          )}
          {actionError && <ErrorState error={actionError} retry={() => setActionError(null)} />}

          <section className="stage-overview" aria-label="Approval status">
            {detail.stages.slice(0, 3).map((stage) => (
              <Card key={stage.id} className="stage-card">
                <div className="stage-label">
                  <Text className="kpi-label">{stage.name}</Text>
                  {stage.status === 'Approved' ? (
                    <CheckmarkCircleRegular />
                  ) : stage.status === 'Locked' ? (
                    <LockClosedRegular />
                  ) : (
                    <ClockRegular />
                  )}
                </div>
                <StageBadge status={stage.status} />
                <Text size={200}>
                  {stage.status === 'Approved'
                    ? 'Approved Dec 1, 2026'
                    : stage.status === 'Awaiting approval'
                      ? 'Pending your review'
                      : 'Unlocks after prior gate'}
                </Text>
              </Card>
            ))}
            <Card className="stage-card owner-card">
              <div className="stage-label">
                <Text className="kpi-label">Story owner</Text>
                <PersonRegular />
              </div>
              <Text weight="semibold">{detail.story.owner}</Text>
              <Text size={200}>Product · Updated today</Text>
            </Card>
          </section>

          <TabList
            selectedValue={activeTab}
            onTabSelect={(_event, data) => setActiveTab(data.value as DetailTab)}
            className="detail-tabs"
          >
            <Tab value="overview">Overview</Tab>
            <Tab value="artifacts">
              Artifacts <span className="tab-count">{detail.artifacts.length}</span>
            </Tab>
            <Tab value="activity">Activity</Tab>
          </TabList>

          {activeTab === 'overview' && (
            <div className="detail-columns">
              <Card className="content-card">
                <CardHeader
                  header={
                    <div className="section-title">
                      <DocumentRegular />
                      <Text weight="semibold" size={400}>
                        Story summary
                      </Text>
                    </div>
                  }
                  action={
                    <StageBadge
                      status={detail.story.status === 'Deployed' ? 'Approved' : 'Awaiting approval'}
                    />
                  }
                />
                <div className="detail-summary">
                  <div>
                    <Text className="summary-label">User story</Text>
                    <Text>{detail.story.userStory}</Text>
                  </div>
                  <div>
                    <Text className="summary-label">Business outcome</Text>
                    <Text>{detail.story.businessOutcome}</Text>
                  </div>
                  <div className="summary-facts">
                    <div>
                      <Text className="summary-label">Priority</Text>
                      <Text weight="semibold">{detail.story.priority}</Text>
                    </div>
                    <div>
                      <Text className="summary-label">Target release</Text>
                      <Text weight="semibold">{detail.story.targetRelease}</Text>
                    </div>
                  </div>
                </div>
              </Card>
              <Card className="content-card approval-card">
                <CardHeader
                  header={
                    <div className="section-title">
                      <CheckmarkRegular />
                      <Text weight="semibold" size={400}>
                        Technical design approval
                      </Text>
                    </div>
                  }
                  action={
                    <StageBadge
                      status={
                        detail.stages.find((stage) => stage.status === 'Awaiting approval')
                          ?.status ?? 'Locked'
                      }
                    />
                  }
                />
                <div className="approval-reviewer">
                  <span className="reviewer-avatar">MC</span>
                  <div>
                    <Text weight="semibold">Maya Chen</Text>
                    <Text size={200}>Product owner · Reviewer</Text>
                  </div>
                </div>
                <div className="latest-action">
                  <Text className="summary-label">Latest action</Text>
                  <Text weight="semibold">Maya Chen approved Requirements</Text>
                  <Text size={200}>2026-12-01 at 09:42 UTC</Text>
                </div>
                <Field
                  label="Reason"
                  required
                  validationState={
                    reason.trim().length > 0 && reason.trim().length < 8 ? 'error' : 'warning'
                  }
                  validationMessage={
                    reason.trim().length > 0 && reason.trim().length < 8
                      ? 'Use at least 8 characters.'
                      : 'Required for approval or rejection. This will be recorded in audit history.'
                  }
                >
                  <Textarea
                    rows={3}
                    value={reason}
                    onChange={(_event, data) => setReason(data.value)}
                    placeholder="Add the required rationale for your decision…"
                  />
                </Field>
                <div className="button-row decision-actions">
                  {detail.stages.some((stage) => stage.status === 'Rejected') && (
                    <Button
                      appearance="secondary"
                      icon={<ArrowClockwiseRegular />}
                      onClick={() => void decide('retry')}
                      disabled={saving}
                    >
                      Retry stage
                    </Button>
                  )}
                  <Button
                    appearance="secondary"
                    className="reject-button"
                    icon={<DismissRegular />}
                    onClick={() => void decide('reject')}
                    disabled={saving}
                  >
                    Reject
                  </Button>
                  <Button
                    appearance="primary"
                    icon={<CheckmarkRegular />}
                    onClick={() => void decide('approve')}
                    disabled={saving}
                  >
                    Approve design
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {activeTab === 'artifacts' && (
            <ArtifactTable artifacts={detail.artifacts} onPreview={previewArtifact} />
          )}
          {activeTab === 'activity' && (
            <Card className="content-card">
              <CardHeader
                header={
                  <div className="section-title">
                    <HistoryRegular />
                    <Text weight="semibold" size={400}>
                      Latest activity
                    </Text>
                  </div>
                }
              />
              {detail.audit.length ? (
                detail.audit.map((event) => (
                  <div className="activity-row" key={event.id}>
                    <span className="activity-marker" />
                    <div>
                      <Text weight="semibold">{event.eventType}</Text>
                      <Text>{event.reason}</Text>
                      <Text size={200}>
                        {event.actor} · {event.timestamp}
                      </Text>
                    </div>
                  </div>
                ))
              ) : (
                <Text className="empty-inline">No activity recorded for this story yet.</Text>
              )}
            </Card>
          )}

          {activeTab === 'overview' && (
            <ArtifactTable artifacts={detail.artifacts} onPreview={previewArtifact} />
          )}
        </>
      )}
    </div>
  );
}

function ArtifactTable({
  artifacts,
  onPreview,
}: {
  artifacts: Array<{
    id: string;
    name: string;
    stage: string;
    status: string;
    updated: string;
    owner: string;
    verification: string;
  }>;
  onPreview: (id: string) => void;
}) {
  return (
    <Card className="content-card">
      <CardHeader
        header={
          <div className="section-title">
            <DocumentRegular />
            <div>
              <Text weight="semibold" size={400}>
                Story artifacts
              </Text>
              <Text className="section-description">
                {artifacts.length} files · Updated Dec 1, 2026
              </Text>
            </div>
          </div>
        }
      />
      {artifacts.length ? (
        <div className="table-scroll">
          <Table size="small" aria-label="Story artifacts">
            <TableHeader>
              <TableRow>
                <TableHeaderCell>Artifact</TableHeaderCell>
                <TableHeaderCell>Stage</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Last updated</TableHeaderCell>
                <TableHeaderCell>Owner</TableHeaderCell>
                <TableHeaderCell>Verification</TableHeaderCell>
                <TableHeaderCell>Action</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {artifacts.map((artifact) => (
                <TableRow key={artifact.id}>
                  <TableCell>
                    <Button
                      appearance="subtle"
                      icon={<DocumentRegular />}
                      onClick={() => onPreview(artifact.id)}
                    >
                      {artifact.name}
                    </Button>
                  </TableCell>
                  <TableCell>{artifact.stage}</TableCell>
                  <TableCell>
                    <span
                      className={`status-pill ${artifact.status === 'Approved' ? 'status-pill--success' : artifact.status === 'Awaiting approval' ? 'status-pill--warning' : 'status-pill--neutral'}`}
                    >
                      {artifact.status}
                    </span>
                  </TableCell>
                  <TableCell>{artifact.updated}</TableCell>
                  <TableCell>{artifact.owner}</TableCell>
                  <TableCell>{artifact.verification}</TableCell>
                  <TableCell>
                    <Button
                      appearance="subtle"
                      icon={<ArrowDownloadRegular />}
                      aria-label={`Preview ${artifact.name}`}
                      onClick={() => onPreview(artifact.id)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Text className="empty-inline">
          Artifacts will appear here as each workflow stage completes.
        </Text>
      )}
    </Card>
  );
}
