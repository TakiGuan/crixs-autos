export default ({ mode }: { mode?: string }) => {
  if (mode && mode !== 'preview' && mode !== 'production') throw new Error('Unknown deployment mode');
  const preview = mode !== 'production';
  return {
    worker: {
      name: preview ? 'crixs-home-preview' : 'crixs-home',
      compatibilityDate: '2026-12-01',
      domains: [preview ? 'preview.crixs.autos' : 'crixs.autos'],
      workersDev: !preview,
    },
  };
};
