// Gira in sottofondo nel browser: mostra le notifiche e apre le offerte quando si toccano.

self.addEventListener('push', (evento) => {
  const { titolo, testo, indirizzo } = evento.data.json();
  evento.waitUntil(self.registration.showNotification(titolo, {
    body: testo,
    icon: '/immagini/icona-192.png',
    lang: 'it',
    data: indirizzo,
  }));
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil(self.clients.openWindow(evento.notification.data));
});
