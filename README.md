# Gestor de Inventario - MVP en React Native & Express

Este sistema es un Producto Mínimo Viable (MVP) completo diseñado para la segunda iteración del TPO de Desarrollo de Aplicaciones 1. Combina una interfaz premium e intuitiva desarrollada en **React Native (Expo)**, comunicación por **HTTP JSON** con un **Servidor Backend (Express)**, persistencia de datos local para el soporte Offline, y pruebas unitarias y de interfaz automatizadas con **Jest** y **React Testing Library**.

---

## Estructura del Proyecto

- `backend/`: API REST en Node.js + Express que almacena y sirve los datos persistidos en `backend/db.json` (Base de Datos del Servidor).
- `frontend/`: Aplicación móvil/web en React Native que consume la API del backend.
  - `frontend/assets/integrantes/`: Carpeta con las fotos reales de los integrantes del equipo.
  - `frontend/src/services/dbService.js`: Capa de persistencia local adaptada (SQLite para Android/iOS y AsyncStorage para Web).
  - `frontend/src/utils/inventoryHelpers.js`: Funciones puras de lógica de negocio (validación, filtros, y cálculos).
  - `frontend/src/utils/__tests__/`: Suite de 14 pruebas unitarias de lógica.
  - `frontend/src/__tests__/`: Prueba de interfaz (UI) de `App.js` con React Testing Library.

---

## Características de la Aplicación

1. **CRUD Completo de Productos**: Permite la creación (Alta), lectura (Listado), edición (Modificación) y eliminación (Baja) de stock de productos del inventario de manera fluida.
2. **Conexión a Backend (HTTP / JSON)**: Comunicación directa mediante el protocolo HTTP utilizando datos formateados en JSON para mantener actualizado el servidor.
3. **Persistencia Local (Offline-First / Modo Local Activo)**:
   - En plataformas móviles nativas (Android/iOS), los datos locales se guardan y consultan en una base de datos local **SQLite** (usando `expo-sqlite`).
   - En la plataforma Web, se hace uso de **AsyncStorage**.
   - Si el servidor se apaga o pierde conexión, la app activa el modo local automáticamente, permitiendo continuar operando offline. Al restablecer la conexión, los datos se resincronizan con la API.
4. **Pantalla Acerca De Premium**: Un menú de dos pantallas que incluye la sección CRUD ("Inventario") y la sección **"Acerca de"** (About) que lista a los integrantes con sus nombres completos en mayúsculas, roles asignados y sus respectivas **fotos reales circulares** importadas desde los recursos locales.
5. **Pruebas Automatizadas**:
   - **Pruebas de lógica**: Validaciones, cálculo de valor de stock y filtros de búsqueda.
   - **Pruebas de UI**: Verificación de renderizado de la cabecera del sistema ("GestorStock") y del menú de navegación mediante React Testing Library con servicios mockeados.

---

## Cómo Ejecutar el Proyecto

> [!NOTE]
> Para evitar problemas de permisos de ejecución de scripts de PowerShell en Windows, ejecuta los comandos de NPM anteponiendo `cmd /c` en la terminal (ej: `cmd /c npm start`), o utiliza una consola de CMD estándar.

### Paso 1: Levantar el Backend (Servidor API)
1. Abre una terminal en la carpeta `backend/`.
2. Inicia el servidor:
   ```bash
   cmd /c npm start
   ```
   *El servidor correrá en http://localhost:5000 y creará la base de datos JSON en `db.json`.*

### Paso 2: Iniciar el Frontend (React Native Expo)
1. Abre otra terminal en la carpeta `frontend/`.
2. Inicia la aplicación en modo Web:
   ```bash
   cmd /c npm run web
   ```
   *Esto compilará el bundle web de la app en Metro y lo abrirá en tu navegador en http://localhost:8081.*

---

## Cómo Correr los Tests (Jest & React Testing Library)

Las pruebas validan tanto las funciones unitarias de cálculo y filtrado como el correcto renderizado de los componentes de interfaz.

1. Abre una terminal en la carpeta `frontend/`.
2. Ejecuta los tests:
   ```bash
   cmd /c npm test
   ```
   *Verás pasar las 15 pruebas exitosamente (14 unitarias de lógica y 1 de UI en `App.js`).*
