// Camara del telefono: abrir, cambiar y capturar la foto (prefijo camh_)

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

// Abre la camara frontal ('user') o trasera ('environment') y la conecta al video
export async function camh_abrir(video, orientacion) {
    camh_cerrar();
    const vertical = window.innerHeight >= window.innerWidth;
    const datos = {
        audio: false,
        video: {
            facingMode: { ideal: orientacion },
            width: { ideal: vertical ? 1080 : 1920 },
            height: { ideal: vertical ? 1920 : 1080 },
        },
    };
    try {
        camh_flujo = await navigator.mediaDevices.getUserMedia(datos);
    } catch (error) {
        // Algunos telefonos rechazan la resolucion pedida: reintentar con lo minimo
        if (error.name !== 'OverconstrainedError') throw error;
        camh_flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: orientacion } });
    }
    video.srcObject = camh_flujo;
    await video.play();
    if (!video.videoWidth) {
        await new Promise((resolver) => video.addEventListener('loadedmetadata', resolver, { once: true }));
    }
    const ajustes = camh_flujo.getVideoTracks()[0]?.getSettings() || {};
    return { ancho: video.videoWidth, alto: video.videoHeight, orientacion: ajustes.facingMode || orientacion };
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
