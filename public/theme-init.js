// Runs before first paint (loaded synchronously in <head>) to apply the
// persisted theme without a flash of the wrong colour scheme.
(function () {
  try {
    var raw = localStorage.getItem('scout-chat-storage');
    var theme = raw ? JSON.parse(raw).state.theme : 'dark';
    var dark =
      theme === 'dark' ||
      (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  } catch (e) {
    document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = 'dark';
  }
})();
