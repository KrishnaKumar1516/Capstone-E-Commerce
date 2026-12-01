import {
  Button,
  Card,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Skeleton,
  SkeletonItem,
  Text,
  Title3,
} from '@fluentui/react-components';
import { ArrowClockwiseRegular, BoxRegular } from '@fluentui/react-icons';
import type { ReactNode } from 'react';

export function LoadingState({ label = 'Loading pipeline data' }: { label?: string }) {
  return (
    <Card className="state-card" aria-label={label} aria-busy="true">
      <Skeleton aria-hidden="true">
        <SkeletonItem className="skeleton-line skeleton-wide" />
        <SkeletonItem className="skeleton-line" />
        <SkeletonItem className="skeleton-line skeleton-medium" />
      </Skeleton>
      <Text>{label}…</Text>
    </Card>
  );
}

export function ErrorState({ error, retry }: { error: string; retry: () => void }) {
  return (
    <MessageBar intent="error" className="error-state">
      <MessageBarBody>
        <MessageBarTitle>We couldn’t load this view</MessageBarTitle>
        {error}
        <Button appearance="secondary" icon={<ArrowClockwiseRegular />} onClick={retry}>
          Try again
        </Button>
      </MessageBarBody>
    </MessageBar>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card className="empty-state">
      <BoxRegular className="empty-state__icon" />
      <Title3 as="h3">{title}</Title3>
      <Text>{description}</Text>
      {action}
    </Card>
  );
}
