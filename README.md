# SnapStach

Extensión de Chrome (Manifest V3) para guardar enlaces de compra desde la pestaña actual, organizados por categoría.

> Abre el popup, revisa el título de la página, elige una categoría y guarda el enlace. Tus artículos quedan disponibles incluso después de cerrar o reiniciar el navegador.

## Vista general

| | |
|---|---|
| **Nombre** | SnapStach |
| **Versión** | 1.0.0 |
| **Tipo** | Extensión de Chrome (popup) |
| **Manifest** | V3 |
| **Persistencia** | `chrome.storage.local` |
| **Permisos** | `activeTab`, `storage` |

## Funcionalidades

- **Captura de la pestaña activa**: lee el título y la URL de la pestaña actual al abrir el popup.
- **Vista previa del artículo**: muestra el nombre del item (título de la página) antes de guardarlo, truncado a 50 caracteres.
- **Guardado por categoría**: categorías disponibles: `Books`, `Clothes`, `Shoes`, `Electronics`, `Pets`, `Health`.
- **Lista agrupada por categoría**: los artículos guardados se renderizan en secciones separadas por categoría.
- **Persistencia local**: los datos se guardan en `chrome.storage.local`, por lo que sobreviven al cierre del popup, recargas y reinicios del navegador.
- **Eliminación individual**: cada artículo tiene un botón de borrado permanente (icono desde una fuente local).
- **Manejo de casos límite**:
  - bloquea páginas sin URL web válida (`http/https`);
  - exige seleccionar una categoría antes de guardar;
  - conserva entradas antiguas/malformadas de forma segura (categorías desconocidas se muestran como `Other`; ítems sin título usan la URL).

## Estructura del proyecto

```text
SnapStach/
├── fonts/
│   └── snapstach-icons.woff   # Fuente de iconos local (glyph de borrar)
├── images/
│   └── icon128.png            # Icono de la extensión
├── manifest.json              # Configuración Manifest V3
├── popup.html                 # Estructura del popup
├── popup.css                  # Estilos del popup
├── popup.js                   # Lógica: lectura de pestaña, guardado, render y borrado
├── prompts.md                 # Prompts usados para construir la extensión
└── README.md
```

## Cómo funciona

1. Al abrir el popup, `popup.js` consulta la pestaña activa (`chrome.tabs.query`) y muestra su título como vista previa.
2. El usuario selecciona una categoría y pulsa **Save Item**.
3. La extensión valida que la URL sea `http/https`, construye un objeto con `category`, `url`, `title` (truncado) y `savedAt`, y lo añade al arreglo guardado bajo la clave `snapstachItems` en `chrome.storage.local`.
4. La lista se vuelve a renderizar agrupando los ítems por categoría; cada enlace abre en una pestaña nueva (`target="_blank"`).
5. El botón de borrar elimina el elemento del arreglo en storage y actualiza la vista al instante.

## Modelo de datos

Cada artículo guardado tiene esta forma:

```json
{
  "category": "Electronics",
  "url": "https://example.com/product",
  "title": "Nombre del producto...",
  "savedAt": 1710000000000
}
```

- **Clave de storage:** `snapstachItems`
- **Límite del título:** 50 caracteres (los nombres largos terminan en `...`).

## Instalación (modo desarrollador)

1. Abre Chrome y ve a `chrome://extensions/`.
2. Activa el **Modo de desarrollador** (esquina superior derecha).
3. Haz clic en **Cargar descomprimida**.
4. Selecciona la carpeta del proyecto:

   ```text
   Module4/SnapStach
   ```

5. Fija la extensión en la barra de herramientas y ábrela en cualquier página web.

## Uso

1. Navega a una página de un producto que quieras guardar.
2. Abre el popup de **SnapStach**.
3. Verifica la vista previa del título en "Current item".
4. Elige una categoría.
5. Pulsa **Save Item**.
6. Para eliminar un artículo, usa el botón con icono de papelera junto al enlace.

## Permisos

| Permiso | Para qué se usa |
|---|---|
| `activeTab` | Leer el título y la URL de la pestaña activa cuando el usuario abre el popup. |
| `storage` | Guardar y recuperar la lista de artículos en `chrome.storage.local`. |

## Tecnologías

- HTML5
- CSS3 (sin frameworks)
- JavaScript (vanilla, async/await, Chrome Extensions API)
- Chrome Extension Manifest V3

## Notas de implementación

- El script se carga con `defer` y la UI se inicializa en `DOMContentLoaded`.
- La renderización usa nodos DOM y `textContent` (no se inyectan strings HTML), lo que evita problemas al mostrar títulos de páginas.
- El icono de borrado usa una fuente local (`fonts/snapstach-icons.woff`) para funcionar sin conexión.
- La clave de storage es única (`snapstachItems`) y centraliza todos los artículos.

## Posibles mejoras

- Evitar duplicados (misma URL/categoría).
- Permitir editar categoría o mover un artículo.
- Añadir búsqueda/filtrado dentro del popup.
- Exportar/importar la lista (JSON).
- Sincronizar entre dispositivos con `chrome.storage.sync` (evaluando límites de cuota).
