{
const $ = (id) => document.getElementById(id);
const pesos = (n) => '$' + Math.round(n).toLocaleString('es-AR');
const clave = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const wa = (texto) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`;
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

function crear(etiqueta, props = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...hijos);
  return e;
}
const enlaceWa = (props, texto, mensaje) => crear('a', { href: wa(mensaje), target: '_blank', rel: 'noopener', ...props }, texto);

let productos = [];
let carrito = {}; // id -> { cantidad, grabados }
let nota = '';

function seccionDe(nombre) {
  const n = clave(nombre) + ' ';
  return (SECCIONES.find((s) => s.palabras.some((p) => n.startsWith(p))) || SECCIONES.at(-1)).id;
}

// Une las filas de la planilla con las fotos y textos de datos.js.
function armar(filas) {
  const pendientes = new Map(filas.map((f) => [clave(f.nombre), f]));
  for (const n of OCULTOS) pendientes.delete(clave(n));
  const lista = [];
  for (const ficha of FICHAS) {
    const suyas = ficha.planilla.map(clave).filter((n) => pendientes.has(n)).map((n) => {
      const f = pendientes.get(n); pendientes.delete(n); return f;
    });
    if (!suyas.length) continue;
    const fila = suyas.find((f) => f.hay) || suyas[0];
    lista.push({ ...ficha, id: clave(ficha.planilla[0]), precio: fila.precio, hay: fila.hay, seccion: ficha.seccion || seccionDe(ficha.planilla[0]) });
  }
  for (const [id, f] of pendientes) lista.push({ id, nombre: f.nombre, detalle: '', precio: f.precio, hay: f.hay, seccion: seccionDe(f.nombre) });
  return lista.sort((a, b) => b.hay - a.hay);
}

const esMate = (p) => Boolean(SECCIONES.find((s) => s.id === p.seccion).mates);

function tarjeta(p) {
  const foto = p.foto
    ? crear('img', { src: `fotos/${p.foto}.jpg`, alt: p.nombre, loading: 'lazy', className: 'foto' })
    : crear('div', { className: 'foto sin-foto' }, crear('img', { src: 'fotos/isotipo.png', alt: '' }));
  const marco = crear('div', { className: 'marco' }, foto);
  if (!p.hay) marco.append(crear('span', { className: 'cartel' }, 'Sin stock'));
  const datos = crear('div', { className: 'datos' }, crear('h3', {}, p.nombre));
  if (p.detalle) datos.append(crear('p', {}, p.detalle));
  datos.append(crear('b', { className: 'precio' }, p.precio ? pesos(p.precio) : 'Consultanos'));

  const acciones = crear('div', { className: 'acciones' });
  if (p.hay) {
    if (p.precio) {
      const n = carrito[p.id]?.cantidad;
      const b = crear('button', { className: 'boton', type: 'button' }, n ? `En el carrito (${n})` : 'Añadir al carrito');
      b.dataset.sumar = p.id;
      b.setAttribute('aria-label', `Añadir ${p.nombre} al carrito`);
      acciones.append(b);
    }
    acciones.append(enlaceWa({ className: 'boton borde', 'aria-label': `Preguntar por ${p.nombre} en WhatsApp` }, 'Preguntar', `¡Hola! Vi el catálogo y quiero preguntar por: ${p.nombre}.`));
  } else {
    acciones.append(enlaceWa({ className: 'boton borde', 'aria-label': `Preguntar cuándo vuelve ${p.nombre}` }, '¿Cuándo vuelve?', `¡Hola! Vi en el catálogo que no hay stock de: ${p.nombre}. ¿Cuándo vuelve a entrar?`));
  }
  return crear('article', { className: p.hay ? 'producto' : 'producto agotado' }, marco, datos, acciones);
}

function pintar() {
  const usadas = ORDEN.filter((id) => productos.some((p) => p.seccion === id));
  $('catalogo').replaceChildren(...usadas.map((id) => {
    const s = SECCIONES.find((x) => x.id === id);
    const suyos = productos.filter((p) => p.seccion === id);
    return crear('section', { className: 'bloque', id },
      crear('h2', {}, s.nombre),
      crear('div', { className: 'grilla' }, ...suyos.map(tarjeta)));
  }));
  const pestañas = [...usadas.map((id) => [id, SECCIONES.find((x) => x.id === id).nombre]), ['grabado', 'Grabado'], ['empresas', 'Empresas']];
  if ($('secciones').dataset.lista !== usadas.join()) {
    $('secciones').dataset.lista = usadas.join();
    $('secciones').replaceChildren(...pestañas.map(([id, nombre]) => crear('a', { href: '#' + id }, nombre)));
  }
  marcarSeccion();
}

function marcarSeccion() {
  const limite = $('secciones').getBoundingClientRect().bottom + 48;
  let actual = null;
  for (const a of $('secciones').children) {
    const s = $(a.hash.slice(1));
    if (s && s.getBoundingClientRect().top <= limite) actual = a;
  }
  for (const a of $('secciones').children) {
    const es = a === actual;
    if (es === a.hasAttribute('aria-current')) continue;
    if (es) {
      a.setAttribute('aria-current', 'true');
      const nav = $('secciones');
      nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2 });
    } else a.removeAttribute('aria-current');
  }
}

function subtotal(p, linea) {
  const { cantidad, grabados } = linea;
  const packs = p.promo ? Math.floor(cantidad / p.promo.cada) : 0;
  const sueltos = cantidad - packs * (p.promo?.cada || 0);
  return packs * (p.promo?.precio || 0) + sueltos * p.precio + grabados * CONFIG.grabado;
}

const lineas = () => Object.entries(carrito).map(([id, l]) => [productos.find((p) => p.id === id), l]);
const total = () => lineas().reduce((t, [p, l]) => t + subtotal(p, l), 0);
const unidades = () => Object.values(carrito).reduce((t, l) => t + l.cantidad, 0);

function mensaje() {
  const items = lineas().map(([p, l]) => {
    const g = l.grabados ? `, ${l.grabados === l.cantidad ? 'con grabado' : `${l.grabados} con grabado`}` : '';
    return `• ${l.cantidad} ${p.nombre}${g}: ${pesos(subtotal(p, l))}`;
  });
  return `¡Hola! Vi el catálogo y quiero preguntar por:\n${items.join('\n')}\nTotal: ${pesos(total())}`;
}

function contador(id, campo, valor, texto) {
  const boton = (signo, cambio, etiqueta) => {
    const b = crear('button', { className: 'redondo', type: 'button' }, signo);
    b.dataset.id = id; b.dataset.campo = campo; b.dataset.cambio = cambio;
    b.setAttribute('aria-label', etiqueta);
    return b;
  };
  return crear('div', { className: 'contador' }, crear('span', {}, texto),
    boton('−', -1, `Restar: ${texto}`), crear('b', {}, String(valor)), boton('+', 1, `Sumar: ${texto}`));
}

function pintarCarrito() {
  const n = unidades();
  $('abrir-carrito').hidden = !n;
  document.body.classList.toggle('con-barra', n > 0);
  $('abrir-carrito').replaceChildren(crear('span', {}, `Ver carrito (${n})`), crear('b', {}, pesos(total())));
  $('lineas').replaceChildren(...lineas().map(([p, l]) => {
    const li = crear('li', {}, crear('div', { className: 'renglon' }, crear('h3', {}, p.nombre), crear('b', { className: 'precio' }, pesos(subtotal(p, l)))),
      contador(p.id, 'cantidad', l.cantidad, 'Cantidad'));
    if (esMate(p)) li.append(contador(p.id, 'grabados', l.grabados, `Con grabado, +${pesos(CONFIG.grabado)} cada uno`));
    return li;
  }));
  if (!n) $('lineas').replaceChildren(crear('li', { className: 'vacio' }, 'Todavía no agregaste nada'));
  $('nota-carrito').hidden = !nota;
  $('nota-carrito').textContent = nota;
  $('total').textContent = pesos(total());
  $('enviar').hidden = !n;
  if (n) $('enviar').href = wa(mensaje());
  for (const b of document.querySelectorAll('[data-sumar]')) {
    const c = carrito[b.dataset.sumar]?.cantidad;
    b.textContent = c ? `En el carrito (${c})` : 'Añadir al carrito';
  }
  guardar('carrito', carrito);
}

function cambiar(id, campo, cambio) {
  const l = carrito[id] || (carrito[id] = { cantidad: 0, grabados: 0 });
  l[campo] = Math.min(99, Math.max(0, l[campo] + cambio));
  if (campo === 'cantidad') l.grabados = Math.min(l.grabados, l.cantidad);
  else l.grabados = Math.min(l.grabados, l.cantidad);
  if (!l.cantidad) delete carrito[id];
  nota = '';
  pintarCarrito();
}

// Saca del carrito lo que ya no se puede pedir.
function limpiarCarrito() {
  const fuera = [];
  for (const id of Object.keys(carrito)) {
    const p = productos.find((x) => x.id === id);
    if (p?.hay && p.precio) continue;
    if (p) fuera.push(p.nombre);
    delete carrito[id];
  }
  if (fuera.length) nota = `Lo sacamos porque se quedó sin stock: ${fuera.join(', ')}.`;
}

function usar(filas) {
  productos = armar(filas);
  limpiarCarrito();
  pintar();
  pintarCarrito();
}

async function actualizar() {
  if (!CONFIG.planilla) return;
  try {
    const r = await fetch(CONFIG.planilla, { signal: AbortSignal.timeout(15000) });
    const d = await r.json();
    if (!d.ok || !Array.isArray(d.productos) || !d.productos.length) throw new Error('respuesta');
    if (d.grabado) CONFIG.grabado = d.grabado;
    guardar('planilla', d.productos);
    const nuevos = JSON.stringify(armar(d.productos));
    $('precio-grabado').textContent = `+${pesos(CONFIG.grabado)} por mate`;
    if (nuevos !== JSON.stringify(productos)) usar(d.productos); else pintarCarrito();
    $('aviso').hidden = true;
  } catch {
    $('aviso').textContent = 'No pudimos actualizar precios y stock en este momento. Te los confirmamos por WhatsApp.';
    $('aviso').hidden = false;
  }
}

for (const a of document.querySelectorAll('[data-wa]')) Object.assign(a, { href: wa(a.dataset.wa), target: '_blank', rel: 'noopener' });
$('precio-grabado').textContent = `+${pesos(CONFIG.grabado)} por mate`;

$('catalogo').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sumar]');
  if (!b) return;
  cambiar(b.dataset.sumar, 'cantidad', 1);
  $('anuncio').textContent = `Agregado. Llevás ${unidades()} en el carrito.`;
});
$('lineas').addEventListener('click', (e) => {
  const b = e.target.closest('[data-campo]');
  if (!b) return;
  const { id, campo, cambio } = b.dataset;
  cambiar(id, campo, Number(cambio));
  // La lista se vuelve a dibujar: el foco vuelve al mismo botón.
  const mismo = [...$('lineas').querySelectorAll('[data-campo]')].find((x) => x.dataset.id === id && x.dataset.campo === campo && x.dataset.cambio === cambio);
  (mismo || $('cerrar')).focus();
});
$('abrir-carrito').addEventListener('click', () => $('carrito').showModal());
$('cerrar').addEventListener('click', () => $('carrito').close());
$('carrito').addEventListener('click', (e) => { if (e.target === $('carrito')) $('carrito').close(); });
addEventListener('scroll', marcarSeccion, { passive: true });

const previo = leer('carrito');
if (previo && typeof previo === 'object') {
  for (const [id, l] of Object.entries(previo)) {
    if (l?.cantidad > 0) carrito[id] = { cantidad: Math.min(99, l.cantidad | 0), grabados: Math.min(l.cantidad | 0, l.grabados | 0) };
  }
}
const ultima = CONFIG.planilla && leer('planilla');
usar(Array.isArray(ultima) && ultima.length ? ultima : COPIA);
actualizar();
}
