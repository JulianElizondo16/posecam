// Geometria de poses: puntos del cuerpo, comparacion y pistas (prefijo gh_)

// Indices de MediaPipe Pose que usa la app
export const GH_PUNTOS = {
    nariz: 0,
    oreja_izq: 7,
    oreja_der: 8,
    hombro_izq: 11,
    hombro_der: 12,
    codo_izq: 13,
    codo_der: 14,
    muneca_izq: 15,
    muneca_der: 16,
    cadera_izq: 23,
    cadera_der: 24,
    rodilla_izq: 25,
    rodilla_der: 26,
    tobillo_izq: 27,
    tobillo_der: 28,
};

const AMBOS = ['selfie', 'frontal'];

// Huesos que se comparan (direccion desde -> hasta). "clase" decide el tipo de pista
export const GH_HUESOS = [
    { id: 'cabeza', desde: 'centro_hombros', hasta: 'nariz', grupo: 'cabeza', peso: 1, tipos: AMBOS, clase: 'cabeza' },
    { id: 'inclinacion_cabeza', desde: 'oreja_der', hasta: 'oreja_izq', grupo: 'cabeza', peso: 0.6, tipos: AMBOS, clase: 'giro',
        pista_pos: 'Inclina la cabeza hacia tu izquierda', pista_neg: 'Inclina la cabeza hacia tu derecha' },
    { id: 'hombros', desde: 'hombro_der', hasta: 'hombro_izq', grupo: 'torso', peso: 0.8, tipos: AMBOS, clase: 'giro',
        pista_pos: 'Baja tu hombro izquierdo', pista_neg: 'Baja tu hombro derecho' },
    { id: 'torso', desde: 'centro_caderas', hasta: 'centro_hombros', grupo: 'torso', peso: 1, tipos: ['frontal'], clase: 'giro',
        pista_pos: 'Inclina el cuerpo hacia tu izquierda', pista_neg: 'Inclina el cuerpo hacia tu derecha' },
    { id: 'brazo_der', desde: 'hombro_der', hasta: 'codo_der', grupo: 'brazo_der', peso: 1.2, tipos: AMBOS, clase: 'extremidad', lado: 'der', parte: 'el codo derecho' },
    { id: 'antebrazo_der', desde: 'codo_der', hasta: 'muneca_der', grupo: 'brazo_der', peso: 1, tipos: AMBOS, clase: 'extremidad', lado: 'der', parte: 'la mano derecha' },
    { id: 'brazo_izq', desde: 'hombro_izq', hasta: 'codo_izq', grupo: 'brazo_izq', peso: 1.2, tipos: AMBOS, clase: 'extremidad', lado: 'izq', parte: 'el codo izquierdo' },
    { id: 'antebrazo_izq', desde: 'codo_izq', hasta: 'muneca_izq', grupo: 'brazo_izq', peso: 1, tipos: AMBOS, clase: 'extremidad', lado: 'izq', parte: 'la mano izquierda' },
    { id: 'muslo_der', desde: 'cadera_der', hasta: 'rodilla_der', grupo: 'pierna_der', peso: 1, tipos: ['frontal'], clase: 'extremidad', lado: 'der', parte: 'la rodilla derecha' },
    { id: 'canilla_der', desde: 'rodilla_der', hasta: 'tobillo_der', grupo: 'pierna_der', peso: 0.8, tipos: ['frontal'], clase: 'extremidad', lado: 'der', parte: 'el pie derecho' },
    { id: 'muslo_izq', desde: 'cadera_izq', hasta: 'rodilla_izq', grupo: 'pierna_izq', peso: 1, tipos: ['frontal'], clase: 'extremidad', lado: 'izq', parte: 'la rodilla izquierda' },
    { id: 'canilla_izq', desde: 'rodilla_izq', hasta: 'tobillo_izq', grupo: 'pierna_izq', peso: 0.8, tipos: ['frontal'], clase: 'extremidad', lado: 'izq', parte: 'el pie izquierdo' },
];

// Grados de error que se perdonan, y a partir de cuantos grados mas un hueso vale 0
const GH_TOLERANCIA = 7;
const GH_RANGO = 33;
const GH_VISIBILIDAD_MINIMA = 0.5;

// Agrega los puntos virtuales centro_hombros y centro_caderas
function gh_agregar_centros(puntos) {
    const pares = [['centro_hombros', 'hombro_der', 'hombro_izq'], ['centro_caderas', 'cadera_der', 'cadera_izq']];
    for (const [centro, a, b] of pares) {
        const pa = puntos[a];
        const pb = puntos[b];
        if (pa && pb) {
            puntos[centro] = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2, v: Math.min(pa.v, pb.v) };
        }
    }
    return puntos;
}

// Convierte los landmarks de MediaPipe (0-1) a pixeles reales del video
export function gh_puntos_desde_landmarks(landmarks, ancho, alto) {
    const puntos = {};
    for (const [nombre, indice] of Object.entries(GH_PUNTOS)) {
        const lm = landmarks[indice];
        if (!lm) continue;
        puntos[nombre] = { x: lm.x * ancho, y: lm.y * alto, v: lm.visibility ?? 1 };
    }
    return gh_agregar_centros(puntos);
}

// Convierte los puntos guardados de una pose ([x, y]) al mismo formato de comparacion
export function gh_puntos_desde_pose(puntos_pose) {
    const puntos = {};
    for (const [nombre, valor] of Object.entries(puntos_pose)) {
        puntos[nombre] = { x: valor[0], y: valor[1], v: 1 };
    }
    return gh_agregar_centros(puntos);
}

// Vector de un hueso, o null si alguno de sus extremos no se ve
function gh_vector(puntos, hueso) {
    const a = puntos[hueso.desde];
    const b = puntos[hueso.hasta];
    if (!a || !b || a.v < GH_VISIBILIDAD_MINIMA || b.v < GH_VISIBILIDAD_MINIMA) return null;
    return { x: b.x - a.x, y: b.y - a.y, a, b };
}

// Angulo con signo (grados) para girar el vector a hasta b; positivo = sentido horario en pantalla
function gh_angulo_con_signo(a, b) {
    const cruz = a.x * b.y - a.y * b.x;
    const punto = a.x * b.x + a.y * b.y;
    return Math.atan2(cruz, punto) * 180 / Math.PI;
}

// Indica si un hueso se evalua para el tipo de pose y los grupos ignorados
export function gh_hueso_aplica(hueso, tipo, ignorar = []) {
    return hueso.tipos.includes(tipo) && !ignorar.includes(hueso.grupo);
}

// Compara la pose detectada contra la objetivo usando la direccion de cada hueso
export function gh_comparar(datos) {
    const { objetivo, detectado, tipo, ignorar = [] } = datos;
    const por_hueso = {};
    let suma = 0;
    let pesos = 0;
    let peor = null;

    for (const hueso of GH_HUESOS) {
        if (!gh_hueso_aplica(hueso, tipo, ignorar)) continue;
        const vector_objetivo = gh_vector(objetivo, hueso);
        if (!vector_objetivo) continue;

        const vector_detectado = gh_vector(detectado, hueso);
        let valor = 0;
        let diferencia = null;
        if (vector_detectado) {
            diferencia = gh_angulo_con_signo(vector_detectado, vector_objetivo);
            valor = Math.min(1, Math.max(0, 1 - (Math.abs(diferencia) - GH_TOLERANCIA) / GH_RANGO));
        }

        por_hueso[hueso.id] = valor;
        suma += valor * hueso.peso;
        pesos += hueso.peso;
        if (!peor || valor < peor.valor) {
            peor = { hueso, valor, diferencia, vector_objetivo, vector_detectado };
        }
    }

    return { puntaje: pesos ? Math.round((suma / pesos) * 100) : 0, por_hueso, peor };
}

// Genera la indicacion en texto para corregir el hueso que peor esta
export function gh_pista(resultado) {
    const peor = resultado.peor;
    if (!peor || peor.valor >= 0.75) return null;

    const hueso = peor.hueso;
    const vd = peor.vector_detectado;
    if (!vd) return hueso.parte ? `No se ve ${hueso.parte}` : 'Acomódate dentro de la guía';

    if (hueso.clase === 'giro') {
        return peor.diferencia > 0 ? hueso.pista_pos : hueso.pista_neg;
    }

    // Donde deberia estar el extremo del hueso si tuviera la direccion objetivo
    const vt = peor.vector_objetivo;
    const largo = Math.hypot(vd.x, vd.y);
    const largo_objetivo = Math.hypot(vt.x, vt.y) || 1;
    const dx = vd.a.x + (vt.x / largo_objetivo) * largo - vd.b.x;
    const dy = vd.a.y + (vt.y / largo_objetivo) * largo - vd.b.y;

    switch (hueso.clase) {
        //1. Cabeza: sube/baja o inclina hacia un lado (la derecha del sujeto queda a la izquierda de la imagen)
        case 'cabeza':
            if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'Levanta un poco la cabeza' : 'Baja un poco la cabeza';
            return dx < 0 ? 'Inclina la cabeza hacia tu derecha' : 'Inclina la cabeza hacia tu izquierda';
        //2. Extremidades: sube/baja o separa/acerca al cuerpo
        case 'extremidad': {
            if (Math.abs(dy) >= Math.abs(dx)) return `${dy < 0 ? 'Sube' : 'Baja'} ${hueso.parte}`;
            const hacia_afuera = hueso.lado === 'der' ? -1 : 1;
            return Math.sign(dx) === hacia_afuera ? `Separa ${hueso.parte} del cuerpo` : `Acerca ${hueso.parte} al cuerpo`;
        }
        default:
            return null;
    }
}
