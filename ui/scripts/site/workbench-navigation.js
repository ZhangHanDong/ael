// GitHub Pages has no rewrite rule for client-side routes. Once the Workbench
// has loaded, serve its entry point directly for document navigations under w/.
// Leave the browser's address, query and fragment intact for the router.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (
    request.mode === 'navigate' &&
    request.method === 'GET' &&
    request.url.startsWith(self.registration.scope)
  ) {
    event.respondWith(
      fetch(new URL('../index.html', self.registration.scope), { cache: 'no-cache' }),
    );
  }
});
