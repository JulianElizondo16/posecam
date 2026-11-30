// Servidor HTTPS local para probar PoseCam desde el telefono (misma red WiFi)
// El navegador del telefono solo permite usar la camara en paginas https://
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PUERTO = Number(process.env.PUERTO || 8443);
const CARPETA_SERVIDOR = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(CARPETA_SERVIDOR, '..');
const CARPETA_CERTS = path.join(CARPETA_SERVIDOR, 'certs');
const RUTA_LLAVE = path.join(CARPETA_CERTS, 'llave.pem');
const RUTA_CERT = path.join(CARPETA_CERTS, 'certificado.pem');

const TIPOS = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.task': 'application/octet-stream',
};

// IPs de la PC en la red local (para abrir desde el telefono)
function obtener_ips() {
    const ips = [];
    for (const interfaces of Object.values(os.networkInterfaces())) {
        for (const red of interfaces || []) {
            if (red.family === 'IPv4' && !red.internal && !red.address.startsWith('169.254.')) ips.push(red.address);
        }
    }
    return ips;
}

// Busca openssl (el de Git para Windows si no esta en el PATH)
function ruta_openssl() {
    const candidatos = ['C:\\Program Files\\Git\\usr\\bin\\openssl.exe', 'C:\\Program Files (x86)\\Git\\usr\\bin\\openssl.exe'];
    return candidatos.find((ruta) => fs.existsSync(ruta)) || 'openssl';
}

// Crea un certificado propio para las IPs actuales (se regenera si cambia la IP)
function preparar_certificado(ips) {
    const marca = path.join(CARPETA_CERTS, 'ips.txt');
    const lista = ['127.0.0.1', ...ips].join(',');
    if (fs.existsSync(RUTA_LLAVE) && fs.existsSync(RUTA_CERT) && fs.existsSync(marca) && fs.readFileSync(marca, 'utf8') === lista) return;

    fs.mkdirSync(CARPETA_CERTS, { recursive: true });
    const nombres = ['DNS:localhost', ...lista.split(',').map((ip) => `IP:${ip}`)].join(',');
    execFileSync(ruta_openssl(), [
        'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '825',
        '-keyout', RUTA_LLAVE, '-out', RUTA_CERT, '-subj', '/CN=PoseCam local', '-addext', `subjectAltName=${nombres}`,
    ], { stdio: 'ignore' });
    fs.writeFileSync(marca, lista);
}

// Sirve los archivos de la app sin permitir salir de la carpeta
function atender(peticion, respuesta) {
    const ruta_pedida = decodeURIComponent(new URL(peticion.url, 'https://localhost').pathname);
    let archivo = path.normalize(path.join(RAIZ, ruta_pedida === '/' ? 'index.html' : ruta_pedida));
    const prohibido = !archivo.startsWith(RAIZ + path.sep) || archivo.startsWith(CARPETA_SERVIDOR);
    if (prohibido || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
        respuesta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        respuesta.end('No encontrado');
        return;
    }
    const extension = path.extname(archivo).toLowerCase();
    respuesta.writeHead(200, {
        'Content-Type': TIPOS[extension] || 'application/octet-stream',
        'Cache-Control': archivo.includes(`${path.sep}vendor${path.sep}`) ? 'public, max-age=604800' : 'no-cache',
    });
    fs.createReadStream(archivo).pipe(respuesta);
}

const ips = obtener_ips();
preparar_certificado(ips);

const opciones = { key: fs.readFileSync(RUTA_LLAVE), cert: fs.readFileSync(RUTA_CERT) };
https.createServer(opciones, atender).listen(PUERTO, '0.0.0.0', () => {
    console.log('\n  PoseCam está corriendo\n');
    console.log(`  En esta PC:      https://localhost:${PUERTO}`);
    for (const ip of ips) console.log(`  Desde el móvil:  https://${ip}:${PUERTO}`);
    console.log('\n  El navegador avisará que el certificado no es de confianza (es propio):');
    console.log('  toca "Avanzado" -> "Continuar" una vez.\n  Ctrl+C para detener.\n');
});
