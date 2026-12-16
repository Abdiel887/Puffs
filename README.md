# Puffs — frontend 0.3

Proyecto React + TypeScript + Vite. El Home utiliza un video de fondo a pantalla completa, menú superpuesto y controles de pausa. No hay textos de maqueta en la interfaz.

## Ejecutar

Requiere Node.js 20.19+ (recomendado 22 LTS).

```sh
npm install
npm run dev
```

Abrir http://localhost:5173. Para compilar: `npm run build`.

## Multimedia

`public/media/hero.mp4` conserva el video optimizado anterior y sus marcas originales. `hero-poster.webp` es su imagen de respaldo. En escritorio se conserva el encuadre `object-fit: cover` original. En pantallas móviles verticales de hasta 720 px, el hero conserva su altura completa y el video se centra en una zona de altura `min(72%, 112vw)` para reducir el recorte lateral. Un fondo oscuro degradado y una transición suave en los bordes verticales integran el espacio restante. La variable `--mobile-video-height` en `src/styles/global.css` permite ajustar este encuadre. Sigue siendo posible cierto recorte lateral por la relación de aspecto horizontal. No se han editado ni eliminado las marcas incrustadas. Para un encuadre vertical completo, utilizar una exportación 9:16 autorizada y actualizar ambos archivos. Se conserva la advertencia sobre nicotina en el pie.

## Pendiente

No se conectaron Firebase, D1 ni R2. El menú contiene únicamente rutas existentes. No se incluye funcionalidad de venta ni panel administrativo. La interfaz respeta la preferencia de movimiento reducido.

## Pruebas desde un teléfono (red local)

Conecta ambos dispositivos a la misma red Wi-Fi. Ejecuta `npm run dev -- --host 0.0.0.0` y abre en el teléfono la dirección Network que muestra Vite. Permite acceso en redes privadas en el firewall si es necesario. No es necesario abrir puertos del router.

## Despliegue de pruebas: Cloudflare Pages + GitHub

Para un frontend Vite, el repositorio debe contener package.json, src y public en la raíz. Utiliza un repositorio privado y conserva .gitignore. Ejecuta `npm install` y `npm run build` localmente; versiona package-lock.json generado por npm.

Configuración de Pages: React (Vite), comando `npm run build`, directorio de salida `dist`, raíz del repositorio (vacío), rama de producción `main`. El archivo .node-version fija la versión de Node. No requiere R2, D1, Firebase ni Workers Paid para servir archivos estáticos.

Para pruebas internas, mantén una versión neutra en producción y utiliza una rama de desarrollo con una política de Cloudflare Access habilitada ANTES de publicar contenido de prueba en esa rama. No publiques material de vapeo con fines promocionales sin verificar la normativa y los permisos aplicables. Un repositorio privado no vuelve privado el sitio y noindex no controla el acceso. La política de previews no protege el dominio de producción por defecto. Comprueba el acceso desde una ventana privada.

Documentación oficial:
- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://developers.cloudflare.com/pages/configuration/preview-deployments/
- https://developers.cloudflare.com/pages/configuration/build-configuration/
- https://developers.cloudflare.com/pages/configuration/build-image/

El proyecto no fue desplegado ni compilado en esta entrega: la instalación de dependencias y la conexión al repositorio deben hacerse en el entorno del propietario.
