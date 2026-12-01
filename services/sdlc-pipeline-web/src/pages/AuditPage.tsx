import {
  Button,
  Card,
  CardHeader,
  Dropdown,
  Field,
  Input,
  Option,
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
  ArrowDownloadRegular,
  ArrowRightRegular,
  CalendarRegular,
  ClockRegular,
  DocumentRegular,
  FilterRegular,
  HistoryRegular,
  TableSimpleRegular,
} from '@fluentui/react-icons';
import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { AuditEvent, AuditEventType } from '../api/types';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useResource } from '../hooks/useResource';

const eventTypes: AuditEventType[] = [
  'Stage approved',
  'Artifact rejected',
  'Retry started',
  'Jira issue linked',
  'GitHub branch created',
];

export function AuditPage() {
  const navigate = useNavigate();
  const [storyFilter, setStoryFilter] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [activeFilters, setActiveFilters] = useState({ storyId: '', eventType: '' });
  const loadEvents = useCallback(
    () =>
      api.listAuditEvents({
        storyId: activeFilters.storyId || undefined,
        eventType: activeFilters.eventType
          ? (activeFilters.eventType as AuditEventType)
          : undefined,
      }),
    [activeFilters],
  );
  const { data: events, loading, error, retry } = useResource(loadEvents);

  const visibleEvents = events ?? [];
  const filtered = Boolean(activeFilters.storyId || activeFilters.eventType);
  const summaryCount = filtered ? visibleEvents.length : 248;

  function applyFilters() {
    setActiveFilters({ storyId: storyFilter.trim().toUpperCase(), eventType: eventFilter });
  }

  function exportEvents() {
    const csvRows = [
      ['Event', 'Story', 'Actor', 'Reason', 'Timestamp'],
      ...visibleEvents.map((event) => [
        event.eventType,
        event.storyId,
        event.actor,
        event.reason,
        event.timestamp,
      ]),
    ];
    const csv = csvRows
      .map((row) => row.map((field) => `"${field.replaceAll('"', '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'northstar-audit-history.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const eventSummary = useMemo(() => `${visibleEvents.length} shown`, [visibleEvents.length]);

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <Text className="eyebrow">GOVERNANCE / ACTIVITY</Text>
          <Title1 as="h1">Audit history</Title1>
          <Text className="page-subtitle">
            A clear, chronological record of story decisions and delivery changes.
          </Text>
        </div>
        <Button appearance="primary" icon={<ArrowDownloadRegular />} onClick={exportEvents}>
          Export audit
        </Button>
      </div>
      <section className="kpi-grid" aria-label="Audit summary">
        <Kpi label="Recorded events" value={String(summaryCount)} icon={<TableSimpleRegular />} />
        <Kpi label="This week" value="36" icon={<CalendarRegular />} />
        <Kpi label="Stories tracked" value="18" icon={<DocumentRegular />} />
        <Kpi label="Last activity" value="09:42 UTC" icon={<ClockRegular />} />
      </section>
      <Card className="content-card">
        <CardHeader
          header={
            <div className="section-title">
              <HistoryRegular />
              <div>
                <Text weight="semibold" size={400}>
                  Recent activity
                </Text>
                <Text className="section-description">
                  Latest events across your delivery workspace
                </Text>
              </div>
            </div>
          }
          action={
            <span className="status-pill status-pill--info">Audit trail · {eventSummary}</span>
          }
        />
        <div className="filter-toolbar">
          <Field label="Story" size="small">
            <Input
              value={storyFilter}
              onChange={(_event, data) => setStoryFilter(data.value)}
              placeholder="e.g. US-284"
            />
          </Field>
          <Field label="Event type" size="small">
            <Dropdown
              value={eventFilter || 'All event types'}
              selectedOptions={eventFilter ? [eventFilter] : []}
              onOptionSelect={(_event, data) => setEventFilter(data.optionValue ?? '')}
            >
              <Option value="">All event types</Option>
              {eventTypes.map((type) => (
                <Option key={type} value={type}>
                  {type}
                </Option>
              ))}
            </Dropdown>
          </Field>
          <Button appearance="secondary" icon={<FilterRegular />} onClick={applyFilters}>
            Apply filters
          </Button>
          {filtered && (
            <Button
              appearance="subtle"
              onClick={() => {
                setStoryFilter('');
                setEventFilter('');
                setActiveFilters({ storyId: '', eventType: '' });
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
        {loading ? (
          <LoadingState label="Loading audit events" />
        ) : error ? (
          <ErrorState error={error} retry={retry} />
        ) : visibleEvents.length ? (
          <div className="table-scroll">
            <Table size="small" aria-label="Audit events">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Event</TableHeaderCell>
                  <TableHeaderCell>Story</TableHeaderCell>
                  <TableHeaderCell>Actor</TableHeaderCell>
                  <TableHeaderCell>Reason</TableHeaderCell>
                  <TableHeaderCell>Timestamp</TableHeaderCell>
                  <TableHeaderCell>Actions</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleEvents.map((event: AuditEvent) => (
                  <TableRow key={event.id}>
                    <TableCell>
                      <span
                        className={`status-pill ${event.eventType === 'Stage approved' ? 'status-pill--success' : event.eventType === 'Artifact rejected' ? 'status-pill--danger' : 'status-pill--info'}`}
                      >
                        {event.eventType}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Button
                        appearance="subtle"
                        onClick={() => navigate(`/stories/${event.storyId}`)}
                      >
                        {event.storyId}
                      </Button>
                    </TableCell>
                    <TableCell>{event.actor}</TableCell>
                    <TableCell>{event.reason}</TableCell>
                    <TableCell>
                      <time>{event.timestamp}</time>
                    </TableCell>
                    <TableCell>
                      <Button
                        appearance="subtle"
                        icon={<ArrowRightRegular />}
                        aria-label={`View ${event.eventType} for ${event.storyId}`}
                        onClick={() => navigate(`/stories/${event.storyId}`)}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            title={filtered ? 'No events match these filters' : 'No audit events yet'}
            description={
              filtered
                ? 'Try adjusting the story or event type to see more activity.'
                : 'Story approvals, retries, and external actions will appear here.'
            }
            action={
              filtered ? (
                <Button
                  appearance="secondary"
                  onClick={() => {
                    setStoryFilter('');
                    setEventFilter('');
                    setActiveFilters({ storyId: '', eventType: '' });
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        )}
        <div className="table-footer">
          <Text size={200}>
            Showing {visibleEvents.length} of {filtered ? visibleEvents.length : 248} events
          </Text>
          <div className="button-row">
            <Button appearance="secondary" disabled>
              Previous
            </Button>
            <Button appearance="secondary" disabled={!visibleEvents.length}>
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Kpi({ label, value, icon }: { label: string; value: string; icon: React.ReactElement }) {
  return (
    <Card className="kpi-card">
      <span className="audit-kpi-icon">{icon}</span>
      <Text className="kpi-label">{label}</Text>
      <Text className="kpi-value">{value}</Text>
    </Card>
  );
}
