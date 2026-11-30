# PoseCam

Cámara con poses guiadas: eliges una pose, te colocas dentro de la silueta y la foto se toma sola cuando coincides. Funciona con una persona (selfie o frontal) o en pareja.

## Probar en el teléfono (red WiFi local)

1. Doble clic en `iniciar.bat` (o `node server\servidor.mjs`).
2. Con el teléfono en la misma WiFi, abre la dirección `https://192.168.x.x:8443` que muestra la consola.
3. El navegador avisa que el certificado no es de confianza (es propio). Toca **Avanzado → Continuar**.
4. Toca **Iniciar cámara** y acepta el permiso.

Con el certificado propio todo funciona, excepto **instalar la app y usarla sin conexión**: el navegador no permite service workers con un certificado no válido.

## Versión publicada (instalable)

**https://julianelizondo16.github.io/posecam/**: GitHub Pages publica cada `git push` a `main`.
Desde el teléfono: menú del navegador → **Instalar app / Agregar a pantalla de inicio**. Funciona sin conexión después de la primera carga.

Al cambiar archivos de la app, sube `VERSION` en `sw.js` para que los teléfonos descarguen la versión nueva.

## App Android (TWA con Bubblewrap)

La app Android envuelve la web publicada: es el mismo código, abierto en Chrome a pantalla completa. El proyecto Android y la llave de firma están **fuera de este repositorio**.

- Herramientas: JDK 17 y Android SDK instalados en otra carpeta; Bubblewrap CLI (`npm i -g @bubblewrap/cli`), configurado en `~/.bubblewrap/config.json`.
- Recompilar después de cambiar `twa-manifest.json` (sube `appVersionCode`):
  `bubblewrap update`, y luego `bubblewrap build` con las variables `BUBBLEWRAP_KEYSTORE_PASSWORD` y `BUBBLEWRAP_KEY_PASSWORD`.
- Los cambios en la web **no** necesitan recompilar la app: la app siempre carga la versión publicada.
- Para que se abra sin barra de navegador, el dominio debe servir `/.well-known/assetlinks.json` con la huella SHA-256 de la llave de firma (y la de Play App Signing si se sube a Play Store).

## Estructura

```
index.html                 Pantalla única (cámara, barras, hojas y modales)
sw.js                      Service worker: app instalable y sin conexión
manifest.json, img/        Manifiesto e íconos de la app
css/posecam.css            Estilos
js/datos/poses_base.js     Poses base sacadas de fotos reales; las fotos están en img/poses/ (créditos en CREDITOS.md)
js/posecam.js              Componente principal: primera_carga(), aplicarAccion(accion) con switch numerado (0-23)
js/helpers/
  camara_helper.js         camh_  abrir/cambiar cámara (4:3, sensor completo), zoom, lentes traseros, capturar foto
  detector_helper.js       deth_  MediaPipe Pose (local, sin internet), 1 o 2 personas
  geometria_helper.js      gh_    puntos, comparación por ángulos, pistas en texto
  poses_helper.js          poh_   poses base, poses propias, espejo, exportar/importar
  dibujo_helper.js         dibh_  siluetas guía, esqueleto, miniaturas
  galeria_helper.js        galh_  fotos guardadas en el teléfono (IndexedDB)
  voz_helper.js            vozh_  indicaciones por voz
vendor/                    MediaPipe tasks-vision 0.10.14 + modelos lite/full
server/servidor.mjs        Servidor HTTPS local (genera su certificado con el openssl de Git)
```

## Cómo funciona la comparación

Cada pose se guarda como puntos del cuerpo, no como foto. Lo que se compara es la **dirección de cada hueso** (brazo, antebrazo, muslo, etc.), así que no importa la estatura ni la distancia a la cámara. Hasta 7° de diferencia cuenta como perfecto; a partir de 40° ese hueso vale 0.

- **Selfie**: no evalúa el brazo que sostiene el teléfono ni las piernas.
- **Frontal**: evalúa todo el cuerpo y avisa si no se ven la cabeza o los pies.
- **Pareja**: busca 2 personas y prueba los dos acomodos (quién va en qué silueta) para quedarse con el mejor. El puntaje es el de la persona que **peor** está, así la foto solo se toma cuando los dos coinciden. Las pistas dicen a quién van dirigidas ("Izquierda: sube la mano derecha").

En las poses de pareja la persona 0 es la que queda a la izquierda **de la imagen**. Su brazo interior es el izquierdo, y en selfie sostiene el teléfono con el derecho.
