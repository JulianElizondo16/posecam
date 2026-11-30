// Dibujo de las siluetas guia, el esqueleto del usuario y las miniaturas (prefijo dibh_)
import { gh_puntos_desde_pose } from './geometria_helper.js';

// Segmentos que forman la silueta: desde, hasta, hueso que lo colorea, grosor relativo al ancho de hombros
const DIBH_SEGMENTOS = [
    ['hombro_der', 'codo_der', 'brazo_der', 0.24],
    ['codo_der', 'muneca_der', 'antebrazo_der', 0.2],
    ['hombro_izq', 'codo_izq', 'brazo_izq', 0.24],
    ['codo_izq', 'muneca_izq', 'antebrazo_izq', 0.2],
    ['cadera_der', 'rodilla_der', 'muslo_der', 0.3],
    ['rodilla_der', 'tobillo_der', 'canilla_der', 0.24],
    ['cadera_izq', 'rodilla_izq', 'muslo_izq', 0.3],
    ['rodilla_izq', 'tobillo_izq', 'canilla_izq', 0.24],
];

// Grupo de cada punto, para saber que no se dibuja cuando se ignora un brazo o pierna
const DIBH_GRUPO_PUNTO = {
    codo_der: 'brazo_der', muneca_der: 'brazo_der', codo_izq: 'brazo_izq', muneca_izq: 'brazo_izq',
    rodilla_der: 'pierna_der', tobillo_der: 'pierna_der', rodilla_izq: 'pierna_izq', tobillo_izq: 'pierna_izq',
};
const DIBH_GRUPO_HUESO = {
    brazo_der: 'brazo_der', antebrazo_der: 'brazo_der', brazo_izq: 'brazo_izq', antebrazo_izq: 'brazo_izq',
    muslo_der: 'pierna_der', canilla_der: 'pierna_der', muslo_izq: 'pierna_izq', canilla_izq: 'pierna_izq',
};

// Lineas del esqueleto del usuario
const DIBH_ESQUELETO = [
    ['hombro_der', 'hombro_izq'], ['hombro_der', 'codo_der'], ['codo_der', 'muneca_der'],
    ['hombro_izq', 'codo_izq'], ['codo_izq', 'muneca_izq'], ['hombro_der', 'cadera_der'], ['hombro_izq', 'cadera_izq'],
    ['cadera_der', 'cadera_izq'], ['cadera_der', 'rodilla_der'], ['rodilla_der', 'tobillo_der'],
    ['cadera_izq', 'rodilla_izq'], ['rodilla_izq', 'tobillo_izq'], ['centro_hombros', 'nariz'],
];
const DIBH_COLORES_ESQUELETO = ['rgba(56, 189, 248, 0.9)', 'rgba(244, 114, 182, 0.9)'];

// Ajusta el tamano interno del canvas a su tamano en pantalla (nitido en pantallas retina)
export function dibh_ajustar_lienzo(lienzo) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ancho = lienzo.clientWidth;
    const alto = lienzo.clientHeight;
    lienzo.width = Math.round(ancho * dpr);
    lienzo.height = Math.round(alto * dpr);
    const ctx = lienzo.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, ancho, alto };
}

function dibh_distancia(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

// Ancho de hombros de una persona (referencia para grosores y cabeza)
function dibh_ancho_hombros(puntos) {
    return puntos.hombro_der && puntos.hombro_izq ? dibh_distancia(puntos.hombro_der, puntos.hombro_izq) : 0.22;
}

// Cabeza ovalada proporcional al ancho de hombros (un poco mas grande que la real para que se vea)
function dibh_medidas_cabeza(ancho_hombros) {
    return { radio_x: ancho_hombros * 0.3, radio_y: ancho_hombros * 0.38 };
}

// Capa auxiliar: las siluetas se dibujan opacas y luego se pegan con transparencia, asi no se notan los cruces
let dibh_capa = null;
function dibh_obtener_capa(ctx) {
    if (!dibh_capa) dibh_capa = document.createElement('canvas');
    if (dibh_capa.width !== ctx.canvas.width || dibh_capa.height !== ctx.canvas.height) {
        dibh_capa.width = ctx.canvas.width;
        dibh_capa.height = ctx.canvas.height;
    }
    const capa_ctx = dibh_capa.getContext('2d');
    capa_ctx.setTransform(1, 0, 0, 1, 0, 0);
    capa_ctx.clearRect(0, 0, dibh_capa.width, dibh_capa.height);
    capa_ctx.setTransform(ctx.getTransform());
    return capa_ctx;
}

// Indica si un punto se dibuja segun el tipo de pose y los grupos ignorados
function dibh_punto_visible(nombre, tipo, ignorar) {
    const grupo = DIBH_GRUPO_PUNTO[nombre];
    if (grupo && ignorar.includes(grupo)) return false;
    if (tipo === 'selfie' && (nombre.startsWith('rodilla') || nombre.startsWith('tobillo') || nombre.startsWith('cadera') || nombre === 'centro_caderas')) return false;
    return true;
}

// Calcula escala y desplazamiento para que todas las siluetas quepan en pantalla
export function dibh_calcular_encaje(datos) {
    const { personas, tipo, ancho, alto, margen_sup = 0, margen_inf = 0 } = datos;
    let min_x = Infinity;
    let max_x = -Infinity;
    let min_y = Infinity;
    let max_y = -Infinity;

    for (const { puntos, ignorar = [] } of personas) {
        const visibles = Object.entries(puntos).filter(([nombre]) => dibh_punto_visible(nombre, tipo, ignorar)).map(([, p]) => p);
        if (!visibles.length) continue;
        const ancho_hombros = dibh_ancho_hombros(puntos);
        const cabeza = dibh_medidas_cabeza(ancho_hombros);
        min_x = Math.min(min_x, ...visibles.map((p) => p.x - ancho_hombros * 0.15));
        max_x = Math.max(max_x, ...visibles.map((p) => p.x + ancho_hombros * 0.15));
        min_y = Math.min(min_y, ...visibles.map((p) => p.y));
        max_y = Math.max(max_y, ...visibles.map((p) => p.y));
        if (puntos.nariz) {
            min_y = Math.min(min_y, puntos.nariz.y - cabeza.radio_y * 1.25);
            min_x = Math.min(min_x, puntos.nariz.x - cabeza.radio_x);
            max_x = Math.max(max_x, puntos.nariz.x + cabeza.radio_x);
        }
        // En selfie el pecho sigue hacia abajo y se sale de la pantalla
        if (tipo === 'selfie' && puntos.centro_hombros) {
            max_y = Math.max(max_y, puntos.centro_hombros.y + ancho_hombros * 0.9);
        }
    }
    if (!Number.isFinite(min_x)) return { escala: 1, dx: 0, dy: 0 };

    const caja_ancho = max_x - min_x || 1;
    const caja_alto = max_y - min_y || 1;
    const area_ancho = ancho * (tipo === 'selfie' ? 0.92 : 0.86);
    const area_alto = Math.max(50, alto - margen_sup - margen_inf);
    const escala = Math.min(area_ancho / caja_ancho, area_alto / caja_alto);
    const dx = ancho / 2 - (min_x + caja_ancho / 2) * escala;
    const dy = margen_sup + (area_alto - caja_alto * escala) / 2 - min_y * escala;
    return { escala, dx, dy };
}

// Color de un hueso segun que tan bien coincide (null = aun sin evaluar)
// El torso usa un tono mas oscuro para que los brazos se distingan cuando pasan por encima
function dibh_color(valor, oscuro = false) {
    if (valor === null || valor === undefined) return oscuro ? '#bdbdc7' : '#ffffff';
    if (valor >= 0.8) return oscuro ? '#1f9e72' : '#34d399';
    if (valor >= 0.5) return oscuro ? '#c99316' : '#fbbf24';
    return oscuro ? '#c95454' : '#f87171';
}

function dibh_linea(ctx, a, b, grosor, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
}

// Traza una persona en la capa (una pasada: contorno o color)
function dibh_trazar_persona(ctx, datos) {
    const { puntos, ignorar = [], colores_huesos = {}, encaje, tipo, es_contorno, contorno } = datos;
    const a_pantalla = (p) => ({ x: p.x * encaje.escala + encaje.dx, y: p.y * encaje.escala + encaje.dy });
    const p = {};
    for (const [nombre, punto] of Object.entries(puntos)) p[nombre] = a_pantalla(punto);

    const ancho_hombros = dibh_ancho_hombros(puntos) * encaje.escala;
    const cabeza = dibh_medidas_cabeza(ancho_hombros);
    const sombra = '#000000';
    const engrosar = es_contorno ? contorno : 0;
    const color_torso = tipo === 'frontal' ? colores_huesos.torso ?? colores_huesos.hombros : colores_huesos.hombros;
    const color_cabeza = colores_huesos.cabeza ?? colores_huesos.inclinacion_cabeza;

    // Torso: hombros y caderas (en selfie se alarga hacia abajo)
    if (p.hombro_der && p.hombro_izq) {
        const extra = ancho_hombros * 0.1;
        const signo = p.hombro_izq.x >= p.hombro_der.x ? 1 : -1;
        const hd = { x: p.hombro_der.x - extra * signo, y: p.hombro_der.y };
        const hi = { x: p.hombro_izq.x + extra * signo, y: p.hombro_izq.y };
        let cd = p.cadera_der;
        let ci = p.cadera_izq;
        if (tipo === 'selfie' || !cd || !ci) {
            const bajada = ancho_hombros * 1.4;
            cd = { x: hd.x + signo * ancho_hombros * 0.12, y: hd.y + bajada };
            ci = { x: hi.x - signo * ancho_hombros * 0.12, y: hi.y + bajada };
        }
        ctx.beginPath();
        [hd, hi, ci, cd].forEach((punto, i) => (i ? ctx.lineTo(punto.x, punto.y) : ctx.moveTo(punto.x, punto.y)));
        ctx.closePath();
        if (es_contorno) {
            ctx.strokeStyle = sombra;
            ctx.lineWidth = engrosar * 2;
            ctx.stroke();
        } else {
            ctx.fillStyle = dibh_color(color_torso, true);
            ctx.fill();
        }
    }

    if (p.centro_hombros && p.nariz) {
        dibh_linea(ctx, p.centro_hombros, p.nariz, ancho_hombros * 0.25 + engrosar, es_contorno ? sombra : dibh_color(color_cabeza));
    }

    for (const [desde, hasta, hueso, grosor] of DIBH_SEGMENTOS) {
        if (!p[desde] || !p[hasta]) continue;
        if (ignorar.includes(DIBH_GRUPO_HUESO[hueso])) continue;
        if (tipo === 'selfie' && DIBH_GRUPO_HUESO[hueso].startsWith('pierna')) continue;
        dibh_linea(ctx, p[desde], p[hasta], ancho_hombros * grosor + engrosar, es_contorno ? sombra : dibh_color(colores_huesos[hueso]));
    }

    if (p.nariz) {
        // El ovalo sigue la inclinacion de las orejas cuando existen
        const giro = p.oreja_der && p.oreja_izq ? Math.atan2(p.oreja_izq.y - p.oreja_der.y, p.oreja_izq.x - p.oreja_der.x) : 0;
        const giro_normal = Math.abs(giro) > Math.PI / 2 ? giro - Math.sign(giro) * Math.PI : giro;
        ctx.beginPath();
        ctx.ellipse(p.nariz.x, p.nariz.y - cabeza.radio_y * 0.12, cabeza.radio_x + engrosar / 2, cabeza.radio_y + engrosar / 2, giro_normal, 0, Math.PI * 2);
        ctx.fillStyle = es_contorno ? sombra : dibh_color(color_cabeza);
        ctx.fill();
    }
}

// Dibuja las siluetas objetivo (1 o 2 personas); cada persona trae sus colores_huesos segun coincide
export function dibh_dibujar_siluetas(destino, datos) {
    const { personas, encaje, tipo, opacidad = 0.5, contorno = 5 } = datos;
    const ctx = dibh_obtener_capa(destino);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Primero el contorno oscuro de todas (contraste sobre fondos claros) y luego el color
    for (const es_contorno of [true, false]) {
        if (es_contorno && !contorno) continue;
        for (const persona of personas) {
            const datos_persona = { ...persona, encaje, tipo, es_contorno, contorno };
            dibh_trazar_persona(ctx, datos_persona);
        }
    }

    // Pegar la capa con transparencia uniforme
    destino.save();
    destino.setTransform(1, 0, 0, 1, 0, 0);
    destino.globalAlpha = opacidad;
    destino.drawImage(ctx.canvas, 0, 0);
    destino.restore();
}

// Escala y desplazamiento del video dentro del canvas.
// completa = object-fit: contain (se ve todo el cuadro); si no, cover (llena la pantalla recortando)
export function dibh_mapeo_video(video_ancho, video_alto, ancho, alto, completa = false) {
    const escala = (completa ? Math.min : Math.max)(ancho / video_ancho, alto / video_alto);
    return { escala, dx: (ancho - video_ancho * escala) / 2, dy: (alto - video_alto * escala) / 2 };
}

// Dibuja el esqueleto detectado de cada persona (lineas finas, un color por persona)
export function dibh_dibujar_esqueleto(ctx, lista_puntos, mapeo) {
    const a_pantalla = (p) => ({ x: p.x * mapeo.escala + mapeo.dx, y: p.y * mapeo.escala + mapeo.dy });
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    lista_puntos.forEach((puntos, indice) => {
        ctx.strokeStyle = DIBH_COLORES_ESQUELETO[indice % DIBH_COLORES_ESQUELETO.length];
        ctx.fillStyle = '#f8fafc';
        for (const [a, b] of DIBH_ESQUELETO) {
            if (!puntos[a] || !puntos[b] || puntos[a].v < 0.5 || puntos[b].v < 0.5) continue;
            const pa = a_pantalla(puntos[a]);
            const pb = a_pantalla(puntos[b]);
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.stroke();
        }
        for (const punto of Object.values(puntos)) {
            if (punto.v < 0.5) continue;
            const pp = a_pantalla(punto);
            ctx.beginPath();
            ctx.arc(pp.x, pp.y, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    ctx.restore();
}

// Dibuja la miniatura de una pose (1 o 2 personas) en un canvas pequeno
export function dibh_dibujar_miniatura(lienzo, personas, tipo) {
    const { ctx, ancho, alto } = dibh_ajustar_lienzo(lienzo);
    ctx.clearRect(0, 0, ancho, alto);
    const personas_dibujo = personas.map((persona) => ({ puntos: gh_puntos_desde_pose(persona.puntos), ignorar: persona.ignorar || [] }));
    const datos_encaje = { personas: personas_dibujo, tipo, ancho, alto, margen_sup: 4, margen_inf: 4 };
    const encaje = dibh_calcular_encaje(datos_encaje);
    const datos_silueta = { personas: personas_dibujo, encaje, tipo, opacidad: 0.85, contorno: 0 };
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, ancho, alto);
    ctx.clip();
    dibh_dibujar_siluetas(ctx, datos_silueta);
    ctx.restore();
}
