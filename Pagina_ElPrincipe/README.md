# El Príncipe

Tienda web de demostración con React, Express, PostgreSQL y Docker. El catálogo y el carrito son públicos; para enviar un pedido es obligatorio crear una cuenta de cliente o iniciar sesión. El personal debe iniciar sesión para consultar y modificar inventario.

## Ejecutar con Docker

1. Copia `.env.example` como `.env`.
2. Cambia `POSTGRES_PASSWORD`, `SESSION_SECRET` y `ADMIN_PASSWORD` por valores propios. La clave de administrador debe tener al menos 12 caracteres.
3. Desde esta carpeta ejecuta:

   ```sh
   docker compose up --build
   ```

4. Abre `http://localhost:8080`. El acceso de personal usa `ADMIN_EMAIL` y `ADMIN_PASSWORD` del `.env`.

Las sedes Centro, Norte y Sur se inicializan al iniciar la API. No se cargan productos de demostración: importa el catálogo real desde el panel de administración. El inventario y los pedidos se guardan en PostgreSQL.

## Vincular Google

La vinculación es opcional y se inicia desde **Mi cuenta** después de iniciar sesión. En Google Cloud Console crea un cliente OAuth de tipo aplicación web y agrega como URI de redirección autorizada el valor exacto de `GOOGLE_REDIRECT_URI`. Configura `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI` en `.env`, y reinicia la API. Para desarrollo local con Vite, la URI es `http://localhost:5173/api/auth/google/callback`; en producción debe ser HTTPS y usar el dominio público de la tienda.

La cuenta de Google se asocia a la cuenta actual después de verificar la sesión y la respuesta de Google. No se fusionan cuentas automáticamente por tener el mismo correo.

## Desarrollo local

Requiere Node.js 20+ y PostgreSQL con una base y un usuario creados. Configura en `.env` las variables PG* de tu instancia (o `DATABASE_URL`) y ejecuta:

```sh
npm install
npm run dev
```

La aplicación de Vite estará en `http://localhost:5173` y enviará `/api` a Express en el puerto 4000. También están disponibles `npm test` y `npm run build`.

## Funcionalidad

- Catálogo público con búsqueda, filtro por marca, orden por precio y productos identificados por sede, con existencias independientes.
- Carrito público; para generar un pedido se requiere una cuenta de cliente. Si no has iniciado sesión, el panel solicitará registrarte o ingresar antes de continuar.
- Inicio de sesión obligatorio para empleados y panel privado de administración de la tienda.
- Gestión de catálogo para el personal: crear productos asociados a una sede y stock inicial (el mismo código puede repetirse en otras sedes), editar sus datos e imágenes, y controlar si aparecen en el catálogo sin borrar el historial de pedidos.
- CRM de los últimos 200 pedidos: consulta de datos de contacto, productos, sede o dirección de delivery y estado; actualización del estado y cancelación con devolución de las unidades reservadas. Nombre y precio del producto quedan registrados en el pedido como referencia histórica.
- Importación/exportación Excel de inventario por sede. La primera hoja debe tener las columnas `CODIGO`, `UNIDAD_MEDIDA`, `NOMBRE_PRODUCTO`, `COSTO_INC_IGV`, `PRECIO_VENTA` y `STOCK`; `index` es opcional. El panel permite descargar una plantilla con ejemplos y revisar el archivo antes de confirmar.
- Al importar, `CODIGO` identifica el producto dentro de la sede seleccionada; se actualizan o crean sus datos y stock sin modificar otras sedes. Si la celda de costo está vacía, se conserva el costo registrado para ese producto y sede. Se conservan marca, categoría, descripción, imagen y estado. Los productos nuevos usan la marca `El Príncipe` y la categoría `Limpieza`; quedan ocultos hasta que el personal decida publicarlos.
- La pestaña de productos incluye el filtro **Sin imagen**, desde donde el personal puede publicar u ocultar estos productos individualmente.
- Imágenes de producto JPG, PNG o WebP de hasta 5 MB, guardadas en el volumen Docker persistente `product_uploads`.
- Chatbot guiado por botones para consultar productos y sedes, agregar productos al carrito y derivar solicitudes al personal. El historial persiste y el equipo puede responder desde administración; no usa servicios de IA externos ni requiere escribir mensajes.
- Los pedidos de recojo descuentan existencias de la sede elegida; los de delivery descuentan stock de las sedes asociadas a cada producto.

Antes de publicar en producción, configura secretos robustos, TLS y el dominio definitivo. La cuenta inicial de personal se crea solo si `ADMIN_EMAIL` y `ADMIN_PASSWORD` están configurados.
Cuando TLS esté habilitado, establece también `COOKIE_SECURE=true` para proteger la cookie de sesión.

## Asistente de chat

El asistente de la tienda funciona con reglas locales y datos del catálogo. El cliente navega sus opciones mediante botones para consultar productos, marcas, precios, existencias y sedes; agregar productos al carrito; abrir el carrito; o solicitar atención del personal. No hay un campo para escribir mensajes. Las conversaciones se guardan en PostgreSQL y el personal puede responder desde la pestaña **Conversaciones** del panel de administración y marcar solicitudes como atendidas.
