// Lo que se edita a mano: fotos, textos y secciones.
// Precio y stock vienen de la planilla (pestaña Stock).
const CONFIG = {
  // Apps Script de solo lectura. Si no responde, se usan los datos guardados más abajo.
  planilla: 'https://script.google.com/macros/s/AKfycbwBgUDGeCmJeZ0cb92tEFF_CrW-uvgfQAxbt1hJYd1xEkz__B4vwib0tN5tyQkxqDvW3w/exec',
  whatsapp: '5492613005553',
  // Apps Script que cuenta las visitas. Vacío: no cuenta nada.
  visitas: 'https://script.google.com/macros/s/AKfycbyKZ2Tsl4FkmN6Q299UCtic6dywrinYDk-e3tuHUbbUVVs9pXaoavQWaZx8XBW7Uj_UWg/exec',
  grabado: 10000,
  // Desde esta cantidad de mates el carrito pide presupuesto en vez de mostrar un total.
  muchos: 10,
};

// Botones de arriba, en orden. "palabras" ubica sola una fila nueva de la planilla según cómo empieza su nombre.
const SECCIONES = [
  { id: 'mates', nombre: 'Mates', frase: '' },
  { id: 'bombillas', nombre: 'Bombillas', frase: 'Lisas, pico de loro y cinceladas', palabras: ['bombilla', 'bombillon'] },
  { id: 'termos', nombre: 'Termos', frase: 'Para que la ronda no se corte', palabras: ['termo'] },
  { id: 'accesorios', nombre: 'Accesorios', frase: 'Para llevar el equipo', palabras: [] }, // acá cae lo que no entra en otra
  { id: 'yerbas', nombre: 'Yerbas', frase: 'Sin yerba no hay parecita', palabras: ['yerba '] },
];

// Tipos de mate: salen arriba de los mates, para ayudar a elegir.
const TIPOS = [
  { id: 'imperiales', nombre: 'Imperiales', frase: 'Virola ancha y labrada', foto: 'imperial-calabaza', palabras: ['imperial'] },
  { id: 'camioneros', nombre: 'Camioneros', frase: 'De boca ancha', foto: 'camionero-calabaza', palabras: ['camionero'] },
  { id: 'torpedos', nombre: 'Torpedos', frase: 'De forma redonda', foto: 'torpedo-algarrobo', palabras: ['torpedo'] },
  { id: 'otros', nombre: 'Pampa y perita', frase: 'Para todos los días', foto: 'perita', foco: '50% 72%', palabras: ['mate '] },
];

// "planilla": nombre exacto en Stock (si hay dos filas, alcanza con que una tenga stock).
// "plural": cómo se nombra en el mensaje cuando piden más de uno. "fem": la bombilla, la yerba.
// "grabable": los mates de virola chata (la máquina graba desde arriba) y el termo.
// "en3d": cuál es en el probador de grabados.
// "recorte": en la tarjeta va el producto sin fondo (fotos/recortes/, WebP de 640 × 800). Al abrirlo se ve la foto común.
// "foco": qué parte de una foto vertical se ve en la tarjeta. "entera": el producto no entra en el recuadro, así que se achica la foto.
// Al tocarla siempre se ve entera.
// "conBombilla": ya viene con una, así que no se le ofrece otra.
// "opcion": lo que elige el cliente. "antes" es lo que va delante del valor en el mensaje.
const color = (...valores) => ({ nombre: 'Color', antes: 'color ', valores });
const FICHAS = [
  { planilla: ['Imperial Algarrobo'], grabable: true, nombre: 'Imperial de algarrobo', en3d: 'imperial-algarrobo', plural: 'imperiales de algarrobo', detalle: 'Virola con guarda labrada', foto: 'imperial-algarrobo', recorte: true },
  { planilla: ['Imperial Calabaza'], grabable: true, nombre: 'Imperial de calabaza', en3d: 'imperial-calabaza', plural: 'imperiales de calabaza', detalle: 'Forrado en negro, con guarda', foto: 'imperial-calabaza', recorte: true },
  { planilla: ['Camionero Algarrobo'], grabable: true, nombre: 'Camionero de algarrobo', en3d: 'camionero-algarrobo', plural: 'camioneros de algarrobo', detalle: 'Madera', foto: 'camionero-algarrobo', recorte: true },
  { planilla: ['Camionero Calabaza'], grabable: true, nombre: 'Camionero de calabaza', en3d: 'camionero-calabaza', plural: 'camioneros de calabaza', detalle: 'Forrado en negro', foto: 'camionero-calabaza', recorte: true },
  { planilla: ['Camionero criollo cuero crudo'], foto: 'camionero-criollo', recorte: true, entera: true, nombre: 'Camionero criollo', plural: 'camioneros criollos', detalle: 'Cuero crudo, fleje de alpaca' },
  { planilla: ['Torpedo Algarrobo (cincelado)'], nombre: 'Torpedo cincelado', plural: 'torpedos cincelados', detalle: 'Algarrobo, virola labrada', foto: 'torpedo-cincelado', recorte: true },
  { planilla: ['Torpedo Algarrobo (liso)'], nombre: 'Torpedo de algarrobo', plural: 'torpedos de algarrobo', detalle: 'Madera, virola lisa', foto: 'torpedo-algarrobo', recorte: true },
  { planilla: ['Torpedo Calabaza'], nombre: 'Torpedo de calabaza', enMensaje: 'torpedo de calabaza bordó', plural: 'torpedos de calabaza bordó', detalle: 'Forrado en bordó', foto: 'torpedo-calabaza', recorte: true },
  { planilla: ['Mate Pampa'], conBombilla: true, nombre: 'Mate Pampa', plural: 'mates Pampa', detalle: 'Viene con bombilla. Varios colores', foto: 'pampa', recorte: true, opcion: color('Turquesa', 'Verde oliva', 'Lila') },
  { planilla: ['Mate perita algarrobo grande'], foto: 'perita', recorte: true, foco: '50% 72%', nombre: 'Perita de algarrobo', plural: 'peritas de algarrobo', fem: true, detalle: 'Madera barnizada' },
  { planilla: ['Bombilla Pico de Loro'], nombre: 'Bombilla pico de loro', plural: 'bombillas pico de loro', fem: true, detalle: 'Acero, corta de 16 cm', foto: 'pico-de-loro', recorte: true },
  { planilla: ['Bombilla pico de loro trenzada (cincelada)'], foto: 'pico-de-loro-trenzada', recorte: true, nombre: 'Pico de loro trenzada', enMensaje: 'bombilla pico de loro trenzada', plural: 'bombillas pico de loro trenzadas', fem: true, detalle: 'Plateada, cincelada' },
  { planilla: ['Bombillas Chatas'], nombre: 'Bombilla lisa', plural: 'bombillas lisas', fem: true, detalle: 'Acero', foto: 'bombilla-lisa', recorte: true },
  { planilla: ['Termos'], grabable: true, nombre: 'Termo media manija', en3d: 'termo', plural: 'termos media manija', detalle: 'Acero, 1 litro', foto: 'termo', recorte: true },
  { planilla: ['Canasta Matera'], nombre: 'Canasta matera', plural: 'canastas materas', fem: true, detalle: 'Símil cuero. Cuadrada o redonda', foto: 'canasta', recorte: true, opcion: { nombre: 'Forma', antes: 'de forma ', valores: ['Cuadrada', 'Redonda'] } },
  { planilla: ['Canasta para el Auto'], nombre: 'Matera para el auto', plural: 'materas para el auto', fem: true, detalle: 'Símil cuero', foto: 'matera-auto', recorte: true },
  { planilla: ['Yerbera/Azucarera'], seccion: 'accesorios', nombre: 'Yerbera o azucarera', enMensaje: 'yerbera', plural: 'yerberas', fem: true, detalle: 'Chocolate o negro', foto: 'yerbera', recorte: true, opcion: color('Chocolate', 'Negro') },
  { planilla: ['Despolvilladores'], nombre: 'Despolvillador', plural: 'despolvilladores', detalle: 'Rosado, verde o negro', foto: 'despolvillador', recorte: true, opcion: color('Rosado', 'Verde', 'Negro') },
  { planilla: ['Yerba BALDO 1kg'], nombre: 'Baldo', enMensaje: 'yerba Baldo de 1 kg', plural: 'yerbas Baldo de 1 kg', fem: true, detalle: '1 kg', foto: 'yerba-baldo', recorte: true },
  { planilla: ['Yerba REY BLANCO', 'Yerba REI VERDE 500g'], nombre: 'Rei Verde clásica', enMensaje: 'yerba Rei Verde clásica', plural: 'yerbas Rei Verde clásicas', fem: true, detalle: '500 g', foto: 'yerba-rei-clasica', recorte: true },
  { planilla: ['Yerba REY NEGRA'], nombre: 'Rei Verde premium', enMensaje: 'yerba Rei Verde premium', plural: 'yerbas Rei Verde premium', fem: true, detalle: '500 g', foto: 'yerba-rei-premium', recorte: true },
  { planilla: ['Yerba CANARIAS tradicional 500g'], foto: 'yerba-canarias', recorte: true, foco: '50% 62%', nombre: 'Canarias tradicional', enMensaje: 'yerba Canarias tradicional', plural: 'yerbas Canarias tradicionales', fem: true, detalle: '500 g' },
  { planilla: ['Yerba Pindaré 500g'], foto: 'yerba-pindare', recorte: true, nombre: 'Pindaré', enMensaje: 'yerba Pindaré', plural: 'yerbas Pindaré', fem: true, detalle: '500 g' },
];

// Filas de la planilla que no se muestran en la página, aunque tengan stock.
const OCULTOS = ['Torpedo chico'];

// Copia de la planilla del 26/12/2026, por si no se puede leer en el momento.
const COPIA = [
  ['Imperial Calabaza', 42000, true], ['Imperial Algarrobo', 33500, true], ['Camionero Calabaza', 26000, true],
  ['Camionero Algarrobo', 26000, true], ['Camionero criollo cuero crudo', 25000, true], ['Torpedo Calabaza', 26000, true],
  ['Torpedo Algarrobo (liso)', 25000, true], ['Torpedo Algarrobo (cincelado)', 30000, true],
  ['Mate Pampa', 18000, true], ['Mate perita algarrobo grande', 11000, true], ['Bombilla Pico de Loro', 8000, true],
  ['Bombilla pico de loro trenzada (cincelada)', 9000, true], ['Bombillas Chatas', 5000, true], ['Termos', 32000, true],
  ['Canasta Matera', 15000, true], ['Canasta para el Auto', 12000, true], ['Despolvilladores', 10000, true],
  ['Yerbera/Azucarera', 6000, true], ['Yerba BALDO 1kg', 14000, true], ['Yerba REY BLANCO', 8000, true],
  ['Yerba REY NEGRA', 8500, true], ['Yerba REI VERDE 500g', 8000, true], ['Yerba Pindaré 500g', 6500, true],
  ['Yerba CANARIAS tradicional 500g', 7000, true],
].map(([nombre, precio, hay]) => ({ nombre, precio, hay }));
