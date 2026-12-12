# FUNERARIA MARTÍNEZ — Sistema de Gestión de Abastecimiento y Flota

Versión empresarial local para controlar abastecimientos, kilometraje, consumo, gastos, vehículos y conductores.

## Arquitectura

- Frontend: HTML + CSS + JavaScript.
- Backend: Node.js + Express.
- Almacenamiento: archivos JSON locales en `backend/src/data/`.
- Autenticación: JWT + bcryptjs.
- **Sin PostgreSQL.**
- **Sin Firebase.**
- **Sin conexión a una base de datos externa.**

## Funciones principales

- Login y control de acceso.
- Vehículos con **uno o varios combustibles autorizados**.
- Conductores.
- Registro, edición y eliminación de abastecimientos.
- Precios de referencia por combustible.
- Importación y exportación de Excel.
- Dashboard con gráficos basados en los valores reales registrados.
- Historial de kilometraje.
- Reportes diarios y mensuales.
- Análisis individual por vehículo.

## Cálculo de kilometraje y consumo

El sistema **no usa el kilometraje acumulado del odómetro como recorrido**.

Para cada vehículo se ordenan los abastecimientos por fecha y hora:

`Recorrido = KM actual - KM anterior del mismo vehículo`

Después:

`KM/galón = Recorrido / Galones`

`Galones/KM = Galones / Recorrido`

`Importe = Galones × Precio por galón`

`Costo/KM = Importe / Recorrido`

`KM/día = Recorrido / días transcurridos desde el abastecimiento anterior`

El primer abastecimiento de un vehículo queda como:

- KM anterior: —
- Recorrido: 0 / Sin recorrido
- Consumo: Sin dato
- Galones/KM: Sin dato
- Costo/KM: Sin dato

Esto evita el error de considerar, por ejemplo, un odómetro de 40 000 KM como si fueran 40 000 KM recorridos en un solo período.

Si se agrega, edita o elimina un registro, el sistema recalcula automáticamente la cadena de kilometraje del vehículo para mantener los valores consistentes.

## Combustibles por vehículo

Cada vehículo puede tener uno o varios combustibles autorizados. Por ejemplo:

- ABC-123 → Diesel
- XYZ-456 → G. Regular + G. Premium
- FMT-789 → GLP + GNV

El formulario de abastecimiento solo permite seleccionar los combustibles autorizados para el vehículo.

## Precios iniciales

- Diesel: S/ 24.55 por galón
- G. Regular: S/ 20.45 por galón
- G. Premium: S/ 21.95 por galón
- GLP: S/ 6.25 por galón
- GNV: S/ 1.75 por galón

Se pueden modificar desde Configuración.

## Instalación

1. Instala Node.js LTS.
2. Abre la carpeta `backend` en una terminal.
3. Ejecuta:

```bash
npm install
npm start
```

4. Abre:

`http://localhost:3000`

No ejecutes `npm install` dentro de `frontend`; el frontend es servido directamente por Express.

## Credenciales iniciales

Usuario: `admin`

Contraseña: `Martinez2026`

Estas credenciales no se muestran dentro de la interfaz.

## Datos locales

Los archivos operativos están en:

`backend/src/data/`

- `usuarios.json`
- `vehiculos.json`
- `conductores.json`
- `combustibles.json`
- `abastecimientos.json`

La carpeta inicia sin vehículos, conductores ni abastecimientos para que puedas registrar tus propios datos.
