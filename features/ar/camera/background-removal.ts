const MODULE_URL = '/vendor/imgly-background-removal-1.7.0/index.mjs';
const PUBLIC_PATH = 'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/';

export type Progress = (key: string, current: number, total: number) => void;

let modulePromise: Promise<{ removeBackground(blob: Blob, options: object): Promise<Blob> }> | null = null;

export async function removeBackground(blob: Blob, progress: Progress) {
  modulePromise ??= import(/* webpackIgnore: true */ MODULE_URL).catch((error) => { modulePromise = null; throw error; });
  const { removeBackground: run } = await modulePromise;
  return run(blob, { publicPath: PUBLIC_PATH, model: 'isnet_quint8', output: { format: 'image/png' }, progress });
}
