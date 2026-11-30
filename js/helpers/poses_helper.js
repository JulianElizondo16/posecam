// Biblioteca de poses base y poses propias del usuario (prefijo poh_)
import { GH_PUNTOS } from './geometria_helper.js';

const POH_CLAVE_PROPIAS = 'posecam_mis_poses';

// Angulos de una persona de pie y relajada. 0 = hacia abajo, 90 = hacia la derecha de la imagen, 180 = hacia arriba
// Importante: la pose se guarda como la ve la camara (la derecha del sujeto queda a la IZQUIERDA de la imagen)
const POH_ANGULOS_BASE = {
    torso: 0, cabeza: 0,
    brazo_der: -8, antebrazo_der: -4, brazo_izq: 8, antebrazo_izq: 4,
    muslo_der: -3, canilla_der: -2, muslo_izq: 3, canilla_izq: 2,
    // Escorzo: el brazo apunta hacia la camara y en la foto se ve mas corto (1 = largo normal)
    escorzo_brazo_der: 1, escorzo_brazo_izq: 1,
};

// Medidas del cuerpo en unidades de la pose (altura total ~0.95)
const POH_MEDIDAS = { torso: 0.30, medio_hombros: 0.11, medio_caderas: 0.07, cuello: 0.13, brazo: 0.16, antebrazo: 0.14, muslo: 0.23, canilla: 0.22 };

// Poses base. Selfie ignora el brazo que sostiene el telefono (derecho por defecto; se puede invertir)
const POH_DEFINICIONES = [
    //Selfie
    { id: 'selfie_paz', tipo: 'selfie', nombre: 'Paz junto a la cara', descripcion: 'Mano libre haciendo ✌️ al lado de la cara, cabeza un poco inclinada.',
        ignorar: ['brazo_der'], angulos: { cabeza: 8, brazo_izq: 35, antebrazo_izq: -165, escorzo_brazo_izq: 0.55 } },
    { id: 'selfie_barbilla', tipo: 'selfie', nombre: 'Mano en la barbilla', descripcion: 'Apoya la barbilla en la mano libre, mirada tranquila.',
        ignorar: ['brazo_der'], angulos: { brazo_izq: 10, antebrazo_izq: -148, escorzo_brazo_izq: 0.5 } },
    { id: 'selfie_pelo', tipo: 'selfie', nombre: 'Mano en el pelo', descripcion: 'Codo arriba y la mano libre peinando el pelo hacia atrás.',
        ignorar: ['brazo_der'], angulos: { cabeza: -6, brazo_izq: 140, antebrazo_izq: -95 } },
    { id: 'selfie_saludo', tipo: 'selfie', nombre: 'Saludo', descripcion: 'Mano libre arriba saludando a la cámara.',
        ignorar: ['brazo_der'], angulos: { brazo_izq: 95, antebrazo_izq: 170 } },
    { id: 'selfie_corazon', tipo: 'selfie', nombre: 'Mano en el pecho', descripcion: 'Mano libre sobre el corazón, hombros relajados.',
        ignorar: ['brazo_der'], angulos: { brazo_izq: 10, antebrazo_izq: -112 } },
    { id: 'selfie_celebrar', tipo: 'selfie', nombre: 'Puño arriba', descripcion: 'Celebra con el puño libre hacia arriba.',
        ignorar: ['brazo_der'], angulos: { cabeza: 5, brazo_izq: 150, antebrazo_izq: 175 } },
    { id: 'selfie_inclinada', tipo: 'selfie', nombre: 'Cabeza inclinada', descripcion: 'Solo cara: inclina la cabeza hacia un lado y sonríe.',
        ignorar: ['brazo_der', 'brazo_izq'], angulos: { cabeza: 24 } },
    { id: 'selfie_hombro', tipo: 'selfie', nombre: 'Mirada sobre el hombro', descripcion: 'Baja un hombro y acerca la cabeza hacia él.',
        ignorar: ['brazo_der', 'brazo_izq'], angulos: { torso: 7, cabeza: -18 } },

    //Frontal
    { id: 'frontal_jarras', tipo: 'frontal', nombre: 'Manos en la cintura', descripcion: 'Las dos manos en la cintura, codos hacia afuera.',
        ignorar: [], angulos: { brazo_der: -45, antebrazo_der: 42, brazo_izq: 45, antebrazo_izq: -42 } },
    { id: 'frontal_casual', tipo: 'frontal', nombre: 'Casual, una mano a la cintura', descripcion: 'Peso en una pierna, la otra rodilla suelta y una mano en la cintura.',
        ignorar: [], angulos: { torso: -3, brazo_izq: 45, antebrazo_izq: -42, muslo_izq: 14, canilla_izq: -6 } },
    { id: 'frontal_cruzados', tipo: 'frontal', nombre: 'Brazos cruzados', descripcion: 'Brazos cruzados al pecho, postura segura.',
        ignorar: [], angulos: { brazo_der: -10, antebrazo_der: 85, brazo_izq: 10, antebrazo_izq: -85, muslo_der: -6, canilla_der: -4, muslo_izq: 6, canilla_izq: 4 } },
    { id: 'frontal_saludo', tipo: 'frontal', nombre: 'Saludo', descripcion: 'Saluda con la mano derecha arriba.',
        ignorar: [], angulos: { brazo_der: -100, antebrazo_der: -170 } },
    { id: 'frontal_victoria', tipo: 'frontal', nombre: 'Victoria', descripcion: 'Los dos brazos arriba formando una V.',
        ignorar: [], angulos: { brazo_der: -150, antebrazo_der: -155, brazo_izq: 150, antebrazo_izq: 155, muslo_der: -6, muslo_izq: 6 } },
    { id: 'frontal_heroe', tipo: 'frontal', nombre: 'Superhéroe', descripcion: 'Manos en la cintura y piernas abiertas.',
        ignorar: [], angulos: { brazo_der: -45, antebrazo_der: 42, brazo_izq: 45, antebrazo_izq: -42, muslo_der: -20, canilla_der: -20, muslo_izq: 20, canilla_izq: 20 } },
    { id: 'frontal_estrella', tipo: 'frontal', nombre: 'Estrella', descripcion: 'Brazos y piernas abiertos, ideal para foto saltando.',
        ignorar: [], angulos: { brazo_der: -125, antebrazo_der: -125, brazo_izq: 125, antebrazo_izq: 125, muslo_der: -22, canilla_der: -22, muslo_izq: 22, canilla_izq: 22 } },
    { id: 'frontal_senalar', tipo: 'frontal', nombre: 'Señalar a un lado', descripcion: 'Brazo derecho estirado señalando hacia un lado.',
        ignorar: [], angulos: { cabeza: -8, brazo_der: -90, antebrazo_der: -90 } },
    { id: 'frontal_pensativo', tipo: 'frontal', nombre: 'Pensativo', descripcion: 'Mano en la barbilla, el otro brazo sostiene el codo.',
        ignorar: [], angulos: { cabeza: 5, brazo_der: 25, antebrazo_der: 160, escorzo_brazo_der: 0.6, brazo_izq: 10, antebrazo_izq: -80 } },
    { id: 'frontal_piernas_cruzadas', tipo: 'frontal', nombre: 'Piernas cruzadas', descripcion: 'De pie con una pierna cruzada delante de la otra, manos atrás.',
        ignorar: [], angulos: { brazo_der: -5, antebrazo_der: 15, brazo_izq: 5, antebrazo_izq: -15, muslo_der: 8, canilla_der: 12, muslo_izq: -2, canilla_izq: -3 } },
    { id: 'frontal_pelo', tipo: 'frontal', nombre: 'Mano en la cabeza', descripcion: 'Una mano sobre la cabeza y la otra suelta.',
        ignorar: [], angulos: { cabeza: 6, brazo_der: -140, antebrazo_der: 100, muslo_izq: 10, canilla_izq: -4 } },
];

// Poses en pareja. La persona 0 es la de la IZQUIERDA de la imagen (como la ve la camara), la 1 la de la derecha.
// Brazo "interior" de la persona 0 = izq; de la persona 1 = der. En selfie la persona 0 sostiene el telefono con el brazo der
const POH_DEFINICIONES_PAREJA = [
    //Frontal
    { id: 'pareja_abrazo', tipo: 'frontal', nombre: 'Abrazo de lado', descripcion: 'Brazos interiores en la cintura del otro, cabezas inclinadas hacia el centro.',
        personas: [
            { dx: -0.15, ignorar: [], angulos: { torso: 3, cabeza: 8, brazo_izq: 30, antebrazo_izq: 80 } },
            { dx: 0.15, ignorar: [], angulos: { torso: -3, cabeza: -8, brazo_der: -30, antebrazo_der: -80 } },
        ] },
    { id: 'pareja_manos', tipo: 'frontal', nombre: 'Tomados de la mano', descripcion: 'De pie lado a lado, tomados de la mano.',
        personas: [
            { dx: -0.15, ignorar: [], angulos: { cabeza: 5, brazo_izq: 10, antebrazo_izq: 15 } },
            { dx: 0.15, ignorar: [], angulos: { cabeza: -5, brazo_der: -10, antebrazo_der: -15 } },
        ] },
    { id: 'pareja_arriba', tipo: 'frontal', nombre: 'Manos arriba juntos', descripcion: 'Manos interiores unidas arriba y la otra mano en la cintura.',
        personas: [
            { dx: -0.15, ignorar: [], angulos: { brazo_der: -45, antebrazo_der: 42, brazo_izq: 165, antebrazo_izq: 180 } },
            { dx: 0.15, ignorar: [], angulos: { brazo_izq: 45, antebrazo_izq: -42, brazo_der: -165, antebrazo_der: 180 } },
        ] },
    { id: 'pareja_corazon', tipo: 'frontal', nombre: 'Corazón entre los dos', descripcion: 'Los brazos interiores forman un corazón sobre sus cabezas.',
        personas: [
            { dx: -0.15, ignorar: [], angulos: { cabeza: 6, brazo_izq: 190, antebrazo_izq: 150 } },
            { dx: 0.15, ignorar: [], angulos: { cabeza: -6, brazo_der: 170, antebrazo_der: -150 } },
        ] },
    { id: 'pareja_hombro', tipo: 'frontal', nombre: 'Brazo sobre el hombro', descripcion: 'Uno pasa el brazo por los hombros del otro; el otro lo toma de la cintura.',
        personas: [
            { dx: -0.15, ignorar: [], angulos: { cabeza: 6, brazo_der: -45, antebrazo_der: 42, brazo_izq: 115, antebrazo_izq: 95 } },
            { dx: 0.15, ignorar: [], angulos: { cabeza: -4, brazo_der: -30, antebrazo_der: -80 } },
        ] },
    { id: 'pareja_cruzados', tipo: 'frontal', nombre: 'Brazos cruzados', descripcion: 'Lado a lado, brazos cruzados y la cabeza hacia afuera.',
        personas: [
            { dx: -0.16, ignorar: [], angulos: { cabeza: -10, brazo_der: -10, antebrazo_der: 85, brazo_izq: 10, antebrazo_izq: -85 } },
            { dx: 0.16, ignorar: [], angulos: { cabeza: 10, brazo_der: -10, antebrazo_der: 85, brazo_izq: 10, antebrazo_izq: -85 } },
        ] },
    { id: 'pareja_salto', tipo: 'frontal', nombre: 'Saltando juntos', descripcion: 'Brazos interiores arriba juntos y el resto abierto, ¡a saltar!',
        personas: [
            { dx: -0.17, ignorar: [], angulos: { brazo_der: -130, antebrazo_der: -130, brazo_izq: 165, antebrazo_izq: 180, muslo_der: -20, canilla_der: -20, muslo_izq: 10, canilla_izq: 10 } },
            { dx: 0.17, ignorar: [], angulos: { brazo_izq: 130, antebrazo_izq: 130, brazo_der: -165, antebrazo_der: 180, muslo_izq: 20, canilla_izq: 20, muslo_der: -10, canilla_der: -10 } },
        ] },

    //Selfie
    { id: 'pareja_selfie_caras', tipo: 'selfie', nombre: 'Caras juntas', descripcion: 'Acerquen las caras inclinando la cabeza hacia el centro.',
        personas: [
            { dx: -0.13, ignorar: ['brazo_der', 'brazo_izq'], angulos: { torso: 3, cabeza: 14 } },
            { dx: 0.13, ignorar: ['brazo_der', 'brazo_izq'], angulos: { torso: -3, cabeza: -14 } },
        ] },
    { id: 'pareja_selfie_paz', tipo: 'selfie', nombre: 'Paz y sonrisa', descripcion: 'Quien no sostiene el teléfono hace ✌️ junto a su cara.',
        personas: [
            { dx: -0.13, ignorar: ['brazo_der', 'brazo_izq'], angulos: { cabeza: 6 } },
            { dx: 0.13, ignorar: ['brazo_der'], angulos: { cabeza: -6, brazo_izq: 35, antebrazo_izq: -165, escorzo_brazo_izq: 0.55 } },
        ] },
    { id: 'pareja_selfie_beso', tipo: 'selfie', nombre: 'Beso en la mejilla', descripcion: 'Uno se inclina a dar un beso en la mejilla, el otro sonríe a la cámara.',
        personas: [
            { dx: -0.13, ignorar: ['brazo_der', 'brazo_izq'], angulos: { torso: 6, cabeza: 22 } },
            { dx: 0.13, ignorar: ['brazo_der', 'brazo_izq'], angulos: { cabeza: -4 } },
        ] },
    { id: 'pareja_selfie_corazon', tipo: 'selfie', nombre: 'Corazón con las manos', descripcion: 'Con las manos interiores formen un corazón entre las dos caras.',
        personas: [
            { dx: -0.13, ignorar: ['brazo_der'], angulos: { brazo_izq: 20, antebrazo_izq: -177, escorzo_brazo_izq: 0.5 } },
            { dx: 0.13, ignorar: ['brazo_izq'], angulos: { brazo_der: -20, antebrazo_der: 177, escorzo_brazo_der: 0.5 } },
        ] },
];

// Direccion unitaria para un angulo (0 = abajo, 90 = derecha de la imagen)
function poh_direccion(grados) {
    const r = grados * Math.PI / 180;
    return [Math.sin(r), Math.cos(r)];
}

// Rota un punto [x, y] en sentido horario (pantalla) los grados indicados
function poh_rotar([x, y], grados) {
    const r = grados * Math.PI / 180;
    return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
}

function poh_sumar(a, b, escala = 1) {
    return [a[0] + b[0] * escala, a[1] + b[1] * escala];
}

function poh_redondear(puntos) {
    const salida = {};
    for (const [nombre, [x, y]] of Object.entries(puntos)) {
        salida[nombre] = [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
    }
    return salida;
}

// Construye los puntos de una persona a partir de los angulos de cada extremidad (dx la corre de lado)
function poh_construir(angulos, dx = 0) {
    const a = { ...POH_ANGULOS_BASE, ...angulos };
    const m = POH_MEDIDAS;
    const p = {};

    const centro_caderas = [0.5 + dx, 0.55];
    const arriba = poh_direccion(180 + a.torso);
    const costado = poh_direccion(90 + a.torso);
    const centro_hombros = poh_sumar(centro_caderas, arriba, m.torso);

    p.hombro_der = poh_sumar(centro_hombros, costado, -m.medio_hombros);
    p.hombro_izq = poh_sumar(centro_hombros, costado, m.medio_hombros);
    p.cadera_der = [centro_caderas[0] - m.medio_caderas, centro_caderas[1]];
    p.cadera_izq = [centro_caderas[0] + m.medio_caderas, centro_caderas[1]];

    const angulo_cabeza = a.torso + a.cabeza;
    p.nariz = poh_sumar(centro_hombros, poh_direccion(180 + angulo_cabeza), m.cuello);
    p.oreja_der = poh_sumar(p.nariz, poh_rotar([-0.055, -0.01], angulo_cabeza));
    p.oreja_izq = poh_sumar(p.nariz, poh_rotar([0.055, -0.01], angulo_cabeza));

    for (const lado of ['der', 'izq']) {
        p[`codo_${lado}`] = poh_sumar(p[`hombro_${lado}`], poh_direccion(a[`brazo_${lado}`]), m.brazo * a[`escorzo_brazo_${lado}`]);
        p[`muneca_${lado}`] = poh_sumar(p[`codo_${lado}`], poh_direccion(a[`antebrazo_${lado}`]), m.antebrazo);
        p[`rodilla_${lado}`] = poh_sumar(p[`cadera_${lado}`], poh_direccion(a[`muslo_${lado}`]), m.muslo);
        p[`tobillo_${lado}`] = poh_sumar(p[`rodilla_${lado}`], poh_direccion(a[`canilla_${lado}`]), m.canilla);
    }
    return poh_redondear(p);
}

// Poses base ya construidas. Cada pose es una lista de personas (1 individual, 2 pareja)
export function poh_poses_base() {
    const individuales = POH_DEFINICIONES.map((definicion) => ({
        id: definicion.id,
        tipo: definicion.tipo,
        nombre: definicion.nombre,
        descripcion: definicion.descripcion,
        propia: false,
        personas: [{ puntos: poh_construir(definicion.angulos), ignorar: definicion.ignorar }],
    }));
    const parejas = POH_DEFINICIONES_PAREJA.map((definicion) => ({
        id: definicion.id,
        tipo: definicion.tipo,
        nombre: definicion.nombre,
        descripcion: definicion.descripcion,
        propia: false,
        personas: definicion.personas.map((persona) => ({ puntos: poh_construir(persona.angulos, persona.dx), ignorar: persona.ignorar })),
    }));
    return [...individuales, ...parejas];
}

// Indica si la pose es para dos personas
export function poh_es_pareja(pose) {
    return (pose?.personas?.length || 0) > 1;
}

// Lee las poses propias guardadas en este telefono
export function poh_cargar_propias() {
    try {
        const texto = localStorage.getItem(POH_CLAVE_PROPIAS);
        const lista = texto ? JSON.parse(texto) : [];
        return Array.isArray(lista) ? lista.filter(poh_es_valida) : [];
    } catch {
        return [];
    }
}

function poh_escribir_propias(lista) {
    try {
        localStorage.setItem(POH_CLAVE_PROPIAS, JSON.stringify(lista));
        return true;
    } catch {
        return false;
    }
}

// Valida que un objeto tenga la forma de una pose
function poh_es_valida(pose) {
    return pose && typeof pose.id === 'string' && typeof pose.nombre === 'string'
        && ['selfie', 'frontal'].includes(pose.tipo)
        && Array.isArray(pose.personas) && pose.personas.length > 0
        && pose.personas.every((persona) => persona && typeof persona.puntos === 'object' && Array.isArray(persona.ignorar));
}

// Guarda (o reemplaza) una pose propia
export function poh_guardar_propia(pose) {
    const lista = poh_cargar_propias().filter((p) => p.id !== pose.id);
    lista.push(pose);
    return poh_escribir_propias(lista);
}

// Elimina una pose propia por id
export function poh_eliminar_propia(id) {
    const lista = poh_cargar_propias().filter((p) => p.id !== id);
    return poh_escribir_propias(lista);
}

// Texto JSON con todas las poses propias, para respaldo o pasarlas a otro telefono
export function poh_exportar() {
    const datos = { app: 'PoseCam', version: 1, poses: poh_cargar_propias() };
    return JSON.stringify(datos, null, 2);
}

// Importa poses desde un JSON exportado; devuelve cuantas se agregaron
export function poh_importar(texto) {
    const datos = JSON.parse(texto);
    const entrantes = (Array.isArray(datos) ? datos : datos.poses || []).filter(poh_es_valida);
    const lista = poh_cargar_propias();
    const ids = new Set(lista.map((p) => p.id));
    for (const pose of entrantes) {
        const nueva = { ...pose, propia: true, id: ids.has(pose.id) ? `${pose.id}_${Date.now().toString(36)}` : pose.id };
        ids.add(nueva.id);
        lista.push(nueva);
    }
    poh_escribir_propias(lista);
    return entrantes.length;
}

// Puntos crudos (en pixeles) de una persona detectada; null si no se ve lo minimo
function poh_puntos_crudos(landmarks, ancho, alto) {
    const crudos = {};
    for (const [nombre, indice] of Object.entries(GH_PUNTOS)) {
        const lm = landmarks[indice];
        if (lm && (lm.visibility ?? 1) >= 0.5 && lm.x >= -0.05 && lm.x <= 1.05 && lm.y >= -0.05 && lm.y <= 1.05) {
            crudos[nombre] = [lm.x * ancho, lm.y * alto];
        }
    }
    return crudos.hombro_der && crudos.hombro_izq && crudos.nariz ? crudos : null;
}

// Crea las personas de una pose a partir de las detecciones (1 o 2 personas, ordenadas de izquierda a derecha)
export function poh_desde_landmarks(lista_landmarks, ancho, alto) {
    const personas_crudas = lista_landmarks
        .map((landmarks) => poh_puntos_crudos(landmarks, ancho, alto))
        .filter(Boolean)
        .sort((a, b) => (a.hombro_der[0] + a.hombro_izq[0]) - (b.hombro_der[0] + b.hombro_izq[0]))
        .slice(0, 2);
    if (!personas_crudas.length) return null;

    // Todas las personas comparten la misma caja, asi se conserva la distancia entre ellas
    const valores = personas_crudas.flatMap((crudos) => Object.values(crudos));
    const xs = valores.map((v) => v[0]);
    const ys = valores.map((v) => v[1]);
    const min_x = Math.min(...xs);
    const min_y = Math.min(...ys);
    const tamano = Math.max(Math.max(...xs) - min_x, Math.max(...ys) - min_y) || 1;

    const personas = personas_crudas.map((crudos) => {
        const puntos = {};
        for (const [nombre, [x, y]] of Object.entries(crudos)) {
            puntos[nombre] = [(x - min_x) / tamano, (y - min_y) / tamano];
        }
        return { puntos: poh_redondear(puntos) };
    });
    const tipo_sugerido = personas_crudas.every((crudos) => crudos.tobillo_der && crudos.tobillo_izq) ? 'frontal' : 'selfie';
    return { personas, tipo_sugerido };
}

// Devuelve las personas en espejo: cambia izquierda por derecha, voltea en horizontal y conserva el orden izquierda->derecha
export function poh_espejar(personas) {
    const xs = personas.flatMap((persona) => Object.values(persona.puntos).map((v) => v[0]));
    const eje = Math.min(...xs) + Math.max(...xs);
    const cambiar = (nombre) => nombre.replace(/_izq$/, '_TMP').replace(/_der$/, '_izq').replace(/_TMP$/, '_der');
    return personas.map((persona) => {
        const puntos = {};
        for (const [nombre, [x, y]] of Object.entries(persona.puntos)) {
            puntos[cambiar(nombre)] = [eje - x, y];
        }
        return { puntos, ignorar: persona.ignorar.map(cambiar) };
    }).reverse();
}
