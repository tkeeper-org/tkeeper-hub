import { analyzeEdict } from '../../util/edict-language.ts';

self.onmessage = (event: MessageEvent<{ source: string; revision: number }>) => {
  const { source, revision } = event.data;

  self.postMessage({ source, revision, analysis: analyzeEdict(source) });
};
