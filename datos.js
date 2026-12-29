// Lo que se edita a mano: fotos, textos y secciones.
// Precio y stock vienen de la planilla (pestaña Stock).
const CONFIG = {
  // Apps Script de solo lectura. Si no responde, se usan los datos guardados más abajo.
  planilla: 'https://script.google.com/macros/s/AKfycbwBgUDGeCmJeZ0cb92tEFF_CrW-uvgfQAxbt1hJYd1xEkz__B4vwib0tN5tyQkxqDvW3w/exec',
  whatsapp: '5492613005553',
  grabado: 10000,
};

const SECCIONES = [
  { id: 'imperiales', nombre: 'Imperiales', palabras: ['imperial'], mates: true },
  { id: 'camioneros', nombre: 'Camioneros', palabras: ['camionero'], mates: true },
  { id: 'torpedos', nombre: 'Torpedos', palabras: ['torpedo'], mates: true },
  { id: 'otros', nombre: 'Otros mates', palabras: ['mate '], mates: true },
  { id: 'bombillas', nombre: 'Bombillas', palabras: ['bombilla', 'bombillon'] },
  { id: 'termos', nombre: 'Termos', palabras: ['termo'] },
  { id: 'yerbas', nombre: 'Yerbas', palabras: ['yerba '] },
  { id: 'accesorios', nombre: 'Accesorios', palabras: [] }, // acá cae lo que no entra en otra
];
const ORDEN = ['imperiales', 'camioneros', 'torpedos', 'otros', 'bombillas', 'termos', 'accesorios', 'yerbas'];

// "planilla" es el nombre exacto en Stock (si hay dos filas, alcanza con que una tenga stock).
const FICHAS = [
  { planilla: ['Imperial Algarrobo'], nombre: 'Imperial de algarrobo', detalle: 'Virola con guarda labrada', foto: 'imperial-algarrobo' },
  { planilla: ['Imperial Calabaza'], nombre: 'Imperial de calabaza', detalle: 'Forrado en negro, con guarda', foto: 'imperial-calabaza' },
  { planilla: ['Camionero Algarrobo'], nombre: 'Camionero de algarrobo', detalle: 'Madera', foto: 'camionero-algarrobo' },
  { planilla: ['Camionero Calabaza'], nombre: 'Camionero de calabaza', detalle: 'Forrado en negro', foto: 'camionero-calabaza' },
  { planilla: ['Camionero criollo cuero crudo'], nombre: 'Camionero criollo', detalle: 'Cuero crudo, fleje de alpaca' },
  { planilla: ['Torpedo Algarrobo (cincelado)'], nombre: 'Torpedo cincelado', detalle: 'Algarrobo, virola labrada', foto: 'torpedo-cincelado' },
  { planilla: ['Torpedo Algarrobo (liso)'], nombre: 'Torpedo de algarrobo', detalle: 'Madera, virola lisa', foto: 'torpedo-algarrobo' },
  { planilla: ['Torpedo Calabaza'], nombre: 'Torpedo de calabaza', detalle: 'Bordó o negro', foto: 'torpedo-calabaza' },
  { planilla: ['Torpedo chico'], nombre: 'Torpedo chico', detalle: '' },
  { planilla: ['Mate Pampa'], nombre: 'Mate Pampa', detalle: 'Incluye bombilla. Varios colores', foto: 'pampa' },
  { planilla: ['Mate perita algarrobo grande'], nombre: 'Perita de algarrobo', detalle: 'Madera barnizada' },
  { planilla: ['Bombilla Pico de Loro'], nombre: 'Bombilla pico de loro', detalle: 'Acero, corta de 16 cm', foto: 'pico-de-loro' },
  { planilla: ['Bombilla pico de loro trenzada (cincelada)'], nombre: 'Pico de loro trenzada', detalle: 'Plateada, cincelada', seccion: 'bombillas' },
  { planilla: ['Bombillas Chatas'], nombre: 'Bombilla lisa', detalle: 'Acero', foto: 'bombilla-lisa' },
  { planilla: ['Termos'], nombre: 'Termo media manija', detalle: 'Acero, 1 litro', foto: 'termo' },
  { planilla: ['Canasta Matera'], nombre: 'Canasta matera', detalle: 'Símil cuero', foto: 'canasta' },
  { planilla: ['Canasta para el Auto'], nombre: 'Matera para el auto', detalle: 'Símil cuero', foto: 'matera-auto' },
  { planilla: ['Yerbera/Azucarera'], nombre: 'Yerbera o azucarera', detalle: 'Chocolate o negro. 2 por $10.000', foto: 'yerbera', promo: { cada: 2, precio: 10000 }, seccion: 'accesorios' },
  { planilla: ['Despolvilladores'], nombre: 'Despolvillador', detalle: 'Consultá los colores', foto: 'despolvillador' },
  { planilla: ['Yerba BALDO 1kg'], nombre: 'Baldo', detalle: '1 kg', foto: 'yerba-baldo', seccion: 'yerbas' },
  { planilla: ['Yerba REY BLANCO', 'Yerba REI VERDE 500g'], nombre: 'Rei Verde clásica', detalle: '500 g', foto: 'yerba-rei-clasica', seccion: 'yerbas' },
  { planilla: ['Yerba REY NEGRA'], nombre: 'Rei Verde premium', detalle: '500 g', foto: 'yerba-rei-premium', seccion: 'yerbas' },
  { planilla: ['Yerba CANARIAS tradicional 500g'], nombre: 'Canarias tradicional', detalle: '500 g', seccion: 'yerbas' },
  { planilla: ['Yerba Pindaré 500g'], nombre: 'Pindaré', detalle: '500 g', seccion: 'yerbas' },
];

// Copia de la planilla del 23/12/2026, por si no se puede leer en el momento.
const COPIA = [
  ['Imperial Calabaza', 42000, true], ['Imperial Algarrobo', 33500, true], ['Camionero Calabaza', 26000, true],
  ['Camionero Algarrobo', 26000, true], ['Camionero criollo cuero crudo', 25000, true], ['Torpedo Calabaza', 26000, true],
  ['Torpedo Algarrobo (liso)', 25000, true], ['Torpedo Algarrobo (cincelado)', 30000, true], ['Torpedo chico', 22000, false],
  ['Mate Pampa', 18000, true], ['Mate perita algarrobo grande', 11000, true], ['Bombilla Pico de Loro', 8000, true],
  ['Bombilla pico de loro trenzada (cincelada)', 9000, true], ['Bombillas Chatas', 5000, true], ['Termos', 32000, true],
  ['Canasta Matera', 15000, true], ['Canasta para el Auto', 12000, true], ['Despolvilladores', 10000, true],
  ['Yerbera/Azucarera', 6000, true], ['Yerba BALDO 1kg', 14000, true], ['Yerba REY BLANCO', 8000, true],
  ['Yerba REY NEGRA', 8500, true], ['Yerba REI VERDE 500g', 8000, true], ['Yerba Pindaré 500g', 6500, true],
  ['Yerba CANARIAS tradicional 500g', 7000, true],
].map(([nombre, precio, hay]) => ({ nombre, precio, hay }));
