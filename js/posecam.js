// Componente principal de PoseCam: camara, siluetas guia, comparacion, disparo automatico y galeria
import { GH_PUNTOS, gh_puntos_desde_landmarks, gh_puntos_desde_pose, gh_comparar, gh_pista } from './helpers/geometria_helper.js';
import { poh_poses_base, poh_es_pareja, poh_cargar_propias, poh_guardar_propia, poh_eliminar_propia, poh_exportar, poh_importar, poh_desde_landmarks, poh_espejar } from './helpers/poses_helper.js';
import { camh_disponible, camh_abrir, camh_capturar, camh_rango_zoom, camh_aplicar_zoom, camh_lentes_traseros } from './helpers/camara_helper.js';
import { deth_iniciar, deth_listo, deth_detectar_video, deth_detectar_imagen, deth_cambiar_modelo, deth_ajustar_personas } from './helpers/detector_helper.js';
import { dibh_ajustar_lienzo, dibh_calcular_encaje, dibh_dibujar_siluetas, dibh_dibujar_esqueleto, dibh_dibujar_miniatura, dibh_mapeo_video } from './helpers/dibujo_helper.js';
import { vozh_iniciar, vozh_hablar, vozh_callar } from './helpers/voz_helper.js';
import { galh_guardar, galh_listar, galh_obtener, galh_eliminar, galh_pedir_persistencia } from './helpers/galeria_helper.js';

const $ = (selector) => document.querySelector(selector);

//Elementos de la pantalla
const el = {
    escenario: $('#escenario'), video: $('#video'), lienzo: $('#lienzo'), cuenta: $('#cuenta'), flash: $('#flash'),
    inicio: $('#inicio'), estado_carga: $('#estado_carga'), boton_iniciar: $('#boton_iniciar'),
    pose_tipo: $('#pose_tipo'), pose_nombre: $('#pose_nombre'), boton_guia: $('#boton_guia'), boton_invertir: $('#boton_invertir'),
    pista: $('#pista'), auto_chip: $('#auto_chip'), zoom_chip: $('#zoom_chip'), lente_trasero: $('#lente_trasero'),
    referencia: $('#referencia'), foto_referencia: $('#foto_referencia'), credito_referencia: $('#credito_referencia'), anillo: $('#anillo_progreso'), puntaje: $('#puntaje'),
    ultima_foto: $('#ultima_foto'), icono_galeria: $('#icono_galeria'),
    hoja_poses: $('#hoja_poses'), hoja_ajustes: $('#hoja_ajustes'), hoja_galeria: $('#hoja_galeria'),
    rejilla: $('#rejilla_poses'), rejilla_galeria: $('#rejilla_galeria'),
    descripcion_pestana: $('#descripcion_pestana'), acciones_propias: $('#acciones_propias'), valor_umbral: $('#valor_umbral'),
    vista_previa: $('#vista_previa'), foto_previa: $('#foto_previa'), boton_compartir: $('#boton_compartir'),
    boton_otra: $('#boton_otra'), boton_eliminar_foto: $('#boton_eliminar_foto'),
    modal_crear: $('#modal_crear'), miniatura_creacion: $('#miniatura_creacion'), mensaje_creacion: $('#mensaje_creacion'),
    nombre_pose: $('#nombre_pose'), tipo_pose: $('#tipo_pose'), mano_pose: $('#mano_pose'), fila_mano: $('#fila_mano'),
    nota_pareja: $('#nota_pareja'), boton_guardar_pose: $('#boton_guardar_pose'),
    archivo_foto: $('#archivo_foto'), archivo_json: $('#archivo_json'),
};

const CLAVE_AJUSTES = 'posecam_ajustes';
const CLAVE_ULTIMA_POSE = 'posecam_ultima_pose';
const CIRCUNFERENCIA_ANILLO = 282.7;
const NUMEROS = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco'];
const DESCRIPCIONES = {
    selfie: 'Teléfono en la mano con la cámara frontal. El brazo que sostiene el teléfono no cuenta (usa ⇆ si lo sostienes con la otra mano).',
    frontal: 'Teléfono apoyado o en trípode, cuerpo completo. Se dispara solo y te guía por voz.',
    pareja: 'Poses para dos personas. La foto se toma cuando los dos coinciden con su silueta.',
    propias: 'Tus poses, guardadas en este teléfono. Créalas desde una foto o posando frente a la cámara (1 o 2 personas).',
};

const estado = {
    //Camara
    iniciada: false, orientacion: 'user', espejo: true, video_ancho: 0, video_alto: 0, cambiando_camara: false,
    zoom_niveles: [], zoom_indice: 0,
    //Lienzo
    ctx: null, lienzo_ancho: 0, lienzo_alto: 0,
    //Poses
    poses_base: [], poses_propias: [], pose_actual: null, personas_objetivo: [], encaje: null, invertida: false,
    //Deteccion (una entrada por persona detectada, ordenadas de izquierda a derecha en la imagen)
    landmarks_suaves: [], detecciones: [], resultados: null, puntaje: 0, ultimo_tiempo_video: -1,
    //Disparo automatico
    auto: true, fase_disparo: 'libre', t_sosteniendo: 0, t_cuenta: 0, t_enfriamiento: 0, ultimo_numero: 0,
    //Interfaz
    guia_visible: true, pestana: 'selfie', pista_texto: '', t_pista: 0, pose_en_creacion: null,
    //Fotos
    foto_actual: null, url_ultima_foto: null, urls_galeria: [],
    //Ajustes guardados
    ajustes: { voz: 'frontal', umbral: 85, esqueleto: false, guardar_espejo: true, modelo: 'lite', vista: 'completa', lente_trasero: '', guia: 'foto' },
};

//Lectura y escritura segura del almacenamiento del navegador
function leer_json(clave, por_defecto) {
    try {
        const texto = localStorage.getItem(clave);
        return texto ? JSON.parse(texto) : por_defecto;
    } catch {
        return por_defecto;
    }
}
function escribir_json(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento disponible */ }
}

//Carga inicial: ajustes, poses, ultima pose usada, galeria y eventos
function primera_carga() {
    estado.ajustes = { ...estado.ajustes, ...leer_json(CLAVE_AJUSTES, {}) };
    estado.poses_base = poh_poses_base();
    estado.poses_propias = poh_cargar_propias();
    sincronizar_ajustes();

    const ultima = leer_json(CLAVE_ULTIMA_POSE, 'selfie_paz');
    seleccionarPose(ultima, false);

    document.addEventListener('click', (evento) => {
        const boton = evento.target.closest('[data-accion]');
        if (!boton) return;
        aplicarAccion(Number(boton.dataset.accion), boton.dataset.valor);
    });
    document.querySelectorAll('[data-ajuste]').forEach((control) => {
        control.addEventListener(control.type === 'range' ? 'input' : 'change', () => cambiarAjuste(control));
    });
    el.archivo_foto.addEventListener('change', crearPoseDesdeArchivo);
    el.archivo_json.addEventListener('change', importarPoses);
    el.tipo_pose.addEventListener('change', actualizar_miniatura_creacion);
    el.mano_pose.addEventListener('change', actualizar_miniatura_creacion);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && estado.iniciada) el.video.play().catch(() => {});
    });
    new ResizeObserver(ajustar_lienzo).observe(el.escenario);

    if (!navigator.canShare) el.boton_compartir.classList.add('oculto');
    if (!camh_disponible()) {
        el.boton_iniciar.disabled = true;
        mostrar_estado_carga('La cámara solo funciona con https://. Abre la dirección https que muestra el servidor.', true);
    }
    cargar_ultima_foto();
    registrar_app();
}

//Registra el service worker (app instalable y sin conexion). Solo funciona con un certificado valido
function registrar_app() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    // Si habia una version anterior y se instala una nueva, recargar una vez para usarla
    const habia_version = !!navigator.serviceWorker.controller;
    let recargando = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!habia_version || recargando) return;
        recargando = true;
        window.location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .then((registro) => registro.update())
        .catch(() => { /* certificado propio: se ignora */ });
}

//Acciones de los botones (data-accion):
//0 iniciar | 1 cambiar camara | 2 mostrar/ocultar guia | 3 abrir poses | 4 cerrar paneles | 5 disparar
//6 auto on/off | 7 invertir pose | 8 abrir ajustes | 9 cambiar pestana | 10 otra foto / cerrar foto | 11 guardar foto
//12 compartir foto | 13 pose desde foto | 14 pose desde camara | 15 guardar pose | 16 exportar | 17 importar
//18 seleccionar pose | 19 eliminar pose propia | 20 abrir galeria | 21 ver foto de la galeria | 22 eliminar foto
//23 siguiente nivel de zoom (alejar/acercar) | 24 agrandar/achicar la foto de la pose
function aplicarAccion(accion, valor) {
    switch (accion) {
        case 0:
            iniciar_app();
            break;
        case 1:
            cambiar_camara();
            break;
        case 2:
            estado.guia_visible = !estado.guia_visible;
            el.boton_guia.classList.toggle('apagado', !estado.guia_visible);
            actualizar_referencia();
            break;
        case 3:
            estado.pestana = pestana_de_pose(estado.pose_actual);
            renderizar_biblioteca();
            abrir_panel(el.hoja_poses);
            break;
        case 4:
            cerrar_paneles();
            break;
        case 5:
            if (estado.iniciada) tomar_foto();
            break;
        case 6:
            estado.auto = !estado.auto;
            el.auto_chip.classList.toggle('activo', estado.auto);
            reiniciar_disparo();
            break;
        case 7:
            estado.invertida = !estado.invertida;
            el.boton_invertir.classList.toggle('activo', estado.invertida);
            preparar_objetivo();
            actualizar_cabecera();
            reiniciar_disparo();
            break;
        case 8:
            cargar_lentes_traseros();
            abrir_panel(el.hoja_ajustes);
            break;
        case 9:
            estado.pestana = valor;
            renderizar_biblioteca();
            break;
        case 10:
            cerrar_vista_previa();
            break;
        case 11:
            guardar_foto();
            break;
        case 12:
            compartir_foto();
            break;
        case 13:
            el.archivo_foto.value = '';
            el.archivo_foto.click();
            break;
        case 14:
            crearPoseDesdeCamara();
            break;
        case 15:
            guardarPoseCreada();
            break;
        case 16:
            exportarPoses();
            break;
        case 17:
            el.archivo_json.value = '';
            el.archivo_json.click();
            break;
        case 18:
            seleccionarPose(valor, true);
            cerrar_paneles();
            break;
        case 19:
            eliminarPose(valor);
            break;
        case 20:
            abrir_galeria();
            break;
        case 21:
            verFotoGaleria(valor);
            break;
        case 22:
            eliminarFotoActual();
            break;
        case 23:
            cambiarZoom();
            break;
        case 24:
            el.referencia.classList.toggle('grande');
            break;
    }
}

//Carga el detector, abre la camara y arranca el ciclo de deteccion
async function iniciar_app() {
    el.boton_iniciar.disabled = true;
    vozh_iniciar();
    galh_pedir_persistencia();
    try {
        mostrar_estado_carga('Cargando detector de poses…');
        await deth_ajustar_personas(estado.personas_objetivo.length);
        await deth_iniciar(estado.ajustes.modelo);
        mostrar_estado_carga('Abriendo cámara…');
        const orientacion = estado.pose_actual?.tipo === 'frontal' ? estado.orientacion : 'user';
        await abrir_camara(orientacion);
        estado.iniciada = true;
        el.inicio.classList.add('oculto');
        proponer_pista(poh_es_pareja(estado.pose_actual) ? 'Colóquense cada uno en su silueta' : 'Colócate dentro de la silueta', false, true);
        requestAnimationFrame(bucle);
    } catch (error) {
        el.boton_iniciar.disabled = false;
        const mensaje = error?.name === 'NotAllowedError'
            ? 'Permiso de cámara denegado. Actívalo en los ajustes del navegador y vuelve a intentar.'
            : `No se pudo iniciar: ${error?.message || error}`;
        mostrar_estado_carga(mensaje, true);
    }
}

function mostrar_estado_carga(texto, es_error = false) {
    el.estado_carga.textContent = texto;
    el.estado_carga.classList.toggle('error', es_error);
}

//Abre una camara y ajusta el espejo de la vista.
//En la trasera usa el lente elegido en ajustes; si ya no existe, vuelve al automatico
async function abrir_camara(orientacion) {
    estado.cambiando_camara = true;
    try {
        const lente = orientacion === 'environment' ? estado.ajustes.lente_trasero || null : null;
        let info;
        try {
            info = await camh_abrir(el.video, orientacion, lente);
        } catch (error) {
            if (!lente) throw error;
            estado.ajustes.lente_trasero = '';
            escribir_json(CLAVE_AJUSTES, estado.ajustes);
            info = await camh_abrir(el.video, orientacion);
        }
        estado.orientacion = orientacion;
        estado.espejo = info.orientacion === 'user';
        estado.video_ancho = info.ancho;
        estado.video_alto = info.alto;
        estado.landmarks_suaves = [];
        estado.ultimo_tiempo_video = -1;
        el.video.classList.toggle('espejo', estado.espejo);
        el.lienzo.classList.toggle('espejo', estado.espejo);
        actualizar_referencia();
        recalcular_encaje();
        reiniciar_disparo();
        await preparar_zoom();
    } finally {
        estado.cambiando_camara = false;
    }
}

//Arma los niveles de zoom que permite la camara y arranca en el mas alejado
async function preparar_zoom() {
    const rango = camh_rango_zoom();
    estado.zoom_niveles = [];
    estado.zoom_indice = 0;
    if (rango) {
        const candidatos = [rango.min, 1, 2, 3].filter((valor) => valor >= rango.min && valor <= rango.max);
        estado.zoom_niveles = [...new Set(candidatos.map((valor) => Math.round(valor * 10) / 10))].sort((a, b) => a - b);
        if (estado.zoom_niveles.length) await camh_aplicar_zoom(estado.zoom_niveles[0]).catch(() => {});
    }
    actualizar_chip_zoom();
}

//Pasa al siguiente nivel de zoom (al llegar al maximo vuelve al mas alejado)
async function cambiarZoom() {
    if (estado.zoom_niveles.length < 2) return;
    estado.zoom_indice = (estado.zoom_indice + 1) % estado.zoom_niveles.length;
    await camh_aplicar_zoom(estado.zoom_niveles[estado.zoom_indice]).catch(() => {});
    actualizar_chip_zoom();
}

function actualizar_chip_zoom() {
    const nivel = estado.zoom_niveles[estado.zoom_indice];
    el.zoom_chip.classList.toggle('oculto', estado.zoom_niveles.length < 2);
    if (nivel !== undefined) el.zoom_chip.textContent = `${String(nivel).replace('.', ',')}x`;
}

//Llena el selector de lentes traseros (los nombres solo se conocen despues de dar permiso)
async function cargar_lentes_traseros() {
    if (!estado.iniciada) return;
    const lentes = await camh_lentes_traseros().catch(() => []);
    const opciones = [{ id: '', etiqueta: 'Automático' }, ...lentes.map((lente, indice) => ({ id: lente.id, etiqueta: `Lente ${indice + 1}` }))];
    el.lente_trasero.replaceChildren(...opciones.map((opcion) => {
        const elemento = document.createElement('option');
        elemento.value = opcion.id;
        elemento.textContent = opcion.etiqueta;
        return elemento;
    }));
    el.lente_trasero.value = lentes.some((lente) => lente.id === estado.ajustes.lente_trasero) ? estado.ajustes.lente_trasero : '';
    el.lente_trasero.closest('.ajuste').classList.toggle('oculto', lentes.length < 2);
}

//Cambia entre camara frontal y trasera
async function cambiar_camara() {
    if (!estado.iniciada || estado.cambiando_camara) return;
    const nueva = estado.orientacion === 'user' ? 'environment' : 'user';
    try {
        await abrir_camara(nueva);
    } catch {
        proponer_pista('No se pudo cambiar de cámara', false, true);
        await abrir_camara(estado.orientacion).catch(() => {});
    }
}

//Todas las poses disponibles (base + propias)
function todas_las_poses() {
    return [...estado.poses_base, ...estado.poses_propias];
}

function pestana_de_pose(pose) {
    if (pose?.propia) return 'propias';
    if (poh_es_pareja(pose)) return 'pareja';
    return pose?.tipo || 'selfie';
}

//Selecciona la pose objetivo; en selfie cambia a la camara frontal
function seleccionarPose(id, cambiar_camara_auto) {
    const pose = todas_las_poses().find((p) => p.id === id) || estado.poses_base[0];
    estado.pose_actual = pose;
    estado.invertida = false;
    el.boton_invertir.classList.remove('activo');
    preparar_objetivo();
    actualizar_cabecera();
    reiniciar_disparo();
    escribir_json(CLAVE_ULTIMA_POSE, pose.id);
    deth_ajustar_personas(pose.personas.length).catch(() => {});
    estado.landmarks_suaves = [];
    if (cambiar_camara_auto && estado.iniciada && pose.tipo === 'selfie' && estado.orientacion !== 'user') {
        abrir_camara('user').catch(() => {});
    }
}

//Prepara los puntos de cada persona objetivo (aplicando espejo si se invirtio)
function preparar_objetivo() {
    const originales = estado.pose_actual.personas;
    const personas = estado.invertida ? poh_espejar(originales) : originales;
    estado.personas_objetivo = personas.map((persona) => ({ puntos: gh_puntos_desde_pose(persona.puntos), ignorar: persona.ignorar || [] }));
    estado.resultados = null;
    recalcular_encaje();
}

function actualizar_cabecera() {
    const pose = estado.pose_actual;
    el.pose_tipo.textContent = (pose.tipo === 'selfie' ? 'Selfie' : 'Frontal') + (poh_es_pareja(pose) ? ' ×2' : '');
    el.pose_tipo.classList.toggle('frontal', pose.tipo === 'frontal');
    el.pose_nombre.textContent = pose.nombre + (estado.invertida ? ' ⇆' : '');
    actualizar_referencia();
}

//Foto real de la pose en la esquina. Se voltea igual que la vista de la camara
//(y otra vez si la pose se invirtio) para que se vea como un espejo de lo que hay que hacer
function actualizar_referencia() {
    const pose = estado.pose_actual;
    const mostrar = !!pose?.foto && estado.guia_visible && estado.ajustes.guia !== 'silueta';
    el.referencia.classList.toggle('oculto', !mostrar);
    if (!mostrar) return;
    if (el.foto_referencia.getAttribute('src') !== pose.foto) el.foto_referencia.src = pose.foto;
    el.foto_referencia.classList.toggle('espejo', estado.espejo !== estado.invertida);
    el.credito_referencia.textContent = pose.credito || '';
}

//La silueta se dibuja si la pose no tiene foto o si el ajuste la pide
function silueta_visible() {
    return estado.guia_visible && (!estado.pose_actual?.foto || estado.ajustes.guia !== 'foto');
}

//Ajusta el canvas al tamano de la pantalla
function ajustar_lienzo() {
    const lienzo = dibh_ajustar_lienzo(el.lienzo);
    estado.ctx = lienzo.ctx;
    estado.lienzo_ancho = lienzo.ancho;
    estado.lienzo_alto = lienzo.alto;
    recalcular_encaje();
}

//Calcula donde van las siluetas en pantalla (frontal deja libre la zona de botones)
function recalcular_encaje() {
    if (!estado.personas_objetivo.length || !estado.lienzo_ancho) return;
    const tipo = estado.pose_actual.tipo;
    // Zona donde se ve el video: en vista completa quedan franjas negras arriba y abajo
    const zona = zona_video();
    const datos = {
        personas: estado.personas_objetivo,
        tipo,
        ancho: zona.ancho,
        alto: zona.alto,
        margen_sup: Math.max(0, (tipo === 'frontal' ? 118 : 64) - zona.y),
        margen_inf: Math.max(0, (tipo === 'frontal' ? 180 : 20) - (estado.lienzo_alto - zona.y - zona.alto)),
    };
    const encaje = dibh_calcular_encaje(datos);
    estado.encaje = { ...encaje, dx: encaje.dx + zona.x, dy: encaje.dy + zona.y };
}

//Rectangulo que ocupa el video dentro del lienzo
function zona_video() {
    if (!estado.video_ancho || !estado.video_alto) return { x: 0, y: 0, ancho: estado.lienzo_ancho, alto: estado.lienzo_alto };
    const mapeo = mapeo_video();
    const ancho = Math.min(estado.lienzo_ancho, estado.video_ancho * mapeo.escala);
    const alto = Math.min(estado.lienzo_alto, estado.video_alto * mapeo.escala);
    return { x: Math.max(0, mapeo.dx), y: Math.max(0, mapeo.dy), ancho, alto };
}

function mapeo_video() {
    return dibh_mapeo_video(estado.video_ancho, estado.video_alto, estado.lienzo_ancho, estado.lienzo_alto, estado.ajustes.vista === 'completa');
}

//Ciclo principal: detectar, comparar, disparar y dibujar en cada cuadro
function bucle() {
    requestAnimationFrame(bucle);
    if (!deth_listo() || estado.cambiando_camara || el.video.readyState < 2) return;
    // El tamano real del video puede cambiar despues de abrir la camara (rotacion, ajuste del telefono)
    const ancho_antes = estado.video_ancho;
    const alto_antes = estado.video_alto;
    estado.video_ancho = el.video.videoWidth || estado.video_ancho;
    estado.video_alto = el.video.videoHeight || estado.video_alto;
    if (ancho_antes !== estado.video_ancho || alto_antes !== estado.video_alto) recalcular_encaje();
    const tiempo = el.video.currentTime;
    if (tiempo !== estado.ultimo_tiempo_video) {
        estado.ultimo_tiempo_video = tiempo;
        try {
            procesar_cuadro(deth_detectar_video(el.video, performance.now()));
        } catch (error) {
            console.warn('Error de deteccion', error);
        }
    }
    manejar_disparo();
    dibujar();
}

//Centro horizontal de una persona (entre los hombros) en la imagen
function centro_x(landmarks) {
    return (landmarks[GH_PUNTOS.hombro_der].x + landmarks[GH_PUNTOS.hombro_izq].x) / 2;
}

//Suaviza los puntos entre cuadros para que la silueta no tiemble (por persona, ya ordenadas)
function suavizar(lista) {
    const previo = estado.landmarks_suaves;
    const mismo_numero = previo.length === lista.length;
    return lista.map((landmarks, persona) => landmarks.map((lm, i) => {
        const visibilidad = lm.visibility ?? 1;
        if (!mismo_numero) return { x: lm.x, y: lm.y, visibility: visibilidad };
        const p = previo[persona][i];
        return { x: p.x * 0.45 + lm.x * 0.55, y: p.y * 0.45 + lm.y * 0.55, visibility: p.visibility * 0.45 + visibilidad * 0.55 };
    }));
}

//Compara cada persona objetivo con una detectada. En pareja prueba los dos acomodos y usa el mejor
function evaluar_personas(tipo) {
    const objetivos = estado.personas_objetivo;
    const comparar = (indice_objetivo, indice_detectado) => {
        const datos = {
            objetivo: objetivos[indice_objetivo].puntos,
            detectado: estado.detecciones[indice_detectado],
            tipo,
            ignorar: objetivos[indice_objetivo].ignorar,
        };
        return { comparacion: gh_comparar(datos), indice: indice_detectado };
    };
    if (objetivos.length === 1) {
        const resultado = comparar(0, 0);
        return { puntaje: resultado.comparacion.puntaje, resultados: [resultado] };
    }
    const opciones = [[0, 1], [1, 0]].map(([a, b]) => [comparar(0, a), comparar(1, b)]);
    const total = (opcion) => opcion[0].comparacion.puntaje + opcion[1].comparacion.puntaje;
    const mejor = total(opciones[0]) >= total(opciones[1]) ? opciones[0] : opciones[1];
    // La pareja solo esta bien cuando los dos lo estan
    return { puntaje: Math.min(mejor[0].comparacion.puntaje, mejor[1].comparacion.puntaje), resultados: mejor };
}

//Nombre del lado en pantalla de una persona detectada (para las pistas en pareja)
function lado_en_pantalla(indice) {
    const en_pantalla = (i) => (estado.espejo ? 1 - centro_x(estado.landmarks_suaves[i]) : centro_x(estado.landmarks_suaves[i]));
    const otro = indice === 0 ? 1 : 0;
    return en_pantalla(indice) < en_pantalla(otro) ? 'Izquierda' : 'Derecha';
}

//Compara las personas del cuadro actual con las objetivo y actualiza puntaje y pista
function procesar_cuadro(resultado_deteccion) {
    const tipo = estado.pose_actual.tipo;
    const necesarias = estado.personas_objetivo.length;
    const lista = (resultado_deteccion?.landmarks || []).slice().sort((a, b) => centro_x(a) - centro_x(b));

    estado.landmarks_suaves = suavizar(lista);
    estado.detecciones = estado.landmarks_suaves.map((lm) => gh_puntos_desde_landmarks(lm, estado.video_ancho, estado.video_alto));

    if (estado.detecciones.length < necesarias) {
        estado.resultados = null;
        estado.puntaje = 0;
        mostrar_puntaje();
        let texto = tipo === 'selfie' ? 'Muestra tu cara y hombros' : 'Ponte frente a la cámara, de cuerpo completo';
        if (necesarias === 2) texto = lista.length ? 'Falta una persona: pónganse los dos en el cuadro' : 'Pónganse los dos frente a la cámara';
        proponer_pista(texto);
        return;
    }

    const evaluacion = evaluar_personas(tipo);
    estado.resultados = evaluacion.resultados;
    estado.puntaje = estado.puntaje * 0.65 + evaluacion.puntaje * 0.35;
    mostrar_puntaje();

    // La pista es para la persona que peor esta; primero el encuadre y luego la correccion
    const prefijo = (resultado, texto) => (necesarias === 2 ? `${lado_en_pantalla(resultado.indice)}: ${texto.charAt(0).toLowerCase()}${texto.slice(1)}` : texto);
    const ordenados = [...evaluacion.resultados].sort((a, b) => a.comparacion.puntaje - b.comparacion.puntaje);
    let pista = null;
    for (const resultado of ordenados) {
        const encuadre = revisar_encuadre(tipo, estado.landmarks_suaves[resultado.indice]);
        if (encuadre) { pista = prefijo(resultado, encuadre); break; }
    }
    if (!pista) {
        for (const resultado of ordenados) {
            const correccion = gh_pista(resultado.comparacion);
            if (correccion) { pista = prefijo(resultado, correccion); break; }
        }
    }
    if (pista) proponer_pista(pista);
    else if (estado.puntaje >= estado.ajustes.umbral) proponer_pista(necesarias === 2 ? '¡Perfecto! No se muevan' : '¡Perfecto! No te muevas', true);
    else proponer_pista('Muy bien, ajusta un poco más');
}

//Revisa que las partes necesarias del cuerpo de una persona se vean en pantalla
function revisar_encuadre(tipo, lm) {
    const mapeo = mapeo_video();
    const se_ve = (nombre) => {
        const punto = lm[GH_PUNTOS[nombre]];
        if (!punto || punto.visibility < 0.5) return false;
        const x = punto.x * estado.video_ancho * mapeo.escala + mapeo.dx;
        const y = punto.y * estado.video_alto * mapeo.escala + mapeo.dy;
        return x >= 0 && x <= estado.lienzo_ancho && y >= 0 && y <= estado.lienzo_alto;
    };
    if (tipo === 'frontal') {
        if (!se_ve('nariz')) return 'Aléjate un poco: no se ve tu cabeza';
        if (!se_ve('tobillo_der') || !se_ve('tobillo_izq')) return 'Aléjate un poco: no se ven tus pies';
        return null;
    }
    if (!se_ve('nariz')) return 'Muestra tu cara en la pantalla';
    if (!se_ve('hombro_der') || !se_ve('hombro_izq')) return 'Aleja un poco el teléfono: no se ven tus hombros';
    return null;
}

//Actualiza el anillo y el porcentaje del boton de disparo
function mostrar_puntaje() {
    const valor = Math.max(0, Math.min(100, Math.round(estado.puntaje)));
    const umbral = estado.ajustes.umbral;
    el.puntaje.textContent = estado.resultados ? `${valor}%` : '--';
    el.anillo.style.strokeDashoffset = String(CIRCUNFERENCIA_ANILLO * (1 - valor / 100));
    el.anillo.style.stroke = valor >= umbral ? 'var(--bien)' : valor >= umbral - 20 ? 'var(--medio)' : 'var(--mal)';
}

//Indica si se habla segun el ajuste de voz y el tipo de pose
function voz_aplica() {
    const voz = estado.ajustes.voz;
    return voz === 'siempre' || (voz === 'frontal' && estado.pose_actual.tipo === 'frontal');
}

//Muestra (y dice) una pista sin cambiarla mas de una vez cada 0.7 s
function proponer_pista(texto, es_bien = false, forzar = false) {
    if (estado.fase_disparo === 'cuenta' && !forzar) return;
    const ahora = performance.now();
    if (!forzar && (texto === estado.pista_texto || ahora - estado.t_pista < 700)) return;
    estado.pista_texto = texto;
    estado.t_pista = ahora;
    el.pista.textContent = texto;
    el.pista.classList.toggle('bien', es_bien);
    if (voz_aplica() && !hay_panel_abierto()) vozh_hablar(texto);
}

//Maquina de estados del disparo automatico: libre -> sosteniendo -> cuenta -> foto
function manejar_disparo() {
    if (!estado.auto || !estado.iniciada || hay_panel_abierto()) return;
    if (estado.fase_disparo === 'pausado' || estado.fase_disparo === 'creando') return;
    const ahora = performance.now();
    if (ahora < estado.t_enfriamiento) return;
    const umbral = estado.ajustes.umbral;
    const coincide = !!estado.resultados && estado.puntaje >= umbral;

    switch (estado.fase_disparo) {
        case 'libre':
            if (coincide) {
                estado.fase_disparo = 'sosteniendo';
                estado.t_sosteniendo = ahora;
            }
            break;
        case 'sosteniendo':
            if (!coincide) estado.fase_disparo = 'libre';
            else if (ahora - estado.t_sosteniendo > 600) iniciar_cuenta(ahora);
            break;
        case 'cuenta': {
            if (!estado.resultados || estado.puntaje < umbral - 12) {
                reiniciar_disparo();
                proponer_pista(estado.personas_objetivo.length === 2 ? 'Casi… vuelvan a la pose' : 'Casi… vuelve a la pose', false, true);
                break;
            }
            const duracion = segundos_cuenta() * 1000;
            const restante = Math.ceil((duracion - (ahora - estado.t_cuenta)) / 1000);
            if (restante <= 0) {
                tomar_foto();
            } else if (restante !== estado.ultimo_numero) {
                estado.ultimo_numero = restante;
                el.cuenta.textContent = String(restante);
                if (voz_aplica()) vozh_hablar(NUMEROS[restante], true);
            }
            break;
        }
    }
}

//Selfie cuenta 2 segundos (tienes el telefono en la mano); frontal cuenta 3
function segundos_cuenta() {
    return estado.pose_actual.tipo === 'selfie' ? 2 : 3;
}

function iniciar_cuenta(ahora) {
    estado.fase_disparo = 'cuenta';
    estado.t_cuenta = ahora;
    estado.ultimo_numero = 0;
    el.cuenta.classList.remove('oculto');
    el.pista.textContent = 'Mantén la pose…';
    el.pista.classList.add('bien');
}

function reiniciar_disparo() {
    if (estado.fase_disparo !== 'pausado' && estado.fase_disparo !== 'creando') estado.fase_disparo = 'libre';
    estado.ultimo_numero = 0;
    el.cuenta.classList.add('oculto');
}

//Toma la foto del video (sin silueta), la guarda en la galeria y abre la vista previa
async function tomar_foto() {
    if (estado.fase_disparo === 'pausado' || estado.fase_disparo === 'creando') return;
    estado.fase_disparo = 'pausado';
    el.cuenta.classList.add('oculto');
    el.flash.classList.remove('activo');
    void el.flash.offsetWidth;
    el.flash.classList.add('activo');
    const espejo = estado.espejo && estado.ajustes.guardar_espejo;
    try {
        const foto = await camh_capturar(el.video, espejo);
        mostrar_foto({ ...foto, id: null, desde_galeria: false });
        if (voz_aplica()) vozh_hablar('¡Listo!', true);

        const datos = { blob: foto.blob, pose_nombre: estado.pose_actual.nombre, pose_tipo: estado.pose_actual.tipo };
        galh_guardar(datos)
            .then((guardada) => {
                if (estado.foto_actual?.url === foto.url) estado.foto_actual.id = guardada.id;
                actualizar_boton_galeria(foto.blob);
            })
            .catch(() => proponer_pista('La foto no se pudo guardar en la galería interna; usa Guardar', false, true));
    } catch {
        estado.fase_disparo = 'libre';
        proponer_pista('No se pudo tomar la foto', false, true);
    }
}

//Muestra una foto en la vista previa (recien tomada o desde la galeria)
function mostrar_foto(foto) {
    if (estado.foto_actual) URL.revokeObjectURL(estado.foto_actual.url);
    estado.foto_actual = foto;
    el.foto_previa.src = foto.url;
    el.boton_otra.textContent = foto.desde_galeria ? 'Cerrar' : 'Otra';
    el.boton_eliminar_foto.classList.toggle('oculto', !foto.desde_galeria);
    abrir_modal(el.vista_previa);
}

//Cierra la vista previa; si venia de la camara espera un momento antes de volver a disparar
function cerrar_vista_previa() {
    cerrar_modal(el.vista_previa);
    if (estado.foto_actual?.desde_galeria) return;
    estado.fase_disparo = 'libre';
    estado.t_enfriamiento = performance.now() + 2500;
}

function nombre_archivo_foto() {
    const f = new Date();
    const dos = (n) => String(n).padStart(2, '0');
    return `posecam_${f.getFullYear()}${dos(f.getMonth() + 1)}${dos(f.getDate())}_${dos(f.getHours())}${dos(f.getMinutes())}${dos(f.getSeconds())}.jpg`;
}

function descargar(url, nombre) {
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
}

function guardar_foto() {
    if (estado.foto_actual) descargar(estado.foto_actual.url, nombre_archivo_foto());
}

//Comparte la foto (en el telefono permite guardarla en Galeria/Fotos o mandarla por WhatsApp)
async function compartir_foto() {
    if (!estado.foto_actual) return;
    const archivo = new File([estado.foto_actual.blob], nombre_archivo_foto(), { type: 'image/jpeg' });
    const datos = { files: [archivo], title: 'PoseCam' };
    try {
        if (navigator.canShare?.(datos)) await navigator.share(datos);
        else guardar_foto();
    } catch { /* el usuario cancelo */ }
}

//Galeria: miniatura del boton con la ultima foto
function actualizar_boton_galeria(blob) {
    if (estado.url_ultima_foto) URL.revokeObjectURL(estado.url_ultima_foto);
    estado.url_ultima_foto = blob ? URL.createObjectURL(blob) : null;
    el.ultima_foto.src = estado.url_ultima_foto || '';
    el.ultima_foto.classList.toggle('oculto', !blob);
    el.icono_galeria.classList.toggle('oculto', !!blob);
}

async function cargar_ultima_foto() {
    try {
        const fotos = await galh_listar();
        actualizar_boton_galeria(fotos[0]?.blob || null);
    } catch {
        actualizar_boton_galeria(null);
    }
}

//Abre la hoja de galeria con todas las fotos guardadas
async function abrir_galeria() {
    await renderizar_galeria();
    abrir_panel(el.hoja_galeria);
}

async function renderizar_galeria() {
    estado.urls_galeria.forEach((url) => URL.revokeObjectURL(url));
    estado.urls_galeria = [];
    el.rejilla_galeria.innerHTML = '';
    let fotos = [];
    try {
        fotos = await galh_listar();
    } catch {
        el.rejilla_galeria.innerHTML = '<p class="vacio">Este navegador no permite guardar fotos dentro de la app.</p>';
        return;
    }
    if (!fotos.length) {
        el.rejilla_galeria.innerHTML = '<p class="vacio">Todavía no hay fotos. ¡Toma la primera!</p>';
        return;
    }
    for (const foto of fotos) {
        const url = URL.createObjectURL(foto.blob);
        estado.urls_galeria.push(url);
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'miniatura-foto';
        boton.dataset.accion = '21';
        boton.dataset.valor = foto.id;
        const imagen = document.createElement('img');
        imagen.src = url;
        imagen.alt = foto.pose_nombre || 'Foto';
        imagen.loading = 'lazy';
        boton.append(imagen);
        if (foto.pose_nombre) {
            const etiqueta = document.createElement('span');
            etiqueta.textContent = foto.pose_nombre;
            boton.append(etiqueta);
        }
        el.rejilla_galeria.append(boton);
    }
}

//Abre una foto de la galeria en la vista previa
async function verFotoGaleria(id) {
    const foto = await galh_obtener(id).catch(() => null);
    if (!foto) return;
    mostrar_foto({ blob: foto.blob, url: URL.createObjectURL(foto.blob), id: foto.id, desde_galeria: true });
}

//Elimina de la galeria la foto que se esta viendo
async function eliminarFotoActual() {
    const foto = estado.foto_actual;
    if (!foto?.id || !window.confirm('¿Eliminar esta foto de la galería de PoseCam?')) return;
    await galh_eliminar(foto.id).catch(() => {});
    cerrar_modal(el.vista_previa);
    await renderizar_galeria();
    await cargar_ultima_foto();
}

//Paneles y modales
function hay_panel_abierto() {
    return !!document.querySelector('.hoja.abierta, .modal.abierta');
}
function abrir_panel(panel) {
    cerrar_paneles();
    panel.classList.add('abierta');
    panel.setAttribute('aria-hidden', 'false');
    reiniciar_disparo();
}
function cerrar_paneles() {
    document.querySelectorAll('.hoja.abierta, #modal_crear.abierta').forEach((panel) => {
        panel.classList.remove('abierta');
        panel.setAttribute('aria-hidden', 'true');
    });
}
function abrir_modal(modal) {
    modal.classList.add('abierta');
    modal.setAttribute('aria-hidden', 'false');
}
function cerrar_modal(modal) {
    modal.classList.remove('abierta');
    modal.setAttribute('aria-hidden', 'true');
}

//Dibuja las siluetas guia (y el esqueleto de cada persona si esta activado)
function dibujar() {
    const ctx = estado.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, estado.lienzo_ancho, estado.lienzo_alto);
    if (silueta_visible() && estado.encaje) {
        const personas = estado.personas_objetivo.map((objetivo, i) => ({
            puntos: objetivo.puntos,
            ignorar: objetivo.ignorar,
            colores_huesos: estado.resultados?.[i]?.comparacion.por_hueso || {},
        }));
        const datos = { personas, encaje: estado.encaje, tipo: estado.pose_actual.tipo, opacidad: 0.42 };
        dibh_dibujar_siluetas(ctx, datos);
    }
    if (estado.ajustes.esqueleto && estado.detecciones.length) {
        const mapeo = mapeo_video();
        dibh_dibujar_esqueleto(ctx, estado.detecciones, mapeo);
    }
}

//Biblioteca de poses por pestana
function renderizar_biblioteca() {
    document.querySelectorAll('.pestana').forEach((boton) => boton.classList.toggle('activa', boton.dataset.valor === estado.pestana));
    el.descripcion_pestana.textContent = DESCRIPCIONES[estado.pestana];
    el.acciones_propias.classList.toggle('oculto', estado.pestana !== 'propias');

    let lista;
    switch (estado.pestana) {
        case 'propias':
            lista = estado.poses_propias;
            break;
        case 'pareja':
            lista = estado.poses_base.filter((pose) => poh_es_pareja(pose));
            break;
        default:
            lista = estado.poses_base.filter((pose) => pose.tipo === estado.pestana && !poh_es_pareja(pose));
    }

    el.rejilla.innerHTML = '';
    if (!lista.length) {
        el.rejilla.innerHTML = '<p class="vacio">Todavía no tienes poses propias.</p>';
        return;
    }
    const con_chip = estado.pestana === 'propias' || estado.pestana === 'pareja';
    for (const pose of lista) {
        const tarjeta = document.createElement('div');
        tarjeta.className = 'tarjeta-pose' + (pose.id === estado.pose_actual?.id ? ' seleccionada' : '') + (poh_es_pareja(pose) ? ' pareja' : '');
        tarjeta.dataset.accion = '18';
        tarjeta.dataset.valor = pose.id;
        tarjeta.setAttribute('role', 'button');

        // Poses base: la foto real. Poses propias: la silueta dibujada
        let miniatura;
        if (pose.foto) {
            miniatura = document.createElement('img');
            miniatura.src = pose.foto;
            miniatura.alt = '';
            miniatura.loading = 'lazy';
        } else {
            miniatura = document.createElement('canvas');
            miniatura.classList.toggle('espejo', estado.espejo);
        }
        const nombre = document.createElement('span');
        nombre.textContent = pose.nombre;
        tarjeta.append(miniatura, nombre);

        if (con_chip) {
            const chip = document.createElement('b');
            chip.className = 'tipo-mini' + (pose.tipo === 'frontal' ? ' frontal' : '');
            chip.textContent = (pose.tipo === 'selfie' ? 'Selfie' : 'Frontal') + (poh_es_pareja(pose) ? ' ×2' : '');
            tarjeta.append(chip);
        }
        if (pose.propia) {
            const borrar = document.createElement('button');
            borrar.type = 'button';
            borrar.className = 'borrar';
            borrar.dataset.accion = '19';
            borrar.dataset.valor = pose.id;
            borrar.setAttribute('aria-label', 'Eliminar pose');
            borrar.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
            tarjeta.append(borrar);
        }
        el.rejilla.append(tarjeta);
        if (!pose.foto) dibh_dibujar_miniatura(miniatura, pose.personas, pose.tipo);
    }
}

//Elimina una pose propia (si era la actual, vuelve a la primera pose base)
function eliminarPose(id) {
    const pose = estado.poses_propias.find((p) => p.id === id);
    if (!pose || !window.confirm(`¿Eliminar la pose "${pose.nombre}"?`)) return;
    poh_eliminar_propia(id);
    estado.poses_propias = poh_cargar_propias();
    if (estado.pose_actual?.id === id) seleccionarPose(estado.poses_base[0].id, false);
    renderizar_biblioteca();
}

//Crear pose: desde una foto de la galeria (1 o 2 personas)
async function crearPoseDesdeArchivo() {
    const archivo = el.archivo_foto.files?.[0];
    if (!archivo) return;
    const url = URL.createObjectURL(archivo);
    abrir_creacion(null, 'Buscando la pose en la foto…');
    try {
        if (!deth_listo()) await deth_iniciar(estado.ajustes.modelo);
        const imagen = new Image();
        imagen.src = url;
        await imagen.decode();
        const resultado = await deth_detectar_imagen(imagen);
        const pose = poh_desde_landmarks(resultado?.landmarks || [], imagen.naturalWidth, imagen.naturalHeight);
        if (pose) abrir_creacion(pose, mensaje_creacion(pose));
        else abrir_creacion(null, 'No encontré a una persona clara en la foto. Prueba con otra.');
    } catch (error) {
        abrir_creacion(null, `No se pudo leer la foto: ${error?.message || error}`);
    } finally {
        URL.revokeObjectURL(url);
    }
}

function mensaje_creacion(pose) {
    return pose.personas.length > 1 ? 'Encontré 2 personas: se guardará como pose en pareja.' : 'Revisa la silueta y ponle un nombre.';
}

//Crear pose: posando frente a la camara con cuenta regresiva de 5 segundos (detecta hasta 2 personas)
async function crearPoseDesdeCamara() {
    if (!estado.iniciada) return;
    cerrar_paneles();
    estado.fase_disparo = 'creando';
    await deth_ajustar_personas(2).catch(() => {});
    estado.landmarks_suaves = [];
    el.cuenta.classList.remove('oculto');
    for (let segundo = 5; segundo > 0; segundo--) {
        el.cuenta.textContent = String(segundo);
        el.pista.textContent = 'Haz la pose que quieres guardar…';
        vozh_hablar(NUMEROS[segundo], true);
        await new Promise((resolver) => setTimeout(resolver, 1000));
    }
    el.cuenta.classList.add('oculto');
    const lista = estado.landmarks_suaves;
    await deth_ajustar_personas(estado.personas_objetivo.length).catch(() => {});
    estado.landmarks_suaves = [];
    estado.fase_disparo = 'libre';
    estado.t_enfriamiento = performance.now() + 2500;
    const pose = lista.length ? poh_desde_landmarks(lista, estado.video_ancho, estado.video_alto) : null;
    if (pose) abrir_creacion(pose, mensaje_creacion(pose));
    else proponer_pista('No te vi bien. Inténtalo de nuevo', false, true);
}

//Abre el formulario de pose nueva con su miniatura
function abrir_creacion(pose, mensaje) {
    estado.pose_en_creacion = pose;
    el.mensaje_creacion.textContent = mensaje;
    el.mensaje_creacion.classList.toggle('error', !pose && !mensaje.endsWith('…'));
    el.boton_guardar_pose.disabled = !pose;
    if (pose) {
        el.nombre_pose.value = '';
        el.tipo_pose.value = pose.tipo_sugerido;
        el.mano_pose.value = pose.tipo_sugerido === 'selfie' ? 'der' : 'ninguna';
    }
    cerrar_paneles();
    abrir_modal(el.modal_crear);
    actualizar_miniatura_creacion();
}

//Personas que se van a guardar segun el tipo y la mano que sostiene el telefono
//En pareja selfie no se evaluan los brazos de afuera (uno de ellos sostiene el telefono)
function personas_en_creacion() {
    const tipo = el.tipo_pose.value;
    const personas = estado.pose_en_creacion.personas;
    if (personas.length > 1) {
        return personas.map((persona, i) => ({
            puntos: persona.puntos,
            ignorar: tipo === 'selfie' ? [i === 0 ? 'brazo_der' : 'brazo_izq'] : [],
        }));
    }
    const mano = el.mano_pose.value;
    const ignorar = tipo === 'selfie' && mano !== 'ninguna' ? [`brazo_${mano}`] : [];
    return [{ puntos: personas[0].puntos, ignorar }];
}

function actualizar_miniatura_creacion() {
    const es_pareja = (estado.pose_en_creacion?.personas.length || 0) > 1;
    el.fila_mano.classList.toggle('oculto', el.tipo_pose.value !== 'selfie' || es_pareja);
    el.nota_pareja.classList.toggle('oculto', !es_pareja);
    const ctx = el.miniatura_creacion.getContext('2d');
    if (!estado.pose_en_creacion) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, el.miniatura_creacion.width, el.miniatura_creacion.height);
        return;
    }
    dibh_dibujar_miniatura(el.miniatura_creacion, personas_en_creacion(), el.tipo_pose.value);
}

//Guarda la pose creada en "Mis poses" y la deja seleccionada
function guardarPoseCreada() {
    if (!estado.pose_en_creacion) return;
    const nombre = el.nombre_pose.value.trim() || `Mi pose ${estado.poses_propias.length + 1}`;
    const pose = {
        id: `propia_${Date.now().toString(36)}`,
        tipo: el.tipo_pose.value,
        nombre,
        descripcion: 'Pose propia',
        propia: true,
        personas: personas_en_creacion(),
    };
    if (!poh_guardar_propia(pose)) {
        el.mensaje_creacion.textContent = 'No se pudo guardar (almacenamiento del navegador bloqueado).';
        el.mensaje_creacion.classList.add('error');
        return;
    }
    estado.poses_propias = poh_cargar_propias();
    estado.pose_en_creacion = null;
    cerrar_modal(el.modal_crear);
    seleccionarPose(pose.id, true);
    proponer_pista(`Pose "${nombre}" guardada`, true, true);
}

//Descarga un JSON con las poses propias
function exportarPoses() {
    const blob = new Blob([poh_exportar()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    descargar(url, 'posecam_mis_poses.json');
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

//Importa poses desde un JSON exportado
async function importarPoses() {
    const archivo = el.archivo_json.files?.[0];
    if (!archivo) return;
    try {
        const cantidad = poh_importar(await archivo.text());
        estado.poses_propias = poh_cargar_propias();
        renderizar_biblioteca();
        el.descripcion_pestana.textContent = `Se importaron ${cantidad} poses.`;
    } catch {
        el.descripcion_pestana.textContent = 'Ese archivo no es una exportación válida de PoseCam.';
    }
}

//Ajustes: guarda el cambio y aplica su efecto
async function cambiarAjuste(control) {
    const clave = control.dataset.ajuste;
    const valor = control.type === 'checkbox' ? control.checked : control.type === 'range' ? Number(control.value) : control.value;
    estado.ajustes[clave] = valor;
    escribir_json(CLAVE_AJUSTES, estado.ajustes);

    switch (clave) {
        case 'umbral':
            el.valor_umbral.textContent = `${valor}%`;
            break;
        case 'voz':
            if (valor === 'nunca') vozh_callar();
            break;
        case 'vista':
            aplicar_vista();
            break;
        case 'guia':
            actualizar_referencia();
            break;
        case 'lente_trasero':
            if (estado.iniciada && estado.orientacion === 'environment') await abrir_camara('environment').catch(() => {});
            break;
        case 'modelo':
            if (!estado.iniciada) break;
            proponer_pista('Cargando modelo…', false, true);
            try {
                await deth_cambiar_modelo(valor);
                proponer_pista('Modelo listo', true, true);
            } catch {
                proponer_pista('No se pudo cargar ese modelo', false, true);
            }
            break;
    }
}

//Pone los controles de ajustes con los valores guardados
function sincronizar_ajustes() {
    document.querySelectorAll('[data-ajuste]').forEach((control) => {
        const valor = estado.ajustes[control.dataset.ajuste];
        if (control.type === 'checkbox') control.checked = !!valor;
        else control.value = String(valor);
    });
    el.valor_umbral.textContent = `${estado.ajustes.umbral}%`;
    aplicar_vista();
}

//Vista completa (se ve todo lo que sale en la foto) o pantalla llena (recorta los lados)
function aplicar_vista() {
    el.video.classList.toggle('completa', estado.ajustes.vista === 'completa');
    recalcular_encaje();
}

primera_carga();
