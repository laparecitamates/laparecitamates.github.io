{
const $ = (id) => document.getElementById(id);
const escena = $('escena'), aviso = $('aviso');
const CLAVE = 'probador-grabados-1';
const CAMPOS = ['texto', 'letra', 'tamTexto', 'angTexto', 'tamLogo', 'angLogo', 'fuerza', 'invertir', 'adorno', 'modelo', 'texto2'];
const LETRAS = {
  serif: '700 {}px Pagella,Georgia,serif',
  fraunces: '600 {}px Fraunces,Georgia,serif',
  sans: '600 {}px "DM Sans",system-ui,sans-serif',
  cursiva: 'italic 700 {}px Pagella,Georgia,serif',
  // Las de abajo están en letras/. El orden no se cambia: los links ya mandados guardan el número.
  cartel: '{}px "Londrina Solid",sans-serif', redonda: '{}px Fredoka,sans-serif', fuerte: '{}px "Abril Fatface",serif',
  simple: '{}px Itim,sans-serif', elegante: '{}px "Great Vibes",cursive', pluma: '{}px Charm,cursive',
  firma: '{}px Sacramento,cursive', manuscrita: '{}px Courgette,cursive', fina: '{}px "Amatic SC",sans-serif',
};
// Las 10 que se ofrecen, en el orden en que se muestran. "fraunces", "sans" y "cursiva" quedan para los links viejos.
const OFRECIDAS = [['serif', 'Clásica'], ['cartel', 'Cartel'], ['redonda', 'Redonda'], ['fuerte', 'Fuerte'], ['simple', 'Simple'],
  ['elegante', 'Elegante'], ['pluma', 'Pluma'], ['firma', 'Firma'], ['manuscrita', 'Manuscrita'], ['fina', 'Fina']];
// Cuánto agrandar cada una para que todas ocupen parecido en la virola, y a qué altura apoya.
const AJUSTE = { elegante: [1.25, 0.27], firma: [1.35, 0.25], fina: [1.25, 0.36], pluma: [1.05, 0.28], cartel: [1.08, 0.36] };
const ADORNOS = ['', 'laureles', 'flores', 'corazones', 'estrellas'];
const EDITOR = !!$('archivo'), PUBLICO = !EDITOR && !!$('texto'); // editor: el nuestro. público: el que usa cualquiera desde el catálogo
// Página donde el cliente abre el link. PUBLICADA pasa a true cuando esté subida.
const SITIO = 'https://laparecitamates.github.io/grabado/';
const PUBLICADA = true;
// Lo que se está mostrando. En el probador sale de los controles; en la página del cliente, del link.
let D = { texto: '', texto2: '', letra: 'serif', tamTexto: 100, angTexto: 0, tamLogo: 105, angLogo: 180, adorno: '', modelo: 'camionero-algarrobo' };

// Modelos. 1 = radio de la virola por fuera. Medidas estimadas de las fotos.
// "cuerpo": [radio, altura] de arriba hacia abajo. "vista": cómo se encuadra.
const CALABAZA = [[0.9, -0.11], [0.8, -0.2], [0.72, -0.32], [0.685, -0.46], [0.7, -0.68], [0.73, -0.9], [0.715, -1.1], [0.62, -1.38], [0.44, -1.66], [0.2, -1.84], [0, -1.88]];
const MODELOS = {
  'camionero-algarrobo': { nombre: 'Camionero de algarrobo', boca: 0.64, piso: -2.05, material: 'madera', tono: [1, 1, 1],
    cuerpo: [[0.95, -0.12], [0.915, -0.3], [0.855, -0.52], [0.835, -0.68], [0.855, -0.86], [0.88, -1.02], [0.865, -1.2], [0.79, -1.42], [0.68, -1.65], [0.61, -1.86], [0.595, -2.0], [0.575, -2.05]] },
  'imperial-algarrobo': { nombre: 'Imperial de algarrobo', boca: 0.62, piso: -1.95, material: 'madera', tono: [1.25, 1.6, 2], guarda: [0.885, -0.12, -0.66],
    cuerpo: [[0.87, -0.6], [0.905, -0.7], [0.94, -0.85], [0.95, -1.02], [0.92, -1.2], [0.84, -1.42], [0.72, -1.62], [0.6, -1.78], [0.55, -1.88], [0.54, -1.95]] },
  'camionero-calabaza': { nombre: 'Camionero de calabaza', boca: 0.64, piso: -2.2, material: 'cuero', patas: true, cuerpo: CALABAZA },
  termo: { nombre: 'Termo media manija', termo: true, piso: -2.05 },
  'imperial-calabaza': { nombre: 'Imperial de calabaza', boca: 0.66, piso: -2, material: 'cuero', guarda: [0.93, -0.12, -0.6], greca: true,
    cuerpo: [[0.9, -0.55], [0.95, -0.68], [0.99, -0.9], [0.98, -1.12], [0.9, -1.38], [0.76, -1.62], [0.6, -1.8], [0.54, -1.9], [0.53, -2]] },
};
const modelo = () => MODELOS[D.modelo];
const CAIDA = 0.05, CANTO = 0.09; // virola: cuánto baja hacia afuera y alto del canto

// Grabado en 2D: de acá sale lo que se apoya sobre el mate
const LADO = 2048;
const lienzo = Object.assign(document.createElement('canvas'), { width: LADO, height: LADO });
const g = lienzo.getContext('2d');
let logo = null;      // canvas con la imagen original
let logoGuardado = ''; // data URL, para no perderla al recargar
let conLogo = true;
let grabando = false;

const T = window.THREE;
const render = (() => {
  try { return new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch { return null; }
})();
let lamina = null, armar = () => {}, textura = null, sombra = null;
const mundo = render && new T.Scene(), camara = render && new T.PerspectiveCamera(30, 1, 0.1, 50), lona = render?.domElement;
let mate = null;
if (render) {
render.toneMapping = T.ACESFilmicToneMapping;
render.toneMappingExposure = 1.0;
escena.prepend(render.domElement);
render.domElement.setAttribute('aria-label', 'Mate en 3D. Se gira arrastrando.');
mundo.background = new T.Color('#efe6d6');

// Estudio de luces que se refleja en el metal
{
  const estudio = new T.Scene();
  estudio.background = new T.Color(0x8d8479);
  const panel = (w, h, x, y, z, luz, tono = 0xffffff) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tono).multiplyScalar(luz), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); estudio.add(m);
  };
  panel(7, 5, -3, 7, -5, 3.2);
  panel(3, 7, -8, 2, 2, 4, 0xfff3e0);
  panel(2, 6, 8, 2, -1, 3, 0xe9f1ff);
  panel(5, 2, 3, 7, 5, 1.6);
  panel(20, 20, 0, -7, 0, 0.35, 0xb98d62);
  panel(4, 3, 5, 1, -8, 0.12);
  panel(4, 3, -2, 1, 9, 0.12);
  const pm = new T.PMREMGenerator(render);
  mundo.environment = pm.fromScene(estudio, 0.03).texture;
}
const sol = new T.DirectionalLight(0xfff2de, 1.4);
sol.position.set(-3, 5, 3);
mundo.add(sol);

const metal = new T.MeshStandardMaterial({ color: 0xd9d9d6, metalness: 1, roughness: 0.2 });
const hoja2d = (w, h, fn) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); fn(c.getContext('2d')); return new T.CanvasTexture(c); };
let foto = null; // textura de la madera
const maderas = [];
const madera = (tono, mas) => {
  const m = new T.MeshStandardMaterial({ color: tono, roughness: 0.55, envMapIntensity: 0.7, side: T.DoubleSide, map: foto, ...mas });
  maderas.push(m); return m;
};
new T.TextureLoader().load('madera.jpg', (t) => {
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(2, 1.3); t.anisotropy = 8;
  foto = t; maderas.forEach((m) => { m.map = t; m.needsUpdate = true; }); pedir();
}, undefined, () => { maderas.forEach((m) => m.color.multiply(new T.Color('#a86539'))); pedir(); });
let cuero = null;
const elCuero = () => cuero ||= (() => {
  const t = hoja2d(512, 512, (x) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512);
    let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5000; i++) { x.fillStyle = azar() > 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.12)'; x.beginPath(); x.ellipse(azar() * 512, azar() * 512, 2 + azar() * 7, 1 + azar() * 4, azar() * 3, 0, 7); x.fill(); }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 2);
  return new T.MeshStandardMaterial({ color: 0x1b1a1a, roughness: 0.5, bumpMap: t, bumpScale: 1.2, envMapIntensity: 0.75, side: T.DoubleSide });
})();
const nuevoGrabado = (geo) => new T.Mesh(geo, new T.MeshStandardMaterial({ map: textura, transparent: true, metalness: 0.2, roughness: 0.75, envMapIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }));
// Un grabado: lámina transparente, vista desde arriba en los mates y de frente en el termo
textura = new T.CanvasTexture(lienzo);
textura.colorSpace = T.SRGBColorSpace;
textura.anisotropy = render.capabilities.getMaxAnisotropy();

function hacerMate(m) {
  const grupo = new T.Group();
  const torno = (puntos, material, lados = 128) => {
    const x = new T.Mesh(new T.LatheGeometry([...puntos].reverse().map(([r, y]) => new T.Vector2(r, y)), lados), material);
    grupo.add(x); return x;
  };
  const curva = new T.SplineCurve(m.cuerpo.map(([r, y]) => new T.Vector2(r, y)));
  const fondo = m.cuerpo.at(-1)[1];
  torno([...curva.getPoints(80).map((p) => [Math.max(0, p.x), p.y]), [0, fondo]], m.material === 'madera' ? madera(new T.Color(...m.tono)) : elCuero());
  // Virola: borde de adentro redondeado, cara chata, canto y vuelta sobre el cuerpo
  const b = m.boca, c = -CAIDA, k = CANTO;
  torno([[b - 0.02, -0.4], [b - 0.02, -0.06], [b - 0.012, -0.018], [b + 0.01, 0]], metal);
  torno([[b + 0.01, 0], [0.975, c]], metal);
  torno([[0.975, c], [0.992, c - 0.006], [1, c - 0.022], [1, c - k + 0.012], [0.99, c - k], [0.8, c - k - 0.012]], metal);
  if (m.guarda) {
    const [r, y0, y1] = m.guarda;
    const dibujo = (fondoColor, linea, luz) => (x) => {
      x.fillStyle = fondoColor; x.fillRect(0, 0, 1024, 256); x.lineCap = 'round';
      for (const [color, corre, grueso] of [[linea, 0, 9], [luz, -3, 3]]) {
        x.strokeStyle = color; x.lineWidth = grueso;
        x.save(); x.translate(0, corre);
        if (m.greca) {
          // rombos y grecas, como la guarda del imperial de calabaza
          x.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = i * 128;
            for (const t of [96, 58]) { x.moveTo(a + 64 - t * 0.62, 128); x.lineTo(a + 64, 128 - t); x.lineTo(a + 64 + t * 0.62, 128); x.lineTo(a + 64, 128 + t); x.closePath(); }
            for (const v of [-1, 1]) { x.moveTo(a - 30, 128 + v * 96); x.lineTo(a, 128 + v * 52); x.lineTo(a + 30, 128 + v * 96); }
          }
          x.moveTo(0, 14); x.lineTo(1024, 14); x.moveTo(0, 242); x.lineTo(1024, 242); x.stroke(); x.restore(); continue;
        }
        x.beginPath(); for (let i = -10; i <= 1034; i += 6) x.lineTo(i, 128 + 46 * Math.sin(i / 1024 * Math.PI * 4)); x.stroke();
        for (let i = 0; i < 4; i++) {
          const cx = 128 + i * 256, s = i % 2 ? -1 : 1, cy = 128 - s * 40;
          for (let a = 0; a < 5; a++) { x.save(); x.translate(cx, cy); x.rotate(a * 1.257 + s * 0.3); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(24, -22, 52, 0); x.quadraticCurveTo(24, 22, 0, 0); x.moveTo(6, 0); x.lineTo(38, 0); x.stroke(); x.restore(); }
          x.beginPath(); for (let a = 0; a < 9; a += 0.3) { const q = 5 + a * 3.6; x.lineTo(cx + 105 + Math.cos(a * s) * q, 128 + s * 48 + Math.sin(a * s) * q); } x.stroke();
        }
        x.beginPath(); x.moveTo(0, 14); x.lineTo(1024, 14); x.moveTo(0, 242); x.lineTo(1024, 242); x.stroke();
        x.restore();
      }
    };
    const mapa = hoja2d(1024, 256, dibujo('#ffffff', '#4a4640', '#ffffff')), alto = hoja2d(1024, 256, dibujo('#777', '#222', '#eee'));
    for (const t of [mapa, alto]) { t.wrapS = T.RepeatWrapping; t.repeat.set(2, 1); t.anisotropy = 8; }
    mapa.colorSpace = T.SRGBColorSpace;
    const f = new T.Mesh(new T.CylinderGeometry(r, r, y0 - y1, 128, 1, true), new T.MeshStandardMaterial({ color: 0xf2f2f0, metalness: 1, roughness: 0.28, map: mapa, bumpMap: alto, bumpScale: 2, envMapIntensity: 1.9 }));
    f.position.y = (y0 + y1) / 2; grupo.add(f);
    torno([[r, y1 + 0.03], [r + 0.022, y1 + 0.02], [r + 0.022, y1 - 0.01], [r - 0.02, y1 - 0.03]], metal);
  }
  if (m.patas) for (let i = 0; i < 4; i++) {
    // Tiras de cuero que salen del cuerpo y apoyan en la mesa
    const s = new T.Shape(); s.moveTo(-0.19, 0); s.lineTo(0.19, 0); s.quadraticCurveTo(0.22, -0.7, 0.35, -1.32); s.lineTo(-0.35, -1.32); s.quadraticCurveTo(-0.22, -0.7, -0.19, 0);
    const p = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), elCuero());
    const eje = new T.Group(); p.position.set(0, -0.88, 0.67); p.rotation.x = 0.02; eje.rotation.y = Math.PI / 4 + i * Math.PI / 2; eje.add(p); grupo.add(eje);
  }
  const adentro = m.material === 'madera' ? madera(0x6b3a1e, { roughness: 0.9, envMapIntensity: 0.25 }) : new T.MeshStandardMaterial({ color: 0xb98a4c, roughness: 0.95, envMapIntensity: 0.4, side: T.DoubleSide });
  const h = m.patas ? 0.85 : 1;
  torno([[0, -1.7 * h], [0.3, -1.65 * h], [b - 0.12, -1.35 * h], [b - 0.02, -0.8 * h], [b - 0.03, -0.1]], adentro);
  const bg = b + 0.012, geo = new T.RingGeometry(bg, 0.973, 160, 1), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i), r = Math.hypot(x, z);
    uv.setXY(i, 0.5 + x / 2, 0.5 - z / 2);
    p.setXYZ(i, x, -CAIDA * (r - bg) / (0.973 - bg) + 0.0025, z);
  }
  geo.computeVertexNormals();
  grupo.add(nuevoGrabado(geo));
  return grupo;
}
function hacerTermo() {
  const grupo = new T.Group(), R = 0.62, y = -2.05;
  const acero = new T.MeshStandardMaterial({ color: 0xcfcfcc, metalness: 1, roughness: 0.32 });
  const negro = new T.MeshStandardMaterial({ color: 0x1d1d1e, roughness: 0.55, envMapIntensity: 0.6 });
  const torno = (puntos, material) => grupo.add(new T.Mesh(new T.LatheGeometry(puntos.map(([r, h]) => new T.Vector2(r, y + h)), 96), material));
  torno([[0, 0], [R - 0.03, 0], [R, 0.03], [R, 0.18]], acero);
  torno([[R, 0.18], [R - 0.012, 0.19], [R, 0.2], [R, 3.3], [R - 0.03, 3.38]], acero);
  torno([[R - 0.02, 3.36], [R - 0.01, 3.38], [R - 0.01, 3.66], [R - 0.05, 3.7], [R - 0.08, 3.7], [R - 0.08, 3.84], [R - 0.12, 3.86], [R - 0.12, 4.0], [R - 0.15, 4.03], [0, 4.03]], negro);
  // Manija y pico
  const m = new T.CatmullRomCurve3([[R - 0.1, 3.55], [R + 0.3, 3.56], [R + 0.42, 3.38], [R + 0.4, 2.6], [R + 0.33, 2.15]].map(([a, h]) => new T.Vector3(a, y + h, 0)));
  const manija = new T.Mesh(new T.TubeGeometry(m, 60, 0.075, 12), negro); manija.scale.z = 1.5; grupo.add(manija);
  const pico = new T.Mesh(new T.BoxGeometry(0.34, 0.05, 0.1), new T.MeshStandardMaterial({ color: 0xc4171d, roughness: 0.5 }));
  pico.position.set(-0.1, y + 4.12, 0); pico.rotation.z = -0.6; grupo.add(pico);
  // Zona de grabado al frente: cuadrada una vez desplegada
  const arco = 2.4, alto = arco * R, geo = new T.CylinderGeometry(R + 0.002, R + 0.002, alto, 64, 1, true, -arco / 2, arco);
  const g3 = nuevoGrabado(geo); g3.position.y = y + 1.9; grupo.add(g3);
  return grupo;
}
const hechos = {};
armar = () => {
  if (mate) mundo.remove(mate);
  const m = modelo();
  mate = hechos[D.modelo] ||= m.termo ? hacerTermo() : hacerMate(m);
  mundo.add(mate); sombra.position.y = m.piso - 0.002; sombra.scale.setScalar(m.termo ? 0.75 : 1);
};

// Sombra en la mesa
{
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d');
  const d = x.createRadialGradient(128, 128, 20, 128, 128, 128);
  d.addColorStop(0, 'rgba(60,35,18,.75)'); d.addColorStop(0.35, 'rgba(60,35,18,.4)'); d.addColorStop(1, 'rgba(60,35,18,0)');
  x.fillStyle = d; x.fillRect(0, 0, 256, 256);
  const s = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  s.rotation.x = -Math.PI / 2; s.position.set(0.12, -2.05, 0.05); mundo.add(s); sombra = s;
}
}

// ---- Dibujo del grabado ----
const TINTA = '#1d1714';
// En la virola: MEDIO es el radio del centro de la cara y ANCHO su ancho. En el termo se escribe derecho.
let MEDIO, ANCHO;
const medidas = () => {
  const b = modelo().boca || 0.64;
  MEDIO = (b + 0.985) / 2 * LADO / 2; ANCHO = modelo().termo ? 380 : (0.973 - b) * LADO / 2;
};
const rad = (n) => n * Math.PI / 180;
const abajo = (a) => !modelo().termo && Math.cos(rad(a)) < -0.02; // en la mitad de abajo se da vuelta, para que se lea derecho

// Se para sobre la superficie: "corre" píxeles a la derecha del punto "ang" y dibuja derecho
const ALTURAS = { texto: -0.12, logo: 0.1, texto2: 0.3 };
function parar(ang, corre, quien, fn) {
  g.save(); g.translate(LADO / 2, LADO / 2);
  if (modelo().termo) {
    const d = quien === 'texto' ? ang : quien === 'logo' ? ang - 180 : 0; // en el termo el control sube y baja
    g.translate(corre, (ALTURAS[quien] + d / 180 * 0.35) * LADO);
  } else {
    const dado = abajo(ang), giro = corre / MEDIO;
    g.rotate(rad(ang) + (dado ? Math.PI - giro : giro)); g.translate(0, dado ? MEDIO : -MEDIO);
  }
  fn(); g.restore();
}

// Pasa la imagen a un solo color: oscuro = grabado. Si trae fondo, lo saca.
function aGrabado(img) {
  const w = img.width, h = img.height;
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, w, h), p = d.data;
  let vacios = 0, suma = 0, llenos = 0;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 40) vacios++;
    else { suma += (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11); llenos++; }
  }
  const recortada = vacios > w * h * 0.03, clara = llenos && suma / llenos > 170;
  // color del fondo: el borde de la imagen
  const f = [0, 0, 0]; let n = 0;
  for (let i = 0; i < w * h; i++) {
    const cx = i % w, cy = (i / w) | 0;
    if (cx && cy && cx < w - 1 && cy < h - 1) continue;
    f[0] += p[i * 4]; f[1] += p[i * 4 + 1]; f[2] += p[i * 4 + 2]; n++;
  }
  f.forEach((v, i) => { f[i] = v / n; });
  const corte = 1 - $('fuerza').value / 100, inv = $('invertir').checked;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < p.length; i += 4) {
    const a = p[i + 3] / 255, luz = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255;
    let v = recortada ? (clara ? luz : 1 - luz) : Math.min(1, Math.hypot(p[i] - f[0], p[i + 1] - f[1], p[i + 2] - f[2]) / 300);
    if (inv) v = 1 - v;
    v = Math.min(1, Math.max(0, (v - corte) / 0.12 + 0.5)) * a;
    p[i] = 29; p[i + 1] = 23; p[i + 2] = 20; p[i + 3] = v * 255;
    if (v > 0.3) { const k = i / 4, cx = k % w, cy = (k / w) | 0; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
  }
  x.putImageData(d, 0, 0);
  return x1 > x0 && y1 > y0 ? { c, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null;
}

// Adornos a los dos lados del texto. Cada uno se dibuja en unidades de media cara de la virola, con x hacia afuera del texto.
const hoja = (x, y, giro, largo) => {
  g.save(); g.translate(x, y); g.rotate(giro);
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(largo * 0.5, -largo * 0.36, largo, 0); g.quadraticCurveTo(largo * 0.5, largo * 0.36, 0, 0); g.fill();
  g.restore();
};
const corazon = (t) => { g.beginPath(); g.moveTo(0, t); g.bezierCurveTo(-t * 1.7, -t * 0.1, -t * 0.8, -t * 1.3, 0, -t * 0.45); g.bezierCurveTo(t * 0.8, -t * 1.3, t * 1.7, -t * 0.1, 0, t); g.fill(); };
const estrella = (t) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? t * 0.42 : t; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); };
const flor = (t) => {
  g.lineWidth = 0.055;
  for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * Math.PI * 0.4); g.beginPath(); g.ellipse(0, -t * 0.62, t * 0.32, t * 0.42, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, -t * 0.25); g.lineTo(0, -t * 0.6); g.stroke(); g.restore(); }
  g.beginPath(); g.arc(0, 0, t * 0.2, 0, 7); g.fill();
};
function adornar(cual, ang, desde) {
  const u = ANCHO / 2;
  // en(d): se para a d unidades del texto, siguiendo la curva
  const en = (lado, d, fn) => parar(ang, lado * (desde + d * u), 'texto', () => { g.scale(lado * u, u); fn(); });
  g.fillStyle = g.strokeStyle = TINTA; g.lineCap = 'round';
  for (const lado of [-1, 1]) {
    if (cual === 'laureles') for (let i = 0; i < 7; i++) en(lado, i * 0.36, () => {
      const t = 0.62 - i * 0.035;
      g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.02, 0); g.lineTo(0.38, 0); g.stroke();
      hoja(0.05, -0.02, -0.75, t); hoja(0.05, 0.02, 0.75, t);
      if (i === 6) hoja(0.3, 0, 0, 0.5);
    });
    if (cual === 'flores') {
      en(lado, 0.45, () => flor(0.6));
      for (const [d, t] of [[1.15, 0.6], [1.55, 0.5], [1.9, 0.4]]) en(lado, d, () => {
        g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.15, 0); g.lineTo(0.35, 0); g.stroke();
        hoja(0, 0, -0.7, t); hoja(0.1, 0, 0.7, t);
      });
    }
    if (cual === 'corazones') [0.4, 0.28, 0.18].forEach((t, i) => en(lado, 0.3 + i * 0.85, () => corazon(t)));
    if (cual === 'estrellas') [0.42, 0.3, 0.2].forEach((t, i) => en(lado, 0.3 + i * 0.85, () => estrella(t)));
  }
}

let procesado = null;
const procesar = () => { procesado = logo ? aGrabado(logo) : null; };

function escribir(texto, ang, tam, quien) {
  const [agrandar, apoyo] = AJUSTE[D.letra] || [1, 0.34];
  tam *= agrandar;
  const poner = () => { g.font = LETRAS[D.letra].replace('{}', tam); };
  poner();
  const largo = () => g.measureText(texto).width;
  const tope = modelo().termo ? LADO * 0.86 : quien === 'texto2' ? MEDIO * Math.PI * 0.8 : MEDIO * Math.PI * 1.7;
  if (largo() > tope) { tam *= tope / largo(); poner(); }
  const total = largo();
  g.fillStyle = TINTA; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  [...texto].reduce((antes, l) => {
    const centro = g.measureText(antes + l).width - g.measureText(l).width / 2 - total / 2;
    parar(ang, centro, quien, () => g.fillText(l, 0, tam * apoyo)); // centra la letra en la cara
    return antes + l;
  }, '');
  return total / 2;
}
function dibujar() {
  medidas();
  g.clearRect(0, 0, LADO, LADO);
  const texto = D.texto.trim(), texto2 = D.texto2.trim(), tam = ANCHO * 0.6 * D.tamTexto / 100;
  const mitad = texto ? escribir(texto, D.angTexto, tam, 'texto') : 0;
  if (D.adorno) adornar(D.adorno, D.angTexto, mitad + 0.13 * MEDIO);
  if (texto2) escribir(texto2, 180, tam * 0.72, 'texto2');
  if (procesado) {
    const q = procesado, termo = modelo().termo;
    // entra a lo alto de la cara; si es muy ancho se limita para que no se salga de la curva
    let alto = ANCHO * (termo ? 1.6 : 0.8) * D.tamLogo / 100, ancho = alto * q.w / q.h;
    const tope = termo ? LADO * 0.8 : MEDIO; if (ancho > tope) { alto *= tope / ancho; ancho = tope; }
    if (texto2 && !termo && Math.abs(D.angLogo - 180) < 45) {
      // con texto abajo no entra: va uno a cada lado, derecho
      const k = Math.min(ANCHO * 0.8 / q.w, ANCHO * 1.3 / q.h) * Math.min(1.15, D.tamLogo / 100), w = q.w * k, h = q.h * k;
      for (const l of [-1, 1]) g.drawImage(q.c, q.x, q.y, q.w, q.h, LADO / 2 + l * MEDIO - w / 2, LADO / 2 - h / 2, w, h);
    } else {
    // se dibuja en tiras para que siga la curva
    const tiras = Math.max(1, Math.min(160, Math.round(ancho / 5)));
    for (let i = 0; i < tiras; i++) parar(D.angLogo, ((i + 0.5) / tiras - 0.5) * ancho, 'logo', () => {
      const t = ancho / tiras + 1.2;
      g.drawImage(q.c, q.x + q.w * i / tiras, q.y, q.w / tiras, q.h, -t / 2, -alto / 2, t, alto);
    });
    }
  }
  if (render) { textura.needsUpdate = true; pedir(); } else mostrarPlano();
}

// Si el teléfono no puede mostrar el 3D: la virola (o el frente del termo) en una imagen fija
const plano = Object.assign(document.createElement('canvas'), { width: 640, height: 640 });
function mostrarPlano() {
  const x = plano.getContext('2d'), n = 640;
  x.clearRect(0, 0, n, n);
  const d = x.createLinearGradient(0, 0, n, modelo().termo ? 0 : n);
  for (const [p, c] of [[0, '#a9a49c'], [0.3, '#f4f3f0'], [0.55, '#c3beb6'], [0.8, '#efede9'], [1, '#9b958c']]) d.addColorStop(p, c);
  x.fillStyle = d;
  if (modelo().termo) x.fillRect(0, 0, n, n);
  else {
    x.beginPath(); x.arc(n / 2, n / 2, n / 2 - 1, 0, 7); x.fill();
    x.fillStyle = '#3a1d10'; x.beginPath(); x.arc(n / 2, n / 2, modelo().boca * n / 2, 0, 7); x.fill();
  }
  x.drawImage(lienzo, 0, 0, n, n);
  const p = document.createElement('span');
  p.textContent = 'Este teléfono no puede mostrar el 3D. Así queda el grabado:';
  aviso.className = 'plano'; aviso.hidden = false; aviso.replaceChildren(p, plano);
  document.querySelector('.vistas').hidden = true;
}

// ---- Cámara ----
const QUIETO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const vista = { giro: QUIETO ? 0.25 : -1.3, alto: 0.6, cerca: 0 }, meta = { giro: 0.25, alto: 0.88, cerca: 0 }; // cerca: 0 a 1, acercamiento al grabado del termo
let solo = false, tocando = null, pendiente = 0, antes = 0;
function encuadrar(ancho, alto) {
  camara.aspect = ancho / alto;
  camara.updateProjectionMatrix();
}
function ubicar(zoom = 1) {
  const angosto = Math.max(1, 0.86 / camara.aspect), chico = !grabando && escena.clientHeight < 520, d = (modelo().termo ? 10.6 - 5.2 * vista.cerca : 6.3) * (modelo().termo ? 1 : angosto) * zoom * (chico ? 1.14 : 1);
  const centro = -0.98 + (chico ? 0.14 : 0) + 0.45 * Math.max(0, vista.alto - 0.9) + (modelo().termo ? (0.85 - (chico ? 0.2 : 0)) * (1 - vista.cerca) + 0.75 * vista.cerca : 0);
  camara.position.set(0, centro + Math.sin(vista.alto) * d, Math.cos(vista.alto) * d);
  camara.lookAt(0, centro, 0);
  if (mate) mate.rotation.y = vista.giro;
}
function cuadro(ahora) {
  pendiente = 0;
  if (grabando) return;
  const dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
  if (solo && !tocando) meta.giro += dt * 0.7;
  const k = QUIETO ? 1 : 1 - Math.exp(-dt * 9);
  vista.giro += (meta.giro - vista.giro) * k; vista.alto += (meta.alto - vista.alto) * k; vista.cerca += (meta.cerca - vista.cerca) * k;
  ubicar(); render.render(mundo, camara);
  if (solo || Math.abs(meta.giro - vista.giro) + Math.abs(meta.alto - vista.alto) + Math.abs(meta.cerca - vista.cerca) > 0.0005) pedir();
}
function verTitulo() { document.querySelector('header').style.opacity = meta.cerca ? 0 : 1; } // el termo de cerca lo tapa
function pedir() { if (render && !pendiente && !grabando) pendiente = requestAnimationFrame(cuadro); }
function medir() {
  if (grabando || !render) return;
  const { clientWidth: w, clientHeight: h } = escena;
  if (!w || !h) return;
  render.setPixelRatio(Math.min(devicePixelRatio, 2)); render.setSize(w, h, false);
  encuadrar(w, h); ubicar(); render.render(mundo, camara);
}
new ResizeObserver(medir).observe(escena);

if (render) {
lona.addEventListener('pointerdown', (e) => { tocando = { x: e.clientX, y: e.clientY }; lona.setPointerCapture(e.pointerId); });
lona.addEventListener('pointermove', (e) => {
  if (!tocando) return;
  meta.giro += (e.clientX - tocando.x) * 0.009;
  meta.alto = Math.min(1.5, Math.max(0.12, meta.alto + (e.clientY - tocando.y) * 0.007));
  tocando = { x: e.clientX, y: e.clientY }; pedir();
});
for (const t of ['pointerup', 'pointercancel']) lona.addEventListener(t, () => { tocando = null; });
// Si el teléfono corta el 3D por falta de memoria, se muestra la imagen fija
lona.addEventListener('webglcontextlost', (e) => { e.preventDefault(); mostrarPlano(); });
lona.addEventListener('webglcontextrestored', () => { aviso.hidden = true; document.querySelector('.vistas').hidden = false; dibujar(); });
}
const girarSolo = (si) => { solo = si; meta.cerca = 0; verTitulo(); $('girar').setAttribute('aria-pressed', si); $('girar').textContent = si ? 'Frenar' : 'Girar solo'; pedir(); };
$('girar').addEventListener('click', () => girarSolo(!solo));
$('arriba').addEventListener('click', () => {
  girarSolo(false);
  meta.giro = Math.round(vista.giro / (2 * Math.PI)) * 2 * Math.PI; meta.alto = modelo().termo ? 0.06 : 1.45; meta.cerca = modelo().termo ? 1 : 0; verTitulo(); pedir();
});

const armarSiHay = () => { if (render) armar(); };
const cargarImagen = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// ---- Link para el cliente ----
// El diseño viaja entero dentro del link; no se guarda en ningún lado.
const F = window.fflate;
const a64 = (b) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const LISTAS = { letra: Object.keys(LETRAS), adorno: ADORNOS, modelo: Object.keys(MODELOS) };
const ORDEN = ['modelo', 'texto', 'texto2', 'letra', 'adorno', 'tamTexto', 'angTexto', 'tamLogo', 'angLogo'];
// El logo va chico y en 4 tonos: alcanza para reconstruir bordes limpios
function achicarLogo(max) {
  const q = procesado, k = Math.min(1, max / Math.max(q.w, q.h)), w = Math.max(1, Math.round(q.w * k)), h = Math.max(1, Math.round(q.h * k));
  let c = q.c, sx = q.x, sy = q.y, sw = q.w, sh = q.h;
  while (sw > w * 2) { // de a mitades, para que no se pierdan líneas finas
    const m = Object.assign(document.createElement('canvas'), { width: Math.ceil(sw / 2), height: Math.ceil(sh / 2) });
    m.getContext('2d').drawImage(c, sx, sy, sw, sh, 0, 0, m.width, m.height); c = m; sx = sy = 0; sw = m.width; sh = m.height;
  }
  const f = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = f.getContext('2d');
  x.drawImage(c, sx, sy, sw, sh, 0, 0, w, h);
  const p = x.getImageData(0, 0, w, h).data, b = new Uint8Array(2 + Math.ceil(w * h / 4)); b[0] = w; b[1] = h;
  for (let i = 0; i < w * h; i++) b[2 + (i >> 2)] |= Math.round(p[i * 4 + 3] / 85) << (i % 4 * 2);
  return b;
}
function empaquetar(max) {
  const j = new TextEncoder().encode(JSON.stringify(ORDEN.map((c) => (LISTAS[c] ? LISTAS[c].indexOf(D[c]) : D[c]))));
  const l = procesado ? achicarLogo(max) : new Uint8Array(0), b = new Uint8Array(2 + j.length + l.length);
  b[0] = j.length >> 8; b[1] = j.length & 255; b.set(j, 2); b.set(l, 2 + j.length);
  return a64(F.deflateSync(b, { level: 9, mem: 9 }));
}
function hacerLink() {
  let s = ''; for (const max of [200, 160, 130, 100]) { s = empaquetar(max); if (s.length < 1900 || !procesado) break; }
  return SITIO + '#' + s;
}
function abrirLink(s) {
  const b = F.inflateSync(de64(s)), n = b[0] << 8 | b[1], v = JSON.parse(new TextDecoder().decode(b.subarray(2, 2 + n)));
  ORDEN.forEach((c, i) => {
    if (LISTAS[c]) { if (LISTAS[c][v[i]] !== undefined) D[c] = LISTAS[c][v[i]]; }
    else if (typeof D[c] === 'number') D[c] = Math.min(360, Math.max(-180, Number(v[i]) || 0));
    else D[c] = String(v[i] ?? '').slice(0, 40);
  });
  const l = b.subarray(2 + n); if (l.length < 3) return;
  const w = l[0], h = l[1], c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), d = x.createImageData(w, h);
  for (let i = 0; i < w * h; i++) d.data[i * 4 + 3] = (l[2 + (i >> 2)] >> (i % 4 * 2) & 3) * 85;
  x.putImageData(d, 0, 0);
  // agrandar suave y volver a marcar el borde
  const W = w * 5, H = h * 5, G = Object.assign(document.createElement('canvas'), { width: W, height: H }), y = G.getContext('2d');
  y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, W, H);
  const e = y.getImageData(0, 0, W, H), p = e.data;
  for (let i = 0; i < p.length; i += 4) { p[i + 3] = Math.min(255, Math.max(0, (p[i + 3] - 115) * 5 + 128)); p[i] = 29; p[i + 1] = 23; p[i + 2] = 20; }
  y.putImageData(e, 0, 0);
  procesado = { c: G, x: 0, y: 0, w: W, h: H };
}
const esperarLetras = () => document.fonts.load(LETRAS[D.letra].replace('{}', 40), 'aá').catch(() => {});

// Botones con cada letra, escritos con lo que se va a grabar. La elegida queda en el campo oculto "letra".
function armarLetras() {
  const caja = $('letras');
  const marcar = () => {
    const t = D.texto.trim() || 'Tu nombre';
    for (const b of caja.children) { b.setAttribute('aria-pressed', b.value === D.letra); b.firstChild.textContent = t; }
  };
  OFRECIDAS.forEach(([id, nombre], i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', value: id });
    const muestra = document.createElement('span'), pie = document.createElement('small');
    muestra.style.font = LETRAS[id].replace('{}', Math.round(26 * (AJUSTE[id]?.[0] || 1)));
    pie.textContent = `${i + 1}. ${nombre}`;
    b.append(muestra, pie);
    b.addEventListener('click', () => { $('letra').value = id; $('letra').dispatchEvent(new Event('input')); });
    caja.append(b);
  });
  return marcar;
}
const numeroLetra = () => { const i = OFRECIDAS.findIndex(([id]) => id === D.letra); return i < 0 ? '' : `letra ${i + 1} (${OFRECIDAS[i][1]})`; };

if (EDITOR) {
// ---- Guardar foto y video ----
const FW = 1080, FH = 1350;
const pieza = Object.assign(document.createElement('canvas'), { width: FW, height: FH }), pg = pieza.getContext('2d');
const marca = new Image(); marca.src = 'logo.png';
function componer() {
  render.render(mundo, camara);
  pg.drawImage(lona, 0, 0, FW, FH);
  if (marca.naturalWidth) { const w = 210, h = w * marca.naturalHeight / marca.naturalWidth; pg.drawImage(marca, modelo().termo ? 44 : (FW - w) / 2, 44, w, h); }
  pg.fillStyle = '#66503f'; pg.font = '500 28px "DM Sans",sans-serif'; pg.textAlign = 'center';
  pg.fillText('Imagen de referencia', FW / 2, FH - 44);
}
const enPieza = () => { grabando = true; render.setPixelRatio(1); render.setSize(FW, FH, false); encuadrar(FW, FH); };
const salir = () => { grabando = false; medir(); pedir(); };
const nombreArchivo = (ext) => 'grabado-' + ($('texto').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mate') + '.' + ext;
const decir = (t) => { $('estado').textContent = t; };
const guardador = window.claude?.use ? window.claude.use('downloads') : Promise.resolve(null);
async function guardar(blob, ext, listo) {
  if (!window.claude?.use) { // fuera de Claude: compartir desde el teléfono o descargar
    const f = new File([blob], nombreArchivo(ext), { type: blob.type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: f.name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); decir(listo); return true;
  }
  const d = await guardador.catch(() => null);
  if (!d) { decir('Desde acá no se puede guardar. Hacé una captura de pantalla.'); return false; }
  try { await d.save({ filename: nombreArchivo(ext), data: blob }); decir(listo); return true; }
  catch (e) {
    decir(e.code === 'declined' ? 'No se guardó.' : e.code === 'host_unavailable' ? 'La app no deja guardar. Abrí este link en el navegador.' : 'No se pudo guardar. Probá de nuevo en un ratito.');
    return false;
  }
}
$('foto').addEventListener('click', () => {
  if (grabando) return;
  const v = { ...vista };
  enPieza(); ubicar(1.12); componer(); Object.assign(vista, v); salir();
  pieza.toBlob((b) => guardar(b, 'jpg', 'Foto guardada.'), 'image/jpeg', 0.92);
});

const TIPO = window.MediaRecorder && pieza.captureStream ? ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) : null;
const EXT = TIPO?.includes('mp4') ? 'mp4' : 'webm';
let ultimo = null;
if (!render) $('foto').hidden = true;
if (!TIPO || !render) $('video').hidden = true;
$('video').addEventListener('click', async () => {
  if (grabando) return;
  const v = { ...vista }, DURA = 7000;
  $('video').disabled = $('foto').disabled = true; $('bajarVideo').hidden = true;
  enPieza();
  const partes = [], cinta = pieza.captureStream(30);
  let falla = false;
  try {
    const r = new MediaRecorder(cinta, { mimeType: TIPO, videoBitsPerSecond: 8e6 });
    r.ondataavailable = (e) => e.data.size && partes.push(e.data);
    r.onerror = () => { falla = true; };
    const fin = new Promise((ok) => { r.onstop = ok; });
    const paso = (t) => {
      // arranca y termina mirando el grabado; en el medio da la vuelta y baja
      const s = t * t * (3 - 2 * t);
      vista.giro = s * 2 * Math.PI; vista.alto = modelo().termo ? 0.08 + 0.2 * Math.sin(Math.PI * s) ** 2 : 1.12 - 0.72 * Math.sin(Math.PI * s) ** 2;
      vista.cerca = 0;
      ubicar(modelo().termo ? 0.98 : 1.12); componer();
    };
    paso(0); r.start();
    await new Promise((ok) => {
      const t0 = performance.now();
      const tic = (a) => {
        const t = Math.min(1, Math.max(0, (a - t0) / DURA));
        paso(t); decir('Grabando el video… ' + Math.round(t * 100) + ' %');
        if (t < 1 && !falla) requestAnimationFrame(tic); else ok();
      };
      requestAnimationFrame(tic);
    });
    if (r.state !== 'inactive') r.stop();
    await fin;
  } catch { falla = true; }
  cinta.getTracks().forEach((t) => t.stop());
  Object.assign(vista, v); salir();
  $('video').disabled = $('foto').disabled = false;
  if (falla || !partes.length) { decir('No se pudo grabar el video en este dispositivo. Usá la foto.'); return; }
  ultimo = new Blob(partes, { type: TIPO.split(';')[0] });
  $('bajarVideo').hidden = false;
  decir(EXT === 'mp4' ? 'El video está listo. Tocá "Descargar el video".' : 'El video está listo, pero este navegador lo hace en un formato que WhatsApp puede no aceptar. Para mandarlo, probá desde Chrome o el celular.');
});
$('bajarVideo').addEventListener('click', () => ultimo && guardar(ultimo, EXT, 'Video guardado.'));

// ---- Controles ----
const recordar = () => {
  try { localStorage.setItem(CLAVE, JSON.stringify({ campos: CAMPOS.map((c) => (c === 'invertir' ? $(c).checked : $(c).value)), conLogo, logo: logoGuardado })); } catch {}
};
const leer = () => { for (const c of CAMPOS) if (c in D) D[c] = typeof D[c] === 'number' ? +$(c).value : $(c).value; };
const rotulos = () => {
  const t = modelo().termo;
  $('producto').textContent = modelo().nombre;
  $('rotuloTexto').textContent = $('rotuloLogo').textContent = t ? 'Más arriba o más abajo' : 'Lugar en la virola';
  $('rotuloTexto2').textContent = t ? 'Segundo texto' : 'Texto en la parte de abajo';
};
const marcarLetras = armarLetras();
const cambiarModelo = () => { armarSiHay(); rotulos(); girarSolo(false); meta.giro = Math.round(vista.giro / (2 * Math.PI)) * 2 * Math.PI + 0.25; meta.alto = modelo().termo ? 0.2 : 0.88; };
for (const c of CAMPOS) $(c).addEventListener('input', () => {
  leer(); $('linkCaja').hidden = true;
  if (c === 'fuerza' || c === 'invertir') procesar();
  if (c === 'modelo') cambiarModelo();
  marcarLetras(); dibujar(); recordar();
  if (c === 'letra') esperarLetras().then(dibujar);
});
const EJEMPLOS = [
  ['Nombre y laureles', { texto: 'Luis', letra: 'serif', tamTexto: 100, adorno: 'laureles' }],
  ['Nombre y flores', { texto: 'Martina', letra: 'elegante', tamTexto: 100, adorno: 'flores' }],
  ['Para los dos', { texto: 'Ana y Tomás', letra: 'manuscrita', tamTexto: 90, adorno: 'corazones' }],
  ['Familia', { texto: 'Familia Gómez', letra: 'cartel', tamTexto: 95, adorno: 'estrellas' }],
];
for (const [nombre, v] of EJEMPLOS) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: nombre });
  b.addEventListener('click', () => { for (const c in v) $(c).value = v[c]; $('angTexto').value = 0; $('texto2').value = ''; leer(); marcarLetras(); dibujar(); recordar(); esperarLetras().then(dibujar); });
  $('ejemplos').append(b);
}
function ponerLogo(img) {
  const k = Math.min(1, 900 / Math.max(img.naturalWidth || 900, img.naturalHeight || 900));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round((img.naturalWidth || 900) * k), height: Math.round((img.naturalHeight || 900) * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  logo = c; conLogo = true; $('quitar').hidden = false; procesar();
}
$('archivo').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    ponerLogo(await cargarImagen(url));
    $('fuerza').value = 50; $('invertir').checked = false; procesar();
    logoGuardado = logo.toDataURL('image/png');
    $('notaLogo').textContent = procesado ? 'Si faltan partes o aparece fondo, mové "Cuánto se marca".' : 'No encuentro el dibujo. Probá subir "Cuánto se marca" o tocar "Invertir".';
    dibujar(); recordar();
  } catch { $('notaLogo').textContent = 'No pude abrir esa imagen. Probá con un JPG o PNG.'; }
  URL.revokeObjectURL(url); e.target.value = '';
});
$('quitar').addEventListener('click', () => {
  conLogo = false; logo = null; procesado = null; logoGuardado = ''; $('quitar').hidden = true;
  $('notaLogo').textContent = 'Sin logo. Cargá uno cuando quieras.'; dibujar(); recordar();
});


// ---- Copiar link y ver como el cliente ----
$('copiar').addEventListener('click', async () => {
  const l = hacerLink(); $('link').value = l; $('linkCaja').hidden = false;
  let ok = false; try { await navigator.clipboard.writeText(l); ok = true; } catch {}
  $('linkNota').textContent = (ok ? 'Link copiado. Pegalo en WhatsApp.' : 'Mantené apretado el link para copiarlo.') + (PUBLICADA ? '' : ' Todavía no abre: falta publicar la página del cliente.');
});
$('link').addEventListener('focus', () => $('link').select());

(async () => {
  let g0 = null;
  try { g0 = JSON.parse(localStorage.getItem(CLAVE)); } catch {}
  if (g0?.campos) CAMPOS.forEach((c, i) => { if (g0.campos[i] === undefined) return; if (c === 'invertir') $(c).checked = g0.campos[i]; else $(c).value = g0.campos[i]; });
  leer(); rotulos(); marcarLetras();
  await esperarLetras();
  try {
    if (g0 && !g0.conLogo) { conLogo = false; $('quitar').hidden = true; $('notaLogo').textContent = 'Sin logo. Cargá uno cuando quieras.'; }
    else if (g0?.logo) { ponerLogo(await cargarImagen(g0.logo)); logoGuardado = g0.logo; $('notaLogo').textContent = 'Está puesta la última imagen que cargaste.'; }
    else ponerLogo(await cargarImagen('ejemplo-logo.png'));
  } catch {}
  aviso.hidden = true; armarSiHay(); if (modelo().termo) meta.alto = 0.2; dibujar(); medir();
})();
} else if (PUBLICO) {
  // ---- Probador que usa cualquiera desde el catálogo ----
  // Solo lo básico. Manda por WhatsApp lo elegido, con el link para verlo igual acá.
  const SUYOS = ['modelo', 'texto', 'letra', 'adorno'], MIO = 'probador-publico-1';
  const marcarLetras = armarLetras();
  const pedido = () => {
    const t = D.texto.trim(), adorno = D.adorno && $('adorno').selectedOptions[0].textContent.toLowerCase();
    const que = [`${modelo().nombre}`, t && `que diga "${t}"`, t && numeroLetra(), adorno && `con ${adorno}`].filter(Boolean).join(', ');
    return `¡Hola! Armé este grabado en el catálogo: ${que}.\n\nSe ve acá: ${hacerLink()}\n\n¿Me lo pueden hacer?`;
  };
  const refrescar = () => {
    marcarLetras(); $('producto').textContent = modelo().nombre;
    $('pedir').href = 'https://wa.me/5492613005553?text=' + encodeURIComponent(pedido());
    dibujar();
  };
  for (const c of SUYOS) $(c).addEventListener('input', () => {
    D[c] = $(c).value;
    if (c === 'modelo') { armarSiHay(); girarSolo(false); meta.alto = modelo().termo ? 0.2 : 1.05; }
    refrescar();
    if (c === 'letra') esperarLetras().then(dibujar);
    try { localStorage.setItem(MIO, JSON.stringify(Object.fromEntries(SUYOS.map((k) => [k, D[k]])))); } catch {}
  });
  (async () => {
    let g0 = {};
    try { g0 = JSON.parse(localStorage.getItem(MIO)) || {}; } catch {}
    // Desde la ficha de un producto llega con el modelo y la frase puestos
    const q = new URLSearchParams(location.search);
    if (q.has('modelo')) g0.modelo = q.get('modelo');
    if (q.get('texto')) g0.texto = q.get('texto');
    const vale = { modelo: MODELOS, letra: LETRAS };
    for (const c of SUYOS) {
      const v = g0[c];
      if (typeof v === 'string' && (vale[c] ? Object.hasOwn(vale[c], v) : c !== 'adorno' || ADORNOS.includes(v))) $(c).value = v.slice(0, 40);
      D[c] = $(c).value;
    }
    await esperarLetras();
    aviso.hidden = true; armarSiHay(); meta.alto = modelo().termo ? 0.2 : 1.05; meta.giro = modelo().termo ? 0.25 : 0; refrescar(); medir();
  })();
} else {
  // ---- Página del cliente ----
  const mostrar = async () => {
    procesado = null;
    try { abrirLink(location.hash.slice(1)); } catch {
      aviso.textContent = 'Este link no trae ningún diseño. Pedinos el tuyo por WhatsApp.'; document.querySelector('.vistas').hidden = true; return;
    }
    $('producto').textContent = modelo().nombre;
    if (modelo().termo) $('titulo').textContent = 'Así quedaría tu termo';
    await esperarLetras();
    aviso.hidden = true; armarSiHay(); meta.alto = modelo().termo ? 0.2 : 0.95; meta.giro = modelo().termo ? 0.25 : 0; dibujar(); medir();
  };
  addEventListener('hashchange', mostrar);
  mostrar();
}
}
