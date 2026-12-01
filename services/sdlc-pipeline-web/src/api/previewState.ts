export type PreviewDataState = 'data' | 'loading' | 'empty' | 'error';

const validStates: PreviewDataState[] = ['data', 'loading', 'empty', 'error'];
const storageKey = 'previewState';

function isPreviewState(value: string | null): value is PreviewDataState {
  return value !== null && validStates.includes(value as PreviewDataState);
}

export function getPreviewState(): PreviewDataState {
  if (!import.meta.env.DEV) return 'data';
  const queryState = new URLSearchParams(window.location.search).get('previewState');
  if (isPreviewState(queryState)) return queryState;
  const storedState = window.localStorage.getItem(storageKey);
  return isPreviewState(storedState) ? storedState : 'data';
}

export function setPreviewState(state: PreviewDataState): void {
  window.localStorage.setItem(storageKey, state);
  const url = new URL(window.location.href);
  url.searchParams.set('previewState', state);
  window.history.replaceState({}, '', url);
}

export async function honorPreviewState<T>(data: T, emptyValue: T): Promise<T> {
  const state = getPreviewState();
  if (state === 'loading') await new Promise<void>((resolve) => window.setTimeout(resolve, 1800));
  if (state === 'error')
    throw new Error('The pipeline service could not be reached. Please try again.');
  return state === 'empty' ? emptyValue : data;
}
