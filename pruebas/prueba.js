// Prueba el catálogo en un celular simulado, con una planilla falsa: no cuenta visitas ni toca la de verdad.
// Uso: node pruebas/prueba.js   (necesita Playwright)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const RAIZ = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const faltan = new Set();
const servidor = http.createServer((q, r) => {
  let f = path.join(RAIZ, q.url.split('?')[0]);
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => { if (e) faltan.add(q.url); r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[path.extname(f)] || 'text/plain' }); r.end(b); });
});
const stock = (sin = []) => [
  ['Imperial Calabaza', 42000], ['Camionero Calabaza', 26000], ['Torpedo Calabaza', 26000], ['Torpedo Algarrobo (liso)', 25000],
  ['Mate Pampa', 18000], ['Bombilla Pico de Loro', 8000], ['Termos', 32000], ['Yerba BALDO 1kg', 14000],
].map(([nombre, precio]) => ({ nombre, precio, hay: !sin.includes(nombre) }));

let navegador, fallas = 0;
async function caso(nombre, probar, antes) {
  const contexto = await navegador.newContext({ ...devices['Pixel 7'], defaultBrowserType: undefined });
  if (antes) await contexto.addInitScript(antes);
  // La planilla falsa contesta recién cuando la prueba llama a "responder".
  let responder;
  const respuesta = new Promise((ok) => { responder = ok; });
  await contexto.route('https://script.google.com/**', async (ruta) => {
    if (ruta.request().method() === 'POST') return ruta.fulfill({ body: 'ok' });
    return ruta.fulfill({ json: { ok: true, grabado: 10000, productos: await respuesta } }).catch(() => {});
  });
  const p = await contexto.newPage();
  p.setDefaultTimeout(4000);
  const errores = [];
  p.on('pageerror', (e) => errores.push(e.message));
  try {
    await p.goto(`http://localhost:${servidor.address().port}/`);
    await probar(p, async (filas) => { responder(filas); await p.waitForTimeout(300); });
    if (errores.length) throw new Error('error en la página: ' + errores[0]);
    console.log('bien  ' + nombre);
  } catch (e) {
    fallas++;
    console.log('FALLA ' + nombre + '\n      ' + e.message.split('\n')[0]);
  }
  responder([]);
  await contexto.close();
}
const igual = (a, b, que) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${que}: dio ${JSON.stringify(a)}, tenía que dar ${JSON.stringify(b)}`); };
const carrito = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('carrito2')).map((l) => [l.id, l.cantidad]));
const linea = (id, extra) => ({ id, opcion: '', grabado: false, frase: '', cantidad: 1, ...extra });
const conCarrito = (lineas) => `if (!localStorage.carrito2) localStorage.carrito2 = ${JSON.stringify(JSON.stringify(lineas))};`;

const CASOS = {
  'la lupita encuentra aunque esté mal escrito y abre el producto': [async (p, responder) => {
    await responder(stock());
    await p.click('#abrir-buscador');
    const nombres = () => p.$$eval('#resultados button', (l) => l.map((b) => b.dataset.producto || 'pregunta'));
    igual((await nombres()).length, 8, 'sin escribir, todos');
    await p.fill('#buscar', 'bombiyas');
    igual((await nombres())[0], 'bombilla pico de loro', 'mal escrito');
    await p.fill('#buscar', 'bicicleta');
    igual(await p.locator('#resultados a').count(), 1, 'sin resultados ofrece WhatsApp');
    await p.fill('#buscar', 'Yerba Baldo'); await p.click('#resultados button');
    igual(await p.textContent('#ficha-nombre'), 'Baldo', 'abre la ficha');
    await p.click('#ficha .cerrar'); await p.waitForTimeout(200);
    igual(await p.locator('dialog[open]').count(), 0, 'todo cerrado');
  }],
  'la lupita lleva a cómo curar el mate': [async (p, responder) => {
    await responder(stock());
    await p.click('#abrir-buscador');
    await p.fill('#buscar', 'como curar'); await p.click('#resultados .duda'); await p.waitForTimeout(1500);
    const y = await p.$eval('#curar', (e) => e.getBoundingClientRect().top);
    if (y < 0 || y > 300) throw new Error('no bajó hasta la pregunta: ' + y);
  }],
  'la ficha lleva el nombre al probador en 3D': [async (p, responder) => {
    await responder(stock());
    await p.click('[data-sumar="imperial calabaza"]');
    await p.check('#quiere-grabado'); await p.fill('#frase', 'José');
    await p.click('#probar'); await p.waitForSelector('#aviso', { state: 'hidden', timeout: 15000 });
    igual([await p.inputValue('#texto'), await p.inputValue('#modelo')], ['José', 'imperial-calabaza'], 'probador');
    await p.click('#letras [value=firma]');
    const m = decodeURIComponent(await p.getAttribute('#pedir', 'href'));
    if (!m.includes('letra 8 (Firma)') || !m.includes('/grabado/#')) throw new Error(m);
  }],
  'pedir un mate grabado arma el mensaje y el total': [async (p, responder) => {
    await responder(stock());
    await p.click('[data-sumar="imperial calabaza"]');
    await p.check('#quiere-grabado'); await p.fill('#frase', 'Miriam');
    await p.click('#guardar');
    await p.click('#sugerir .cabeza button');
    await p.waitForTimeout(200);
    await p.click('#abrir-carrito');
    igual(await p.textContent('#total'), '$52.000', 'total');
    const texto = new URL(await p.getAttribute('#enviar', 'href')).searchParams.get('text');
    if (!texto.includes('grabado con "Miriam"')) throw new Error('mensaje: ' + texto);
  }],
  'si se agota con la ficha abierta, la ficha lo dice': [async (p, responder) => {
    await p.click('[data-ver="torpedo algarrobo (liso)"]');
    await responder(stock(['Torpedo Algarrobo (liso)']));
    if (await p.isVisible('#ficha-form #guardar')) throw new Error('el botón Añadir sigue ahí y no hace nada');
    igual(await p.textContent('#preguntar'), '¿Cuándo vuelve?', 'botón');
  }],
  'cambiar una línea mientras otra se agota no pisa el carrito': [async (p, responder) => {
    await p.click('#abrir-carrito');
    await p.click('[data-accion="cambiar"][data-linea="1"]');
    await responder(stock(['Camionero Calabaza']));
    await p.click('#mas');
    await p.click('#guardar');
    await p.waitForTimeout(200);
    igual(await carrito(p), [['imperial calabaza', 2], ['mate pampa', 1]], 'carrito');
  }, conCarrito([linea('camionero calabaza'), linea('imperial calabaza'), linea('mate pampa')])],
  'un celular viejo también recibe precios al día': [async (p, responder) => {
    await responder(stock().map((f) => (f.nombre === 'Termos' ? { ...f, precio: 39000 } : f)));
    if (!(await p.textContent('#termos')).includes('$39.000')) throw new Error('quedó el precio viejo');
  }, 'delete AbortSignal.timeout;'],
  'desde 10 mates pide presupuesto': [async (p, responder) => {
    await responder(stock());
    await p.click('#abrir-carrito');
    igual(await p.textContent('#total'), 'A presupuestar', 'total');
  }, conCarrito([linea('imperial calabaza', { cantidad: 10 })])],
  'un carrito guardado con un color que ya no existe no rompe la página': [async (p, responder) => {
    await responder(stock());
    await p.click('#abrir-carrito');
    igual(await p.textContent('#total'), '$26.000', 'total');
  }, conCarrito([linea('torpedo calabaza', { opcion: 'Negro' })])],
  'no falta ninguna foto': [async (p, responder) => {
    await responder(stock());
    for (const img of await p.locator('img').all()) await img.evaluate((i) => { i.loading = 'eager'; });
    await p.waitForLoadState('networkidle');
    igual([...faltan].filter((u) => u.includes('fotos/')), [], 'fotos que faltan');
  }],
};

servidor.listen(0, async () => {
  navegador = await chromium.launch();
  await Promise.all(Object.entries(CASOS).map(([n, [f, antes]]) => caso(n, f, antes)));
  await navegador.close();
  servidor.close();
  console.log(fallas ? `\n${fallas} con falla` : '\nTodo bien');
  process.exitCode = fallas ? 1 : 0;
});
