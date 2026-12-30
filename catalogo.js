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
    if (k in e) e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...hijos);
  return e;
}
const enlaceWa = (props, texto, mensaje) => crear('a', { href: wa(mensaje), target: '_blank', rel: 'noopener', ...props }, texto);

let productos = [];
let carrito = []; // { id, opcion, grabado, frase, cantidad }
let nota = '';
let ficha = null; // lo que se está eligiendo: una línea más "linea", su lugar en el carrito si se está cambiando

// El botón "atrás" del celular cierra la ventana abierta en vez de salir del catálogo.
function abrir(ventana) {
  ventana.showModal();
  if (!history.state?.ventana) history.pushState({ ventana: true }, '');
}
addEventListener('popstate', () => {
  if (!history.state?.ventana) for (const d of document.querySelectorAll('dialog[open]')) d.close();
});

// ---------- Productos ----------

function ubicar(nombre) {
  const n = clave(nombre) + ' ';
  const empieza = (x) => x.palabras?.some((p) => n.startsWith(p));
  const tipo = TIPOS.find(empieza);
  if (tipo) return { seccion: 'mates', tipo: tipo.id };
  return { seccion: (SECCIONES.find(empieza) || { id: 'accesorios' }).id };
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
    lista.push({ ...ubicar(ficha.planilla[0]), ...ficha, id: clave(ficha.planilla[0]), precio: fila.precio, hay: fila.hay });
  }
  for (const [id, f] of pendientes) lista.push({ ...ubicar(f.nombre), id, nombre: f.nombre, detalle: '', precio: f.precio, hay: f.hay });
  return lista.sort((a, b) => b.hay - a.hay);
}

const buscar = (id) => productos.find((p) => p.id === id);
const esMate = (p) => p.seccion === 'mates';
const tieneOpciones = (p) => Boolean(p.grabable) || Boolean(p.opcion);
const enCarrito = (id) => carrito.reduce((t, l) => t + (l.id === id ? l.cantidad : 0), 0);

// ---------- Visitas ----------

// Cuenta cada cosa una vez por día y por celular, sin guardar quién es.
// Entrando una vez con "?equipo" al final del link, ese celular deja de contar.
if (new URLSearchParams(location.search).has('equipo')) guardar('equipo', true);
function contar(que, producto = '') {
  if (!CONFIG.visitas || leer('equipo')) return;
  const dia = new Date().toLocaleDateString('es-AR');
  let hoy = leer('contado');
  if (hoy?.dia !== dia || !Array.isArray(hoy.cosas)) hoy = { dia, cosas: [] };
  const cosa = `${que}|${producto}`;
  if (hoy.cosas.includes(cosa)) return;
  hoy.cosas.push(cosa);
  guardar('contado', hoy);
  // Con fetch y no sendBeacon, porque Brave lo bloquea. "keepalive" lo termina aunque se vaya a WhatsApp.
  fetch(CONFIG.visitas, { method: 'POST', body: JSON.stringify({ que, producto }), keepalive: true, credentials: 'omit' }).catch(() => {});
}

// ---------- Mensajes de WhatsApp ----------

const minuscula = (t) => t[0].toLowerCase() + t.slice(1);
const nombreEn = (p) => p.enMensaje || (FICHAS.some((f) => f.nombre === p.nombre) ? minuscula(p.nombre) : p.nombre);
const conArticulo = (p) => `${p.fem ? 'la' : 'el'} ${nombreEn(p)}`;

function describir(p, l) {
  const varios = l.cantidad > 1;
  let t = varios ? `${l.cantidad} ${p.plural || nombreEn(p)}` : nombreEn(p);
  if (l.opcion) t += ` ${p.opcion.antes}${minuscula(l.opcion)}`;
  if (l.grabado) {
    const g = (p.fem ? 'grabada' : 'grabado') + (varios ? 's' : '');
    t += l.frase ? `, ${g} con "${l.frase}"` : `, ${g}`;
  }
  return t;
}
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);

const cuantosMates = () => carrito.reduce((t, l) => t + (esMate(buscar(l.id)) ? l.cantidad : 0), 0);
const sonMuchos = () => cuantosMates() >= CONFIG.muchos;

function mensajeCarrito() {
  const textos = carrito.map((l) => describir(buscar(l.id), l));
  const lista = textos.map((t) => `• ${mayuscula(t)}`).join('\n');
  if (sonMuchos()) return `¡Hola! Vi el catálogo y quiero un presupuesto por:\n\n${lista}\n\n¿Qué datos necesitan?`;
  if (carrito.length === 1) {
    const [l] = carrito; const p = buscar(l.id);
    if (l.cantidad === 1 && !l.opcion && !l.grabado) return `¡Hola! Vi ${conArticulo(p)} en el catálogo y me gustó. ¿${p.fem ? 'La' : 'Lo'} tienen?`;
    if (l.cantidad > 1) return `¡Hola! Estuve viendo el catálogo y quiero ${textos[0]}. ¿Tienen? ¿Cómo hacemos para coordinar?`;
    return `¡Hola! Estuve viendo el catálogo y me gustó ${p.fem ? 'la' : 'el'} ${textos[0]}. ¿${p.fem ? 'La' : 'Lo'} tienen? ¿Cómo hacemos para coordinar?`;
  }
  return `¡Hola! Estuve viendo el catálogo y me gustaron estos:\n\n${lista}\n\n¿Los tienen? ¿Cómo hacemos para coordinar?`;
}
const mensajePregunta = (p, l) => {
  const extra = l && (l.opcion || l.grabado) ? describir(p, { ...l, cantidad: 1 }) : nombreEn(p);
  return `¡Hola! Vi en el catálogo ${p.fem ? 'la' : 'el'} ${extra} y tengo una consulta.`;
};

// ---------- Catálogo ----------

// Va el recorte, salvo en la ficha, que pide la foto común con 'foto'.
// Con "entera" la foto se ve completa y lo que sobra del recuadro se llena con la misma foto desenfocada.
function imagen(p, className, entera = p.entera && !p.recorte) {
  if (!p.foto) return crear('div', { className: className + ' sin-foto' }, crear('img', { src: 'fotos/isotipo.png', alt: '' }));
  if (p.recorte && entera !== 'foto') return crear('div', { className: className + ' recorte' }, crear('img', { loading: 'lazy', src: `fotos/recortes/${p.foto}.webp`, alt: p.nombre }));
  const foto = (props) => crear('img', { loading: 'lazy', src: `fotos/${p.foto}.jpg`, ...props });
  return crear('div', { className: entera ? className + ' entera' : className },
    foto({ alt: '', className: 'fondo' }), foto({ alt: p.nombre, style: p.foco ? `object-position: ${p.foco}` : '' }));
}

const textoSumar = (p) => { const n = enCarrito(p.id); return n ? `En el carrito (${n})` : 'Añadir al carrito'; };

// "titulo": h4 dentro de un tipo de mate, h3 en las demás secciones.
function tarjeta(p, titulo) {
  const ver = crear('button', { className: 'ver', type: 'button', 'aria-label': `Ver ${p.nombre}${p.hay ? '' : ', Sin stock'}` }, imagen(p, 'foto'));
  ver.dataset.ver = p.id;
  if (!p.hay) ver.append(crear('span', { className: 'cartel' }, 'Sin stock'));
  const datos = crear('div', { className: 'datos' }, crear(titulo, {}, p.nombre));
  if (p.detalle) datos.append(crear('p', {}, p.detalle));
  if (p.grabable && p.hay) datos.append(crear('p', { className: 'grabable' }, 'Se puede grabar'));
  datos.append(crear('b', { className: 'precio' }, p.precio ? pesos(p.precio) : 'Consultanos'));

  const acciones = crear('div', { className: 'acciones' });
  if (p.hay) {
    if (p.precio) {
      const b = crear('button', { className: 'boton', type: 'button', 'aria-label': `${textoSumar(p)}: ${p.nombre}` }, textoSumar(p));
      b.dataset.sumar = p.id;
      acciones.append(b);
    }
    acciones.append(enlaceWa({ className: 'boton borde', 'aria-label': `Preguntar por ${p.nombre} en WhatsApp` }, 'Preguntar', mensajePregunta(p)));
  } else {
    acciones.append(enlaceWa({ className: 'boton borde', 'aria-label': `Preguntar cuándo vuelve ${p.nombre}` }, '¿Cuándo vuelve?', `¡Hola! Vi en el catálogo que ${conArticulo(p)} está sin stock. ¿Vuelve a entrar?`));
  }
  return crear('article', { className: p.hay ? 'producto' : 'producto agotado' }, ver, datos, acciones);
}

const grilla = (lista, titulo = 'h3') => crear('div', { className: 'grilla' }, ...lista.map((p) => tarjeta(p, titulo)));

function pintar() {
  const usadas = SECCIONES.filter((s) => productos.some((p) => p.seccion === s.id));
  const nodos = [];
  for (const s of usadas) {
    const suyos = productos.filter((p) => p.seccion === s.id);
    const bloque = crear('section', { className: 'bloque', id: s.id }, crear('h2', {}, s.nombre), ...(s.frase ? [crear('p', { className: 'frase' }, s.frase)] : []));
    if (s.id === 'mates') {
      const tipos = TIPOS.filter((t) => suyos.some((p) => p.tipo === t.id));
      bloque.append(crear('div', { className: 'tipos' }, ...tipos.map((t) => crear('a', { href: '#' + t.id },
        crear('img', { src: `fotos/${t.foto}.jpg`, alt: '', style: t.foco ? `object-position: ${t.foco}` : '' }), crear('b', {}, t.nombre), crear('span', {}, t.frase)))));
      for (const t of tipos) {
        bloque.append(crear('div', { className: 'tipo', id: t.id }, crear('h3', {}, t.nombre), grilla(suyos.filter((p) => p.tipo === t.id), 'h4')));
      }
    } else bloque.append(grilla(suyos));
    nodos.push(bloque);
  }
  $('catalogo').replaceChildren(...nodos);
  if ($('secciones').dataset.lista !== usadas.map((s) => s.id).join()) {
    $('secciones').dataset.lista = usadas.map((s) => s.id).join();
    $('secciones').replaceChildren(...[...usadas, { id: 'grabado', nombre: 'Grabado' }, { id: 'empresas', nombre: 'Empresas' }, { id: 'preguntas', nombre: 'Preguntas' }]
      .map((s) => crear('a', { href: '#' + s.id }, s.nombre)));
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

// ---------- Ficha de un producto ----------

function abrirFicha(id, linea = -1) {
  const p = buscar(id);
  ficha = linea >= 0 ? { ...carrito[linea], linea } : { id, opcion: '', grabado: false, frase: '', cantidad: 1, linea };
  llenarFicha(p);
  if (linea < 0) contar('miró', p.nombre);
  if (!$('ficha').open) abrir($('ficha'));
  $('ficha-form').scrollTop = 0; $('ficha').scrollTop = 0;
}

function llenarFicha(p) {
  $('ficha-foto').replaceChildren(imagen(p, 'foto', 'foto'));
  $('ficha-foto').className = p.hay ? '' : 'agotado';
  $('ficha-nombre').textContent = p.nombre;
  $('ficha-detalle').textContent = p.detalle;
  $('ficha-opcion').hidden = !p.opcion || !p.hay;
  if (p.opcion) {
    $('ficha-opcion').replaceChildren(crear('legend', {}, p.opcion.nombre), ...['', ...p.opcion.valores].map((v) => {
      const i = crear('input', { type: 'radio', name: 'opcion', value: v, checked: v === ficha.opcion });
      return crear('label', {}, i, crear('span', {}, v || 'Me da igual'));
    }));
  }
  $('ficha-grabado').hidden = !p.grabable || !p.hay;
  $('quiere-grabado').checked = ficha.grabado;
  $('frase').value = ficha.frase;
  $('ficha-form').classList.toggle('no-hay', !p.hay || !p.precio);
  pintarFicha();
}

function pintarFicha() {
  const p = buscar(ficha.id);
  $('texto-grabado').textContent = `Lo quiero grabado (+${pesos(CONFIG.grabado)})`;
  $('ficha-precio').textContent = p.precio ? pesos(p.precio) : 'Consultanos';
  $('que-grabar').hidden = $('probar').hidden = !ficha.grabado;
  $('probar').href = 'grabado/probar.html?' + new URLSearchParams({ modelo: p.en3d || '', texto: ficha.frase.trim().slice(0, 40) });
  $('cantidad').textContent = ficha.cantidad;
  $('menos').disabled = ficha.cantidad <= 1;
  $('guardar').textContent = `${ficha.linea >= 0 ? 'Guardar' : 'Añadir'} · ${pesos(subtotal(ficha))}`;
  $('preguntar').href = wa(p.hay ? mensajePregunta(p, ficha) : `¡Hola! Vi en el catálogo que ${conArticulo(p)} está sin stock. ¿Vuelve a entrar?`);
  $('preguntar').textContent = p.hay ? 'Preguntar' : '¿Cuándo vuelve?';
}

// ---------- Buscador ----------

// Compara por cómo suena, para que "bombiya" o "calabasa" también encuentren.
const sonido = (t) => clave(t).replace(/h/g, '').replace(/ll/g, 'y').replace(/v/g, 'b').replace(/z|c(?=[ei])/g, 's').replace(/qu|c|k/g, 'k').replace(/[^a-z0-9ñ ]/g, ' ');
const VACIAS = new Set(['de', 'la', 'el', 'para', 'con', 'un', 'una', 'lo', 'los', 'las', 'mi', 'y', 'en', 'se', 'a', 'komo', 'ke']);
const palabrasDe = (t) => sonido(t).split(' ').filter((x) => x && !VACIAS.has(x)).map((x) => (x.length > 3 ? x.replace(/s$/, '') : x));

function encontrar(texto) {
  const pedido = palabrasDe(texto);
  if (!pedido.length) return { suyos: productos, preguntas: [] };
  const todas = (donde) => { const t = ' ' + sonido(donde); return pedido.every((x) => t.includes(' ' + x)); };
  const enNombre = productos.filter((p) => todas(p.nombre));
  const enResto = productos.filter((p) => !enNombre.includes(p) && todas([p.nombre, p.detalle, p.enMensaje, p.seccion, p.tipo, ...(p.planilla || []), ...(p.opcion?.valores || []), p.grabable ? 'grabado grabar grabable' : ''].join(' ')));
  const preguntas = [...document.querySelectorAll('#preguntas details')].filter((d) => todas(`${d.textContent} ${d.dataset.buscar || ''}`));
  return { suyos: [...enNombre, ...enResto], preguntas };
}

function pintarBusqueda() {
  const texto = $('buscar').value.trim();
  const { suyos, preguntas } = encontrar(texto);
  const filas = suyos.map((p) => {
    const b = crear('button', { type: 'button' }, imagen(p, 'foto', true), crear('span', {}, crear('b', {}, p.nombre), p.hay ? p.detalle : 'Sin stock'), crear('b', { className: 'precio' }, p.precio ? pesos(p.precio) : ''));
    b.dataset.producto = p.id;
    return crear('li', { className: p.hay ? '' : 'agotado' }, b);
  });
  const dudas = preguntas.map((d) => {
    const b = crear('button', { type: 'button', className: 'duda' }, d.querySelector('h3').textContent);
    b.dataset.pregunta = [...document.querySelectorAll('#preguntas details')].indexOf(d);
    return crear('li', {}, b);
  });
  $('resultados').replaceChildren(...filas, ...dudas);
  const n = filas.length + dudas.length;
  $('cuantos').textContent = !texto ? '' : n ? `${n} ${n === 1 ? 'resultado' : 'resultados'}` : `No encontramos “${texto}”`;
  if (!n) $('resultados').append(crear('li', {}, enlaceWa({ className: 'boton' }, 'Preguntar por WhatsApp', `¡Hola! Busqué "${texto}" en el catálogo y no lo encontré. ¿Tienen?`)));
}

$('abrir-buscador').addEventListener('click', () => {
  $('buscar').value = '';
  pintarBusqueda();
  abrir($('buscador'));
  $('buscar').focus();
});
$('buscar').addEventListener('input', () => { pintarBusqueda(); $('resultados').scrollTop = 0; });
$('buscar').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('buscar').blur(); }); // esconde el teclado
$('resultados').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  $('buscador').close();
  if (b.dataset.producto) { abrirFicha(b.dataset.producto); return; }
  const d = document.querySelectorAll('#preguntas details')[b.dataset.pregunta];
  d.open = true;
  // Al cerrar la ventana el navegador vuelve un paso atrás: recién después se baja hasta la pregunta.
  addEventListener('popstate', () => setTimeout(() => { d.scrollIntoView(); d.querySelector('summary').focus({ preventScroll: true }); }, 60), { once: true });
});

// ---------- Carrito ----------

const extraGrabado = (l) => (l.grabado ? l.cantidad * CONFIG.grabado : 0);
const subtotal = (l) => buscar(l.id).precio * l.cantidad + extraGrabado(l);
const total = () => carrito.reduce((t, l) => t + subtotal(l), 0);
const unidades = () => carrito.reduce((t, l) => t + l.cantidad, 0);
const igual = (a, b) => a.id === b.id && a.opcion === b.opcion && a.grabado === b.grabado && a.frase === b.frase;

function sumar({ linea = -1, ...nueva }) {
  if (linea >= 0) carrito.splice(linea, 1);
  const misma = carrito.find((l) => igual(l, nueva));
  if (misma) misma.cantidad = Math.min(99, misma.cantidad + nueva.cantidad);
  else carrito.splice(linea >= 0 ? linea : carrito.length, 0, nueva);
  nota = '';
  contar('añadió', buscar(nueva.id).nombre);
  pintarCarrito();
  $('anuncio').textContent = `Listo. Llevás ${unidades()} en el carrito.`;
}

// Si lleva un mate y ninguna bombilla, se la ofrece: una vez al añadir el mate, y siempre en el carrito.
const bombillas = () => productos.filter((p) => p.seccion === 'bombillas' && p.hay && p.precio);
const faltaBombilla = () => {
  const suyos = carrito.map((l) => buscar(l.id));
  return !sonMuchos() && bombillas().length > 0 && suyos.some((p) => esMate(p) && !p.conBombilla) && !suyos.some((p) => p.seccion === 'bombillas');
};
function pintarBombillas(lista) {
  lista.replaceChildren(...bombillas().map((p) => {
    const b = crear('button', { className: 'boton', type: 'button', 'aria-label': `Añadir ${p.nombre}` }, 'Añadir');
    b.dataset.bombilla = p.id;
    return crear('li', {}, imagen(p, 'foto', true), crear('div', {}, crear('h4', {}, p.nombre), crear('b', { className: 'precio' }, pesos(p.precio))), b);
  }));
}
let sugerida = false;
function sugerirBombilla(id) {
  const p = buscar(id);
  if (sugerida || !esMate(p) || p.conBombilla || !faltaBombilla()) return;
  sugerida = true;
  pintarBombillas($('sugerir').querySelector('.bombillas'));
  abrir($('sugerir'));
}

function pintarLinea(l, i, muchos) {
  const p = buscar(l.id);
  const boton = (texto, accion, etiqueta, className) => {
    const b = crear('button', { className, type: 'button', 'aria-label': etiqueta }, texto);
    b.dataset.accion = accion; b.dataset.linea = i;
    return b;
  };
  const elegido = [l.opcion, l.grabado && (l.frase ? `Grabado: ${l.frase}` : 'Grabado')].filter(Boolean).join(' · ');
  const li = crear('li', {}, crear('div', { className: 'renglon' }, crear('h3', {}, p.nombre), crear('b', { className: 'precio' }, muchos ? '' : pesos(subtotal(l)))));
  if (elegido) li.append(crear('p', { className: 'elegido' }, elegido));
  const enlaces = crear('div', { className: 'enlaces' });
  if (tieneOpciones(p)) enlaces.append(boton(p.grabable && !p.opcion && !l.grabado ? 'Grabarlo' : 'Cambiar', 'cambiar', `${p.grabable && !p.opcion && !l.grabado ? 'Grabarlo' : 'Cambiar'}: ${p.nombre}`, 'enlace'));
  enlaces.append(boton('Quitar', 'quitar', `Quitar ${p.nombre}`, 'enlace'));
  li.append(crear('div', { className: 'contador' }, enlaces,
    boton('−', 'restar', `Uno menos de ${p.nombre}`, 'redondo'), crear('b', {}, String(l.cantidad)), boton('+', 'agregar', `Uno más de ${p.nombre}`, 'redondo')));
  return li;
}

function pintarCarrito() {
  const n = unidades();
  const muchos = sonMuchos();
  $('abrir-carrito').hidden = !n;
  document.body.classList.toggle('con-barra', n > 0);
  $('abrir-carrito').replaceChildren(crear('span', {}, `Ver carrito (${n})`), crear('b', {}, muchos ? 'Presupuesto' : pesos(total())));
  $('lineas').replaceChildren(...carrito.map((l, i) => pintarLinea(l, i, muchos)));
  $('falta-bombilla').hidden = !faltaBombilla();
  pintarBombillas($('falta-bombilla').querySelector('.bombillas'));
  $('vacio').hidden = n > 0;
  $('pie-carrito').hidden = !n;
  const aviso = nota || (muchos ? 'Son unos cuantos mates. Te armamos un presupuesto por WhatsApp, y si los querés con un logo, contanos ahí.' : '');
  $('nota-carrito').hidden = !aviso;
  $('nota-carrito').textContent = aviso;
  $('total-texto').textContent = muchos ? 'Precio' : 'Total';
  $('total').textContent = muchos ? 'A presupuestar' : pesos(total());
  $('enviar').textContent = muchos ? 'Pedir presupuesto por WhatsApp' : 'Enviar pedido por WhatsApp';
  if (n) $('enviar').href = wa(mensajeCarrito());
  for (const b of document.querySelectorAll('[data-sumar]')) {
    const p = buscar(b.dataset.sumar);
    b.textContent = textoSumar(p);
    b.setAttribute('aria-label', `${textoSumar(p)}: ${p.nombre}`);
  }
  guardar('carrito2', carrito);
}

// Saca del carrito lo que ya no se puede pedir.
function limpiarCarrito() {
  const fuera = [];
  carrito = carrito.filter((l) => {
    const p = buscar(l.id);
    if (p?.hay && p.precio) {
      if (!p.grabable) Object.assign(l, { grabado: false, frase: '' });
      if (!p.opcion?.valores.includes(l.opcion)) l.opcion = '';
      return true;
    }
    if (p) fuera.push(p.nombre);
    return false;
  });
  if (fuera.length) nota = `Se quedó sin stock y lo sacamos del carrito: ${fuera.join(', ')}.`;
}

function usar(filas) {
  const abierta = $('ficha').open;
  const antes = abierta && buscar(ficha.id);
  const editada = abierta && carrito[ficha.linea];
  productos = armar(filas);
  limpiarCarrito();
  pintar();
  pintarCarrito();
  if ($('buscador').open) pintarBusqueda();
  if (!abierta) return;
  // Con la ficha abierta pudo cambiar el precio, el stock o el lugar de esa línea en el carrito.
  ficha.linea = carrito.indexOf(editada);
  const p = buscar(ficha.id);
  if (!p) $('ficha').close();
  else if (p.hay !== antes.hay || p.precio !== antes.precio) llenarFicha(p);
}

function precioGrabado() {
  $('precio-grabado').textContent = `+${pesos(CONFIG.grabado)} por pieza`;
  for (const s of document.querySelectorAll('.valor-grabado')) s.textContent = pesos(CONFIG.grabado);
}

async function actualizar() {
  if (!CONFIG.planilla) return;
  // Con AbortController y no AbortSignal.timeout, que en los iPhone viejos no existe.
  const corte = new AbortController();
  setTimeout(() => corte.abort(), 15000);
  try {
    const r = await fetch(CONFIG.planilla, { signal: corte.signal });
    const d = await r.json();
    if (!d.ok || !Array.isArray(d.productos) || !d.productos.length) throw new Error('respuesta');
    if (d.grabado) CONFIG.grabado = d.grabado;
    guardar('planilla', d.productos);
    precioGrabado();
    if (JSON.stringify(armar(d.productos)) !== JSON.stringify(productos)) usar(d.productos); else pintarCarrito();
    $('aviso').hidden = true;
  } catch {
    $('aviso').textContent = 'No pudimos actualizar precios y stock en este momento. Te los confirmamos por WhatsApp.';
    $('aviso').hidden = false;
  }
}

// ---------- Eventos ----------

for (const a of document.querySelectorAll('[data-wa]')) Object.assign(a, { href: wa(a.dataset.wa), target: '_blank', rel: 'noopener' });
precioGrabado();

$('catalogo').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sumar], [data-ver]');
  if (!b) return;
  const id = b.dataset.sumar || b.dataset.ver;
  if (b.dataset.ver || tieneOpciones(buscar(id))) abrirFicha(id);
  else {
    sumar({ id, opcion: '', grabado: false, frase: '', cantidad: 1 });
    sugerirBombilla(id);
  }
});
for (const c of [$('sugerir'), $('falta-bombilla')]) {
  c.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bombilla]');
    if (!b) return;
    sumar({ id: b.dataset.bombilla, opcion: '', grabado: false, frase: '', cantidad: 1 });
    if ($('sugerir').open) $('sugerir').close(); else $('carrito').querySelector('[data-cerrar]').focus();
  });
}
document.addEventListener('click', (e) => { if (e.target.closest('a[href^="https://wa.me/"]')) contar('escribió'); });

$('ficha-form').addEventListener('input', (e) => {
  if (e.target.name === 'opcion') ficha.opcion = e.target.value;
  if (e.target.id === 'frase') ficha.frase = e.target.value.replace(/\s+/g, ' ').trimStart();
  if (e.target.id === 'quiere-grabado') ficha.grabado = e.target.checked;
  pintarFicha();
  if (e.target.id === 'quiere-grabado' && ficha.grabado) $('frase').focus();
});
$('mas').addEventListener('click', () => { ficha.cantidad = Math.min(99, ficha.cantidad + 1); pintarFicha(); });
$('menos').addEventListener('click', () => { ficha.cantidad = Math.max(1, ficha.cantidad - 1); pintarFicha(); });
$('ficha-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const p = buscar(ficha.id);
  if (!p?.hay || !p.precio) return;
  const editaba = ficha.linea >= 0;
  sumar({ ...ficha, frase: ficha.grabado ? ficha.frase.trim() : '' });
  $('ficha').close();
  if (editaba) abrir($('carrito')); else sugerirBombilla(p.id);
});

$('lineas').addEventListener('click', (e) => {
  const b = e.target.closest('[data-accion]');
  if (!b) return;
  const i = Number(b.dataset.linea);
  const { accion } = b.dataset;
  if (accion === 'cambiar') { $('carrito').close(); abrirFicha(carrito[i].id, i); return; }
  if (accion === 'agregar') carrito[i].cantidad = Math.min(99, carrito[i].cantidad + 1);
  if (accion === 'restar') carrito[i].cantidad -= 1;
  if (accion === 'quitar' || carrito[i].cantidad < 1) carrito.splice(i, 1);
  nota = '';
  pintarCarrito();
  // La lista se vuelve a dibujar: el foco vuelve al mismo botón.
  ($('lineas').querySelector(`[data-accion=${accion}][data-linea="${i}"]`) || $('carrito').querySelector('[data-cerrar]')).focus();
});
$('abrir-carrito').addEventListener('click', () => abrir($('carrito')));
for (const d of [$('carrito'), $('ficha'), $('sugerir'), $('buscador')]) {
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-cerrar]')) d.close(); });
  d.addEventListener('close', () => { if (history.state?.ventana && !document.querySelector('dialog[open]')) history.back(); });
}
addEventListener('scroll', marcarSeccion, { passive: true });

const previo = leer('carrito2');
if (Array.isArray(previo)) {
  carrito = previo.filter((l) => l && typeof l.id === 'string' && l.cantidad >= 1).map((l) => ({
    id: l.id, opcion: String(l.opcion || ''), grabado: Boolean(l.grabado), frase: String(l.frase || '').slice(0, 60), cantidad: Math.min(99, l.cantidad | 0),
  }));
}
const guardada = CONFIG.planilla && leer('planilla');
// Lo guardado en el celular puede estar dañado: solo se usan las filas completas.
const ultima = Array.isArray(guardada) ? guardada.filter((f) => f?.nombre && typeof f.precio === 'number') : [];
contar('entró');
usar(ultima.length ? ultima : COPIA);
actualizar();
}
