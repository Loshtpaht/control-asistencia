# Control de asistencia

Registro de permisos personales, llegadas tardías, cambios de turno, olvidos de marcación, incapacidades y otros permisos. Incluye informes en PDF.

La aplicación usa un sitio privado de OpenAI Sites y una base SQLite persistente de Cloudflare D1. La identidad de los visitantes la valida el alojamiento. Los datos de prueba que se inicializan en una base nueva son ficticios.

## Compilar

```sh
npm ci
npm run build
```

La compilación genera el Worker en `dist/server/index.js`. Las migraciones están en `drizzle/`. El repositorio contiene el código fuente y los ejemplos ficticios. La base de datos del sitio se administra en el alojamiento.
