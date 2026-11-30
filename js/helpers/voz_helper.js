// Indicaciones por voz en espanol (prefijo vozh_)

let vozh_voz = null;
let vozh_ultimo_texto = '';
let vozh_ultimo_momento = 0;

// Elige la mejor voz en espanol disponible en el telefono
function vozh_elegir_voz() {
    const voces = window.speechSynthesis?.getVoices() || [];
    const preferidas = ['es-MX', 'es-US', 'es-419', 'es-CR', 'es-ES'];
    for (const idioma of preferidas) {
        const voz = voces.find((v) => v.lang?.replace('_', '-') === idioma);
        if (voz) return voz;
    }
    return voces.find((v) => v.lang?.toLowerCase().startsWith('es')) || null;
}

export function vozh_disponible() {
    return 'speechSynthesis' in window;
}

// Prepara la voz; en iPhone debe llamarse desde un toque del usuario
export function vozh_iniciar() {
    if (!vozh_disponible()) return;
    vozh_voz = vozh_elegir_voz();
    window.speechSynthesis.onvoiceschanged = () => { vozh_voz = vozh_elegir_voz(); };
    const silencio = new SpeechSynthesisUtterance('');
    window.speechSynthesis.speak(silencio);
}

// Dice un texto. Sin "forzar" evita repetir lo mismo y hablar demasiado seguido
export function vozh_hablar(texto, forzar = false) {
    if (!vozh_disponible() || !texto) return;
    const ahora = performance.now();
    if (!forzar) {
        if (ahora - vozh_ultimo_momento < 2800) return;
        if (texto === vozh_ultimo_texto && ahora - vozh_ultimo_momento < 7000) return;
    }
    window.speechSynthesis.cancel();
    const frase = new SpeechSynthesisUtterance(texto);
    frase.lang = vozh_voz?.lang || 'es-ES';
    if (vozh_voz) frase.voice = vozh_voz;
    frase.rate = 1.05;
    window.speechSynthesis.speak(frase);
    vozh_ultimo_texto = texto;
    vozh_ultimo_momento = ahora;
}

export function vozh_callar() {
    if (vozh_disponible()) window.speechSynthesis.cancel();
}
