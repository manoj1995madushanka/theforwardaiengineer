// Runs before first paint. A file, because the security policy blocks inline scripts.
try {
  const t = localStorage.getItem('theme');
  if (t) document.documentElement.dataset.theme = t;
} catch {}
