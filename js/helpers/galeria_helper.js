// Galeria interna: guarda las fotos tomadas en el telefono (IndexedDB) (prefijo galh_)

const GALH_BASE = 'posecam';
const GALH_ALMACEN = 'fotos';
let galh_conexion = null;

// Abre (o crea) la base de datos local
function galh_abrir() {
    if (galh_conexion) return galh_conexion;
    galh_conexion = new Promise((resolver, rechazar) => {
        if (!('indexedDB' in window)) return rechazar(new Error('Este navegador no permite guardar fotos'));
        const peticion = indexedDB.open(GALH_BASE, 1);
        peticion.onupgradeneeded = () => {
            const almacen = peticion.result.createObjectStore(GALH_ALMACEN, { keyPath: 'id' });
            almacen.createIndex('fecha', 'fecha');
        };
        peticion.onsuccess = () => resolver(peticion.result);
        peticion.onerror = () => rechazar(peticion.error);
    });
    galh_conexion.catch(() => { galh_conexion = null; });
    return galh_conexion;
}

// Ejecuta una operacion sobre el almacen y devuelve su resultado
async function galh_operacion(modo, accion) {
    const base = await galh_abrir();
    return new Promise((resolver, rechazar) => {
        const transaccion = base.transaction(GALH_ALMACEN, modo);
        const peticion = accion(transaccion.objectStore(GALH_ALMACEN));
        transaccion.oncomplete = () => resolver(peticion?.result);
        transaccion.onerror = () => rechazar(transaccion.error);
        transaccion.onabort = () => rechazar(transaccion.error);
    });
}

// Pide al navegador que no borre las fotos cuando falte espacio
export async function galh_pedir_persistencia() {
    try {
        if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
    } catch { /* no disponible */ }
}

// Guarda una foto; datos = { blob, pose_nombre, pose_tipo }
export async function galh_guardar(datos) {
    const foto = {
        id: `foto_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        fecha: Date.now(),
        blob: datos.blob,
        pose_nombre: datos.pose_nombre || '',
        pose_tipo: datos.pose_tipo || '',
    };
    await galh_operacion('readwrite', (almacen) => almacen.put(foto));
    return foto;
}

// Lista todas las fotos, la mas reciente primero
export async function galh_listar() {
    const fotos = await galh_operacion('readonly', (almacen) => almacen.getAll());
    return (fotos || []).sort((a, b) => b.fecha - a.fecha);
}

export async function galh_obtener(id) {
    return galh_operacion('readonly', (almacen) => almacen.get(id));
}

export async function galh_eliminar(id) {
    return galh_operacion('readwrite', (almacen) => almacen.delete(id));
}
