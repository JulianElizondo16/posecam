// Biblioteca de poses base y poses propias del usuario (prefijo poh_)
import { GH_PUNTOS } from './geometria_helper.js';
import { POSES_BASE } from '../datos/poses_base.js';

const POH_CLAVE_PROPIAS = 'posecam_mis_poses';

function poh_redondear(puntos) {
    const salida = {};
    for (const [nombre, [x, y]] of Object.entries(puntos)) {
        salida[nombre] = [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
    }
    return salida;
}

// Poses base (fotos reales). Cada pose es una lista de personas (1 individual, 2 pareja)
export function poh_poses_base() {
    return POSES_BASE.map((pose) => ({ ...pose, propia: false }));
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
