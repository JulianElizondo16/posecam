// Service worker de PoseCam: guarda la app en el telefono para abrirla sin conexion
const VERSION = 'posecam-v7';

// Archivos de la app que se guardan al instalar (los modelos y wasm se guardan la primera vez que se usan)
const ESENCIALES = [
    './',
    'index.html',
    'manifest.json',
    'css/posecam.css',
    'js/posecam.js',
    'js/helpers/camara_helper.js',
    'js/helpers/detector_helper.js',
    'js/helpers/dibujo_helper.js',
    'js/helpers/galeria_helper.js',
    'js/helpers/geometria_helper.js',
    'js/helpers/poses_helper.js',
    'js/helpers/voz_helper.js',
    'js/datos/poses_base.js',
    'img/icono.svg',
    'img/icono-180.png',
    'img/icono-192.png',
    'img/icono-512.png',
    'img/icono-maskable-512.png',
    'vendor/vision_bundle.mjs',
];

self.addEventListener('install', (evento) => {
    evento.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ESENCIALES)).then(() => self.skipWaiting()));
});

// Borra versiones anteriores de la app
self.addEventListener('activate', (evento) => {
    evento.waitUntil(
        caches.keys()
            .then((nombres) => Promise.all(nombres.filter((nombre) => nombre !== VERSION).map((nombre) => caches.delete(nombre))))
            .then(() => self.clients.claim()),
    );
});

// vendor/ (MediaPipe y modelos, pesados y fijos): primero la cache.
// Resto de la app: primero la red (para recibir cambios) y la cache si no hay conexion
self.addEventListener('fetch', (evento) => {
    const peticion = evento.request;
    const url = new URL(peticion.url);
    if (peticion.method !== 'GET' || url.origin !== self.location.origin) return;

    if (url.pathname.includes('/vendor/')) {
        evento.respondWith(
            caches.match(peticion).then((guardada) => guardada || fetch(peticion).then((respuesta) => {
                if (respuesta.ok) {
                    const copia = respuesta.clone();
                    caches.open(VERSION).then((cache) => cache.put(peticion, copia));
                }
                return respuesta;
            })),
        );
        return;
    }

    // no-cache: siempre pregunta al servidor si hay version nueva (si no, el navegador usa su copia hasta 10 minutos)
    evento.respondWith(
        fetch(peticion, { cache: 'no-cache' })
            .then((respuesta) => {
                if (respuesta.ok) {
                    const copia = respuesta.clone();
                    caches.open(VERSION).then((cache) => cache.put(peticion, copia));
                }
                return respuesta;
            })
            .catch(() => caches.match(peticion).then((guardada) => guardada || (peticion.mode === 'navigate' ? caches.match('index.html') : undefined))),
    );
});
