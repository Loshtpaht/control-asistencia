# Control de asistencia

Registro de permisos personales, llegadas tardías, cambios de turno, olvidos de marcación, incapacidades y otros permisos. Incluye informes en PDF.

GitHub Pages sirve la interfaz. El sitio de OpenAI Sites ejecuta la API y guarda los registros en una base D1. El catálogo real se carga en el alojamiento mediante la variable secreta `ASISTENCIA_PERSONAL`. `ASISTENCIA_PUBLICA=1` permite acceso sin cuenta.

## Compilar

```sh
npm ci
npm run build
```

La compilación genera el Worker en `dist/server/index.js`. Las migraciones están en `drizzle/`. El repositorio contiene el código fuente y los ejemplos ficticios. La base de datos del sitio se administra en el alojamiento.

Para generar la interfaz de GitHub Pages, ejecuta `node build-pages.mjs <directorio>` y publica ese directorio en la rama `gh-pages`.

## Google Sheets

En el proyecto de Apps Script vinculado a la hoja de reportes, añade el contenido de [AusenciasWeb.gs](integrations/AusenciasWeb.gs) como un archivo nuevo y ejecuta `instalarSincronizacionAusenciasWeb`. Google solicita autorización la primera vez. El activador consulta las incapacidades de la fecha seleccionada cada minuto y refleja las de las personas del turno en `CONSOLIDADO!B99:B103`. Las entradas manuales tienen prioridad. El script utiliza los encabezados y la distribución del consolidado actual.
