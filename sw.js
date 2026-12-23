/* 앱처럼 설치되도록만 있어요. 아무것도 저장해 두지 않아서 늘 최신 화면이 열려요 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
