// Offline support: registers sw.js (network first, a stored copy when there is no
// network) and shows an "Offline" chip while the browser has no network.
// Does nothing on file:// or without service workers (Firefox private windows).
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(new URL('../sw.js', import.meta.url));
      // Ask the worker to refresh files that weren't opened lately (at most once a day).
      (registration.active ?? navigator.serviceWorker.controller)?.postMessage('refresh');
    } catch (error) {
      console.warn('Offline support is not available:', error);
    }
  });
}

export const OFFLINE_TEXT = 'Offline: everything works except Open in BassFXGen.';

let chip = null;
function update() {
  const offline = navigator.onLine === false;
  document.documentElement.dataset.network = offline ? 'offline' : 'online';
  if (offline && !chip) {
    chip = Object.assign(document.createElement('p'), { className: 'offline-chip', textContent: OFFLINE_TEXT });
    chip.setAttribute('role', 'status');
    document.body.append(chip);
  }
  if (chip) chip.hidden = !offline;
}
window.addEventListener('online', update);
window.addEventListener('offline', update);
if (document.body) update();
else document.addEventListener('DOMContentLoaded', update);
