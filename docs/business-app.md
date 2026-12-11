# App de cada negocio en el teléfono

Cuando un cliente instala la app desde la tarjeta de un negocio, en su pantalla de inicio aparece **el logo y el nombre de ese negocio**, no el de Cirix, y al tocarla se abre directo en su tarjeta (visitas) o en sus puntos. Lo pidió Cirix en la reunión del 26 de noviembre de 2026.

## Qué app se instala en cada página

| Página | App que se instala | Abre en |
| --- | --- | --- |
| `/me` (lista de programas) | Cirix | `/me` |
| `/me/cards/<slug>` (visitas) | La del negocio | `/me/cards/<slug>` |
| `/me/points/<slug>` (puntos) | La del negocio | `/me/points/<slug>` |
| `/b/<slug>` (registro) | La del negocio (solo iPhone, con «Agregar a inicio») | — |

Un cliente puede tener instaladas varias: la de Cirix y una por cada negocio.

## Cómo funciona

- `GET /api/app/<slug>/manifest` devuelve el manifest del negocio: nombre, color de la tarjeta como `theme_color`, `id` y `start_url` en su tarjeta, y los íconos. Es público, porque el navegador pide el manifest sin cookies, y solo muestra lo que ya se ve en la página de registro.
- `GET /api/app/<slug>/icon?size=180|192|512[&purpose=maskable]&v=<versión>` dibuja el ícono con `next/og`: el logo sobre el color de la tarjeta o, si no hay logo, las iniciales del nombre. El ícono *maskable* deja el logo dentro del círculo que Android puede recortar. El logo se pasa a PNG con sharp, porque `next/og` no lee WebP.
- La `v` es una huella del nombre, el color y el logo (`iconVersion`). Si el dueño cambia el diseño, cambia la URL y el teléfono pide el ícono nuevo. Con la `v` vigente el ícono se guarda en caché un año.
- Las páginas de tarjeta, puntos y registro agregan con `businessAppMetadata` el manifest, el `apple-touch-icon` y el título para iPhone. El resto de la app sigue con `/manifest.webmanifest`.
- El botón «Instalar app» recuerda en qué página capturó el aviso del navegador (`__cirixInstallPath`) y solo lo ofrece en una página de la misma app (`appKeyForPath`), para no instalar la de Cirix desde la tarjeta de un negocio ni al revés.

## Límites

- **Un logo ancho con texto se ve pequeño** en un ícono cuadrado. Lo ideal es un logo cuadrado o un símbolo. Más adelante se puede agregar un campo «ícono de la app» aparte del logo de la tarjeta.
- **Una app ya instalada no cambia sola de ícono.** Android actualiza el ícono de una app instalada cada cierto tiempo, y el iPhone no lo cambia: hay que quitarla y volver a agregarla.
- **El botón «Instalar app» no muestra instrucciones.** En Android y computador abre la confirmación del navegador, el único paso que una página no puede saltarse; si el navegador no ofrece instalar (por ejemplo, porque ya está instalada), no aparece. En iPhone ninguna página puede instalarse sola ni abrir el menú Compartir de Safari (el que abre una página solo comparte el enlace, sin «Agregar a inicio»), así que el botón muestra una línea con una flecha hacia el botón Compartir del navegador: abajo al centro en Safari 18, dentro de ··· en Safari 26 y arriba a la derecha en Chrome. La X lo oculta hasta que se recarga la página.
