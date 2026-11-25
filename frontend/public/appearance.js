try {
  const appearance = localStorage.getItem('tkeeper.appearance');
  if (appearance === 'light' || appearance === 'dark') document.documentElement.dataset.theme = appearance;
} catch {}
