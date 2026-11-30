// Camara del telefono: abrir, cambiar, alejar/acercar y capturar la foto (prefijo camh_)

let camh_flujo = null;

// Indica si el navegador permite usar la camara en esta pagina
export function camh_disponible() {
    return window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
}

// Detiene la camara actual
export function camh_cerrar() {
    if (camh_flujo) {
        camh_flujo.getTracks().forEach((pista) => pista.stop());
        camh_flujo = null;
    }
}

// Abre la camara frontal ('user') o trasera ('environment') y la conecta al video.
// Pide formato 4:3 porque es el sensor completo: 16:9 recorta la imagen y se ve mas cerca.
// Con id_dispositivo abre ese lente especifico (gran angular, por ejemplo)
export async function camh_abrir(video, orientacion, id_dispositivo = null) {
    camh_cerrar();
    const datos = {
        audio: false,
        video: {
            ...(id_dispositivo ? { deviceId: { exact: id_dispositivo } } : { facingMode: { ideal: orientacion } }),
            width: { ideal: 1920 },
            height: { ideal: 1440 },
            aspectRatio: { ideal: 4 / 3 },
        },
    };
    try {
        camh_flujo = await navigator.mediaDevices.getUserMedia(datos);
    } catch (error) {
        // Algunos telefonos rechazan lo pedido: reintentar con lo minimo
        if (error.name !== 'OverconstrainedError') throw error;
        const minimo = { audio: false, video: id_dispositivo ? { deviceId: { exact: id_dispositivo } } : { facingMode: orientacion } };
        camh_flujo = await navigator.mediaDevices.getUserMedia(minimo);
    }
    video.srcObject = camh_flujo;
    await video.play();
    if (!video.videoWidth) {
        await new Promise((resolver) => video.addEventListener('loadedmetadata', resolver, { once: true }));
    }
    const pista = camh_flujo.getVideoTracks()[0];
    const ajustes = pista?.getSettings() || {};
    return { ancho: video.videoWidth, alto: video.videoHeight, orientacion: ajustes.facingMode || orientacion, id_dispositivo: ajustes.deviceId || null };
}

// Rango de zoom que permite la camara abierta (null si el navegador no lo soporta)
export function camh_rango_zoom() {
    const pista = camh_flujo?.getVideoTracks()[0];
    const capacidades = pista?.getCapabilities?.() || {};
    if (!capacidades.zoom) return null;
    return { min: capacidades.zoom.min, max: capacidades.zoom.max, actual: pista.getSettings().zoom ?? capacidades.zoom.min };
}

// Aplica un nivel de zoom a la camara abierta
export async function camh_aplicar_zoom(valor) {
    const pista = camh_flujo?.getVideoTracks()[0];
    if (!pista) return;
    await pista.applyConstraints({ advanced: [{ zoom: valor }] });
}

// Lentes traseros disponibles (algunos telefonos exponen el gran angular como camara aparte)
export async function camh_lentes_traseros() {
    const dispositivos = await navigator.mediaDevices.enumerateDevices();
    return dispositivos
        .filter((d) => d.kind === 'videoinput' && /back|rear|trasera|environment/i.test(d.label))
        .map((d) => ({ id: d.deviceId, etiqueta: d.label }));
}

// Captura el cuadro actual del video a resolucion completa (sin la silueta encima)
export function camh_capturar(video, espejo) {
    const lienzo = document.createElement('canvas');
    lienzo.width = video.videoWidth;
    lienzo.height = video.videoHeight;
    const ctx = lienzo.getContext('2d');
    if (espejo) {
        ctx.translate(lienzo.width, 0);
        ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, lienzo.width, lienzo.height);
    return new Promise((resolver, rechazar) => {
        lienzo.toBlob((blob) => {
            if (!blob) return rechazar(new Error('No se pudo crear la imagen'));
            resolver({ blob, url: URL.createObjectURL(blob) });
        }, 'image/jpeg', 0.92);
    });
}
