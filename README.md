# Catálogo web de La Parecita Mates

https://laparecitamates.github.io

- Precios y stock salen de la pestaña Stock de la planilla.
- Fotos, textos y secciones se cambian en `datos.js`; las fotos van en `fotos/`, en JPG de unos 800 px de ancho y menos de 250 KB.
- `fotos/recortes/` tiene el producto sin fondo, para las tarjetas (WebP de 640 × 800, mismo nombre que la foto). Si uno no tiene recorte, sacá `recorte: true` en `datos.js` y se ve la foto común.
- Las cuatro fotos de la portada son aparte: `fotos/portada-1.webp` a `portada-4.webp`, de 720 × 576.
- `grabado/` es aparte del catálogo: `probador.html` es el nuestro (con logos, foto y video) y copia un link; `index.html` es lo que ve el cliente con ese link; `probar.html` es el que usa cualquiera desde el catálogo. Las letras están en `grabado/letras/` y son de uso libre (licencia OFL).
- Las preguntas frecuentes están en `index.html`. `data-buscar` suma palabras para que la lupita las encuentre.

Antes de publicar un cambio: `node pruebas/prueba.js`. Usa una planilla falsa y no suma visitas.
