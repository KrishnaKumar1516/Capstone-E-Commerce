import {
  Button,
  Card,
  CardHeader,
  ProgressBar,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  Title1,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowRightRegular,
  CheckmarkCircleRegular,
  ClockRegular,
  DocumentRegular,
  HistoryRegular,
  PulseRegular,
} from '@fluentui/react-icons';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Story } from '../api/types';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useResource } from '../hooks/useResource';

function StagePill({ stage }: { stage: string }) {
  const className =
    stage === 'Deployed'
      ? 'status-pill status-pill--success'
      : stage.includes('Review')
        ? 'status-pill status-pill--warning'
        : 'status-pill status-pill--info';
  return <span className={className}>{stage}</span>;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const loadStories = useCallback(() => api.listStories(), []);
  const { data: stories, loading, error, retry } = useResource(loadStories);

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <Text className="eyebrow">WORKSPACE / OVERVIEW</Text>
          <Title1 as="h1">Pipeline dashboard</Title1>
          <Text className="page-subtitle">Track story progress from intake to delivery.</Text>
        </div>
        <Button appearance="primary" icon={<AddRegular />} onClick={() => navigate('/stories/new')}>
          Create story
        </Button>
      </div>

      <section className="hero-panel" aria-label="Pipeline overview">
        <svg
          className="hero-mesh"
          aria-hidden="true"
          viewBox="0 0 800 400"
          preserveAspectRatio="none"
        >
          <path
            d="M370 400C410 300 440 210 485 145S590 50 800 0M450 400C480 300 515 210 555 150S650 65 800 35M530 400C555 300 585 225 625 170S705 100 800 85M610 400C625 320 650 250 685 205S750 150 800 140M370 0C425 75 475 110 535 128S660 150 800 155M340 65C410 120 465 150 525 165S660 190 800 205M320 135C390 175 445 195 515 210S665 235 800 260M300 215C380 245 450 260 520 275S670 310 800 340"
            fill="none"
            stroke="white"
            strokeOpacity=".56"
            strokeWidth="1"
          />
          <circle cx="554" cy="150" r="3" fill="white" fillOpacity=".75" />
          <circle cx="625" cy="210" r="2.5" fill="white" fillOpacity=".62" />
          <circle cx="485" cy="145" r="2.5" fill="white" fillOpacity=".62" />
        </svg>
        <div className="hero-copy">
          <Text className="hero-eyebrow">● DELIVERY WORKSPACE</Text>
          <Title1>
            Make every stage <span>count.</span>
          </Title1>
          <Text>One clear, auditable path from customer need to production delivery.</Text>
          <div className="hero-actions">
            <Button appearance="primary" onClick={() => navigate('/stories/new')}>
              Start a story
            </Button>
            <Button appearance="secondary" onClick={() => navigate('/audit')}>
              Review activity
            </Button>
          </div>
        </div>
        <div className="hero-aside">
          <div className="hero-orbit">
            <PulseRegular />
          </div>
          <Text size={200}>PIPELINE HEALTH</Text>
          <Text className="hero-metric">On track</Text>
          <Text size={200}>12 stories moving through the workflow</Text>
        </div>
      </section>

      <section className="kpi-grid" aria-label="Pipeline key metrics">
        <Kpi
          label="Active stories"
          value="12"
          caption="+2 this week"
          icon={<DocumentRegular />}
          tone="blue"
        />
        <Kpi
          label="In review"
          value="5"
          caption="Across 3 teams"
          icon={<ClockRegular />}
          tone="amber"
        />
        <Kpi
          label="Ready to build"
          value="3"
          caption="All requirements met"
          icon={<CheckmarkCircleRegular />}
          tone="teal"
        />
        <Kpi
          label="Deployed this month"
          value="8"
          caption="On track"
          icon={<PulseRegular />}
          tone="green"
        />
      </section>

      <Card className="content-card" aria-labelledby="recent-stories">
        <CardHeader
          header={
            <div className="section-title">
              <DocumentRegular />
              <div>
                <Text weight="semibold" size={400} id="recent-stories">
                  Recent stories
                </Text>
                <Text className="section-description">
                  A live view of work moving through your pipeline.
                </Text>
              </div>
            </div>
          }
          action={
            <Button appearance="secondary" onClick={() => navigate('/stories/US-284')}>
              View all stories <ArrowRightRegular />
            </Button>
          }
        />
        {loading ? (
          <LoadingState label="Loading stories" />
        ) : error ? (
          <ErrorState error={error} retry={retry} />
        ) : stories?.length ? (
          <div className="table-scroll">
            <Table size="small" aria-label="Recent pipeline stories">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Story</TableHeaderCell>
                  <TableHeaderCell>Product area</TableHeaderCell>
                  <TableHeaderCell>Current stage</TableHeaderCell>
                  <TableHeaderCell>Progress</TableHeaderCell>
                  <TableHeaderCell>Last updated</TableHeaderCell>
                  <TableHeaderCell aria-label="Open story" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {stories.map((story: Story) => (
                  <TableRow
                    key={story.id}
                    className="story-row"
                    onClick={() => navigate(`/stories/${story.id}`)}
                  >
                    <TableCell>
                      <Button appearance="subtle" className="story-link">
                        {story.id} {story.title}
                      </Button>
                    </TableCell>
                    <TableCell>{story.productArea}</TableCell>
                    <TableCell>
                      <StagePill stage={story.currentStage} />
                    </TableCell>
                    <TableCell>
                      <div className="progress-cell">
                        <Text>
                          {story.progress} of {story.totalStages}
                        </Text>
                        <ProgressBar value={story.progress / story.totalStages} />
                        <Text size={200}>
                          {Math.round((story.progress / story.totalStages) * 100)}% complete
                        </Text>
                      </div>
                    </TableCell>
                    <TableCell>{story.updated}</TableCell>
                    <TableCell>
                      <Button
                        appearance="subtle"
                        icon={<ArrowRightRegular />}
                        aria-label={`Open ${story.id}`}
                        onClick={() => navigate(`/stories/${story.id}`)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            title="No stories in the pipeline"
            description="Capture a customer need and start a traceable workflow."
            action={
              <Button
                appearance="primary"
                icon={<AddRegular />}
                onClick={() => navigate('/stories/new')}
              >
                Create your first story
              </Button>
            }
          />
        )}
      </Card>

      <section className="action-grid" aria-label="Pipeline actions">
        <Card className="action-card">
          <CardHeader
            header={
              <div className="section-title">
                <AddRegular />
                <Text weight="semibold" size={400}>
                  Keep work moving
                </Text>
              </div>
            }
          />
          <Text>
            Capture a customer need and turn it into a clear, reviewable story for your team.
          </Text>
          <Button
            appearance="primary"
            icon={<AddRegular />}
            onClick={() => navigate('/stories/new')}
          >
            Create story
          </Button>
        </Card>
        <Card className="action-card">
          <CardHeader
            header={
              <div className="section-title">
                <HistoryRegular />
                <Text weight="semibold" size={400}>
                  Review activity
                </Text>
              </div>
            }
          />
          <Text>
            Keep decisions transparent with a complete record of story updates and approvals.
          </Text>
          <Button appearance="subtle" icon={<HistoryRegular />} onClick={() => navigate('/audit')}>
            Open audit history <ArrowRightRegular />
          </Button>
        </Card>
      </section>
    </div>
  );
}

function Kpi({
  label,
  value,
  caption,
  icon,
  tone,
}: {
  label: string;
  value: string;
  caption: string;
  icon: React.ReactElement;
  tone: string;
}) {
  return (
    <Card className="kpi-card">
      <div className={`kpi-icon kpi-icon--${tone}`}>{icon}</div>
      <Text className="kpi-label">{label}</Text>
      <Text className="kpi-value">{value}</Text>
      <Text className="kpi-caption">{caption}</Text>
    </Card>
  );
}
