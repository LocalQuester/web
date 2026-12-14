import { removeBackground } from './background-removal';

const scope = self as unknown as Worker;

scope.addEventListener('message', async ({ data: { id, blob } }: MessageEvent<{ id: number; blob: Blob }>) => {
  try {
    const result = await removeBackground(blob, (key, current, total) => scope.postMessage({ id, type: 'progress', key, current, total }));
    scope.postMessage({ id, type: 'done', blob: result });
  } catch (error) {
    scope.postMessage({ id, type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
});
scope.postMessage({ type: 'ready' });
