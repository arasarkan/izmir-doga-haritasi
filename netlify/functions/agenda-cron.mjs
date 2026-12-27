// Haber beslemeleri birkaç saatte bir döndüğü için gündemi ziyaretçi olmasa da tazeler.
export default async () => {
  const r = await fetch(`${process.env.URL}/api/agenda?t=${Date.now()}`);
  console.log('Gündem yenilendi:', r.status);
};

export const config = { schedule: '@hourly' };
