import { Button, Text } from '@fluentui/react-components';
import { getPreviewState, setPreviewState, type PreviewDataState } from '../api/previewState';

const states: PreviewDataState[] = ['data', 'loading', 'empty', 'error'];

export function PreviewStateSwitcher() {
  if (!import.meta.env.DEV) return null;
  const active = getPreviewState();
  return (
    <aside className="preview-switcher" aria-label="Preview data state">
      <Text weight="semibold">Preview state</Text>
      <div className="preview-state-buttons">
        {states.map((state) => (
          <Button
            key={state}
            size="small"
            appearance={state === active ? 'primary' : 'secondary'}
            aria-pressed={state === active}
            onClick={() => {
              setPreviewState(state);
              window.location.reload();
            }}
          >
            {state}
          </Button>
        ))}
      </div>
    </aside>
  );
}
