// Detector de pose con MediaPipe, corre en el telefono sin internet (prefijo deth_)
import { FilesetResolver, PoseLandmarker } from '../../vendor/vision_bundle.mjs';

const DETH_RUTA_WASM = new URL('../../vendor/wasm', import.meta.url).href;
const DETH_MODELOS = {
    lite: new URL('../../vendor/models/pose_landmarker_lite.task', import.meta.url).href,
    full: new URL('../../vendor/models/pose_landmarker_full.task', import.meta.url).href,
};

let deth_archivos = null;
let deth_modelo = 'lite';
let deth_video = null;
let deth_imagen = null;
let deth_personas = 1;

// Crea un detector en modo VIDEO o IMAGE; intenta GPU y si falla usa CPU
async function deth_crear(modo, modelo, personas) {
    const opciones = (delegado) => ({
        baseOptions: { modelAssetPath: DETH_MODELOS[modelo], delegate: delegado },
        runningMode: modo,
        numPoses: personas,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
    });
    try {
        return await PoseLandmarker.createFromOptions(deth_archivos, opciones('GPU'));
    } catch {
        return await PoseLandmarker.createFromOptions(deth_archivos, opciones('CPU'));
    }
}

// Carga los archivos de MediaPipe y el detector para video
export async function deth_iniciar(modelo = 'lite') {
    deth_modelo = modelo;
    deth_archivos = deth_archivos || await FilesetResolver.forVisionTasks(DETH_RUTA_WASM);
    deth_video = await deth_crear('VIDEO', deth_modelo, deth_personas);
}

// Cuantas personas buscar en el video (1 normal, 2 para poses en pareja)
export async function deth_ajustar_personas(personas) {
    if (personas === deth_personas) return;
    deth_personas = personas;
    if (deth_video) await deth_video.setOptions({ numPoses: personas });
}

// Cambia entre el modelo rapido y el preciso
export async function deth_cambiar_modelo(modelo) {
    if (modelo === deth_modelo && deth_video) return;
    deth_video?.close();
    deth_imagen?.close();
    deth_video = null;
    deth_imagen = null;
    await deth_iniciar(modelo);
}

export function deth_listo() {
    return !!deth_video;
}

// Detecta la pose en el cuadro actual del video
export function deth_detectar_video(video, marca_tiempo) {
    return deth_video.detectForVideo(video, marca_tiempo);
}

// Detecta hasta 2 personas en una imagen (para crear poses desde fotos)
export async function deth_detectar_imagen(imagen) {
    if (!deth_imagen) deth_imagen = await deth_crear('IMAGE', deth_modelo, 2);
    return deth_imagen.detect(imagen);
}
