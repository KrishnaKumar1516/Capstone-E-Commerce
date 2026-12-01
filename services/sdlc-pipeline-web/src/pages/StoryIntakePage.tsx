import {
  Button,
  Card,
  CardHeader,
  Dropdown,
  Field,
  Input,
  Option,
  Text,
  Textarea,
  Title1,
} from '@fluentui/react-components';
import {
  ArrowRightRegular,
  CheckmarkRegular,
  ClockRegular,
  DocumentAddRegular,
} from '@fluentui/react-icons';
import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { CreateStoryInput, StorySource } from '../api/types';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useResource } from '../hooks/useResource';

const initialForm: CreateStoryInput = {
  title: 'US-321 Subscription pause and resume',
  source: 'Jira',
  sourceKey: import.meta.env.VITE_JIRA_PROJECT_KEY ?? 'COM',
  acceptanceCriteria:
    'Customers can pause a subscription for 1–3 billing cycles, with prorated billing and confirmation.',
};
const previewMode = import.meta.env.VITE_API_MODE !== 'live';
const configuredJiraProject = import.meta.env.VITE_JIRA_PROJECT_KEY ?? 'COM';

export function StoryIntakePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<CreateStoryInput>(initialForm);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [titleTouched, setTitleTouched] = useState(false);
  const loadHealth = useCallback(() => api.health(), []);
  const sourceStatus = useResource(loadHealth);

  const titleError =
    form.title.trim().length < 8 ? 'Enter a clear title with at least 8 characters.' : null;
  const keyError =
    form.sourceKey.trim().length < 3 ? 'Enter the issue key from your source.' : null;
  const criteriaError =
    form.acceptanceCriteria.trim().length < 20
      ? 'Add acceptance criteria with at least 20 characters.'
      : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setTitleTouched(true);
    setError(null);
    if (titleError || keyError || criteriaError) return;
    setSaving(true);
    try {
      const created = await api.createStory(form);
      navigate(`/stories/${created.storyId}`, {
        state: { created: true, jiraIssue: created.jiraIssue },
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to start the workflow.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <Text className="eyebrow">SDLC WORKFLOW / NEW STORY</Text>
          <Title1 as="h1">Story intake</Title1>
          <Text className="page-subtitle">
            Bring a product story into the workflow. Review the source details and acceptance
            criteria before starting.
          </Text>
        </div>
        <span className="status-pill status-pill--info">Step 1 of 4 · Story definition</span>
      </div>
      <div className="intake-grid">
        <Card className="content-card intake-form-card">
          <CardHeader
            header={
              <div className="section-title">
                <DocumentAddRegular />
                <div>
                  <Text weight="semibold" size={400}>
                    Story details
                  </Text>
                  <Text className="section-description">
                    Required information for workflow generation.
                  </Text>
                </div>
              </div>
            }
            action={<span className="status-pill status-pill--info">Draft</span>}
          />
          <form className="intake-form" onSubmit={handleSubmit} noValidate>
            <Field
              label="Story title"
              required
              validationState={titleTouched && titleError ? 'error' : 'none'}
              validationMessage={titleTouched ? titleError : undefined}
            >
              <Input
                value={form.title}
                onBlur={() => setTitleTouched(true)}
                onChange={(_event, data) =>
                  setForm((current) => ({ ...current, title: data.value }))
                }
                placeholder="Describe the product change"
              />
            </Field>
            <div className="form-two-column">
              <Field label="Source" required>
                <Dropdown
                  value={form.source}
                  selectedOptions={[form.source]}
                  onOptionSelect={(_event, data) => {
                    const source = data.optionValue as StorySource;
                    setForm((current) => ({
                      ...current,
                      source,
                      ...(source === 'Jira' ? { sourceKey: configuredJiraProject } : {}),
                    }));
                  }}
                >
                  <Option value="Jira">Jira</Option>
                  <Option value="Azure Boards">Azure Boards</Option>
                  <Option value="Manual entry">Manual entry</Option>
                </Dropdown>
              </Field>
              <Field
                label={form.source === 'Jira' ? 'Jira project key' : 'Source key'}
                required
                validationState={submitted && keyError ? 'error' : 'none'}
                validationMessage={submitted ? keyError : undefined}
              >
                <Input
                  disabled={form.source === 'Jira'}
                  value={form.sourceKey}
                  onChange={(_event, data) =>
                    setForm((current) => ({ ...current, sourceKey: data.value }))
                  }
                  placeholder={form.source === 'Jira' ? 'Configured by the server' : 'e.g. COM-321'}
                />
              </Field>
            </div>
            <Field
              label="Acceptance criteria"
              required
              validationState={submitted && criteriaError ? 'error' : 'warning'}
              validationMessage={
                submitted && criteriaError
                  ? criteriaError
                  : 'Include testable, user-observable behavior. This rationale travels with the workflow.'
              }
            >
              <Textarea
                rows={5}
                value={form.acceptanceCriteria}
                onChange={(_event, data) =>
                  setForm((current) => ({ ...current, acceptanceCriteria: data.value }))
                }
                placeholder="What must be true when this story is complete?"
              />
            </Field>
            <Card className="sync-card">
              <CardHeader
                header={
                  <div>
                    <Text weight="semibold">Jira issue creation</Text>
                    <Text className="section-description">
                      A Jira issue is created when a live workflow is submitted.
                    </Text>
                  </div>
                }
                action={
                  <span
                    className={`status-pill ${
                      previewMode
                        ? 'status-pill--info'
                        : sourceStatus.error || sourceStatus.data?.services.jira !== 'configured'
                          ? 'status-pill--danger'
                          : 'status-pill--success'
                    }`}
                  >
                    {previewMode
                      ? 'Preview only'
                      : sourceStatus.error
                        ? 'Unavailable'
                        : sourceStatus.loading
                          ? 'Checking'
                          : sourceStatus.data?.services.jira === 'configured'
                            ? 'Configured'
                            : 'Not configured'}
                  </span>
                }
              />
              {sourceStatus.loading ? (
                <LoadingState label="Checking source connection" />
              ) : sourceStatus.error ? (
                <ErrorState error={sourceStatus.error} retry={sourceStatus.retry} />
              ) : previewMode ? (
                <Text>
                  Preview mode uses local data only. Submitting here will not create a Jira issue.
                </Text>
              ) : sourceStatus.data?.services.jira !== 'configured' ? (
                <Text>
                  Configure Jira credentials and project settings on the API server before
                  submitting a Jira story.
                </Text>
              ) : sourceStatus.data?.services.database === 'unknown' ? (
                <EmptyState
                  title="Source connection needs setup"
                  description="Connect the workspace integration to synchronize the latest story fields."
                  action={
                    <Button appearance="primary" onClick={sourceStatus.retry}>
                      Check connection
                    </Button>
                  }
                />
              ) : (
                <Text>
                  Submitting this story will create a Jira issue in project {configuredJiraProject}.
                  The API checks project permissions when creating it.
                </Text>
              )}
            </Card>
            {error && <ErrorState error={error} retry={() => setError(null)} />}
            <div className="form-action-bar">
              <Text size={200}>Draft saved in this workspace</Text>
              <div className="button-row">
                <Button appearance="secondary" type="button" onClick={() => navigate('/')}>
                  Cancel
                </Button>
                <Button
                  appearance="primary"
                  type="submit"
                  icon={<ArrowRightRegular />}
                  disabled={saving}
                >
                  {saving ? 'Starting workflow…' : 'Start SDLC workflow'}
                </Button>
              </div>
            </div>
          </form>
        </Card>
        <Card className="next-steps-card">
          <CardHeader
            header={
              <div className="section-title">
                <CheckmarkRegular />
                <Text weight="semibold" size={400}>
                  What happens next
                </Text>
              </div>
            }
          />
          <ol className="next-steps">
            <li>
              <span className="step-icon">
                <CheckmarkRegular />
              </span>
              <div>
                <Text weight="semibold">Validate story scope</Text>
                <Text>Check required fields and acceptance criteria.</Text>
              </div>
            </li>
            <li>
              <span className="step-icon">
                <DocumentAddRegular />
              </span>
              <div>
                <Text weight="semibold">Generate SDLC artifacts</Text>
                <Text>Prepare traceable work items from this story.</Text>
              </div>
            </li>
            <li>
              <span className="step-icon">
                <ClockRegular />
              </span>
              <div>
                <Text weight="semibold">Review before handoff</Text>
                <Text>You’ll confirm the generated plan before continuing.</Text>
              </div>
            </li>
          </ol>
          <div className="source-note">
            <Text weight="semibold">Source context stays attached</Text>
            <Text size={200}>
              The Jira reference remains linked so generated work stays connected to its source.
            </Text>
          </div>
        </Card>
      </div>
    </div>
  );
}
