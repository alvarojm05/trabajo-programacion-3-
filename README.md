# 🏥 MediTurnos — Sistema de Turnos Médicos

**TP3 — Programación III | Tecnicatura Superior en Programación**

Aplicación web full-stack para gestionar turnos médicos entre pacientes y profesionales de la salud. Desarrollada con Node.js, Express, PostgreSQL y frontend en HTML/CSS/JS vanilla.

---

## Descripción del sistema

El sistema permite a los pacientes registrarse, iniciar sesión y solicitar turnos con médicos de diferentes especialidades. Los administradores pueden gestionar el listado completo de turnos y médicos. Las rutas de la API están protegidas con JSON Web Tokens (JWT).

**Tablas de la base de datos:**

| Tabla | Descripción |
|-------|-------------|
| `usuarios` | Credenciales y rol de acceso (admin / paciente) |
| `especialidades` | Especialidades médicas disponibles |
| `medicos` | Profesionales de la clínica, vinculados a una especialidad |
| `pacientes` | Datos personales vinculados a un usuario |
| `turnos` | Reservas de turno entre paciente y médico |

---

## Tecnologías utilizadas

- **Node.js v18+** — entorno de ejecución del servidor
- **Express 4.x** — framework HTTP para definir rutas y middlewares
- **PostgreSQL 14+** — base de datos relacional
- **pg (node-postgres)** — cliente para conectar Node con PostgreSQL
- **jsonwebtoken** — generación y verificación de tokens JWT
- **bcryptjs** — hasheo seguro de contraseñas
- **dotenv** — gestión de variables de entorno
- **HTML + CSS + JS vanilla** — frontend sin frameworks adicionales

---

## Estructura del proyecto

```
tp3-turnos-medicos/
├── server.js               # Punto de entrada
├── .env.example            # Variables de entorno de ejemplo
├── package.json
├── database.sql            # Script completo de base de datos
├── db/
│   └── index.js            # Pool de conexión a PostgreSQL
├── controllers/
│   ├── authController.js   # Registro y login
│   ├── turnosController.js # CRUD de turnos
│   └── medicosController.js# CRUD de médicos
├── routes/
│   ├── auth.js             # POST /api/auth/register, /login
│   ├── turnos.js           # CRUD /api/turnos
│   └── medicos.js          # CRUD /api/medicos
├── middleware/
│   └── auth.js             # Verificación JWT + control de rol
└── public/
    ├── index.html
    ├── style.css
    └── app.js
```

---

## Instalación y ejecución local

### 1. Clonar el repositorio

```bash
git clone https://github.com/tu-usuario/tp3-turnos-medicos.git
cd tp3-turnos-medicos
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

Copiar el archivo de ejemplo y completar los valores:

```bash
cp .env.example .env
```

Editar `.env`:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=turnos medicos
DB_USER=postgres
DB_PASSWORD=tu password
JWT_SECRET=una clave secreta larga y segura
JWT EXPIRES IN=8h
```

### 4. Crear la base de datos y ejecutar el script SQL

```bash
# Crear la base de datos
psql -U -c "CREATE DATABASE turnos_medicos;"

# Ejecutar el script (desde la raíz del proyecto)
psql -U -d turnos_medicos -f database.sql
```

### 5. Iniciar el servidor

```bash
npm start
# o en modo desarrollo con auto-reload:
npm run dev
```

Abrir el navegador en: **http://localhost:3000**

---

## Endpoints de la API

### Autenticación (sin JWT)

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/register` | Registrar nuevo usuario/paciente |
| POST | `/api/auth/login` | Iniciar sesión, devuelve JWT |

### Turnos (requieren JWT)

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/turnos` | Listar turnos (propios si paciente, todos si admin) |
| GET | `/api/turnos/:id` | Obtener turno por ID |
| POST | `/api/turnos` | Crear nuevo turno (llama al stored procedure) |
| PUT | `/api/turnos/:id` | Actualizar estado o motivo |
| DELETE | `/api/turnos/:id` | Eliminar turno (solo admin) |

### Médicos (requieren JWT)

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/medicos` | Listar todos los médicos activos |
| GET | `/api/medicos/:id` | Obtener médico por ID |
| POST | `/api/medicos` | Crear médico (solo admin) |
| PUT | `/api/medicos/:id` | Actualizar médico (solo admin) |
| DELETE | `/api/medicos/:id` | Eliminar médico (solo admin) |

---

## Lógica de base de datos

### Procedimiento almacenado: `sp_registrar_turno`

**¿Qué hace?**  
Registra un nuevo turno validando dos condiciones antes de hacer el INSERT:
1. Que el médico no tenga ya un turno en ese mismo día y horario (evita superposición de agenda).
2. Que el paciente no tenga ya un turno pendiente con ese médico ese mismo día.

Si alguna condición falla, lanza un `RAISE EXCEPTION` que el servidor captura y devuelve al cliente como error HTTP 400. Esto encapsula la lógica de negocio en la base de datos, garantizando integridad aunque se acceda desde distintas partes del sistema.

```sql
CALL sp_registrar_turno(id_paciente, id_medico, fecha, hora, motivo);
```

---

### Trigger: `tr_cancelacion_turno`

**¿Qué hace y cuándo se dispara?**  
Se ejecuta automáticamente después de un `UPDATE` en la tabla `turnos`. Si detecta que el campo `estado` cambió a `'cancelado'`, incrementa en 1 el campo `cancelaciones` en la tabla `pacientes` para ese paciente.

No requiere ninguna llamada explícita desde la API: la base de datos lo invoca sola cada vez que se cancela un turno.

```sql
-- Se dispara con cualquier UPDATE en turnos
-- Solo actúa si NEW.estado = 'cancelado' AND OLD.estado <> 'cancelado'
```

---

### Transacción con ROLLBACK: registro de usuario

**¿Dónde está implementada?**  
En `authController.js`, función `register`. El registro de un nuevo usuario involucra dos tablas (`usuarios` y `pacientes`). Para garantizar que ambas inserciones ocurran juntas o ninguna:

```javascript
await client.query('BEGIN');
// INSERT en usuarios → obtener ID
// INSERT en pacientes con ese ID
await client.query('COMMIT');

// Si falla cualquier paso:
await client.query('ROLLBACK');
```

**¿Por qué es importante?**  
Si la inserción en `pacientes` falla (por DNI duplicado, por ejemplo), el ROLLBACK deshace también la inserción en `usuarios`. Sin transacción, quedaría un usuario sin perfil de paciente, dejando la base de datos en estado inconsistente.

---

## Preguntas conceptuales

### 1. ¿Qué es un servidor web y cómo funciona el ciclo request-response?

Un servidor web es un programa que escucha conexiones de red en un puerto determinado y responde a solicitudes HTTP. El ciclo funciona así: el cliente (navegador) envía una solicitud HTTP indicando método (GET, POST, etc.), una ruta y, opcionalmente, un cuerpo de datos. El servidor recibe esa solicitud, la procesa — consultando la base de datos o ejecutando lógica — y devuelve una respuesta HTTP con un código de estado (200, 404, 500…) y un cuerpo (generalmente JSON en una API). Con Node.js + Express, este ciclo se maneja mediante funciones middleware que procesan el request y construyen el response.

---

### 2. ¿Qué es Express y por qué lo usamos en lugar de solo Node.js?

Express es un framework minimalista para Node.js que simplifica la creación de servidores HTTP. Node.js puro permite crear un servidor, pero requiere parsear manualmente las URLs, métodos HTTP, cuerpos de requests y construir las respuestas desde cero. Express provee una capa de abstracción con un sistema de routing declarativo (`app.get`, `app.post`), middlewares encadenables y manejo de errores, lo que reduce drásticamente el código repetitivo y hace que la estructura del proyecto sea más clara y mantenible.

---

### 3. ¿Qué es un JWT y cómo se diferencia de guardar la sesión en el servidor?

Un JWT (JSON Web Token) es un token firmado digitalmente que contiene datos del usuario (id, rol, email) codificados en Base64. Cuando el usuario inicia sesión, el servidor genera el token y lo entrega al cliente, que lo guarda en el navegador (localStorage). En cada petición protegida, el cliente envía el token en el header y el servidor lo verifica con la clave secreta sin consultar ninguna base de datos. Esto lo hace **stateless**: el servidor no necesita recordar sesiones. En cambio, con sesiones tradicionales el servidor almacena el estado de cada usuario en memoria o base de datos, lo que dificulta la escalabilidad horizontal.

---

### 4. ¿Qué ventaja tiene usar un procedimiento almacenado en lugar de escribir ese SQL desde Node.js?

Un stored procedure encapsula lógica de negocio directamente en la base de datos, lo que tiene varias ventajas. Primero, la lógica se ejecuta más cerca de los datos, reduciendo el tráfico de red. Segundo, si la misma operación se necesita desde distintas aplicaciones o microservicios, todas usan el mismo procedimiento sin duplicar código. Tercero, la base de datos puede optimizar el plan de ejecución del SP. Finalmente, centralizar validaciones en la BD garantiza integridad aunque alguien acceda directamente sin pasar por la API.

---

### 5. ¿Por qué es importante usar transacciones? Ejemplo con ROLLBACK.

Las transacciones garantizan que un conjunto de operaciones se ejecute como una unidad atómica: o todas tienen éxito (COMMIT) o ninguna se aplica (ROLLBACK). Son esenciales para mantener la consistencia de los datos ante errores o fallas del sistema. **Ejemplo concreto:** al registrar un nuevo usuario en este sistema, se hacen dos INSERTs: uno en `usuarios` y otro en `pacientes`. Si el primer INSERT tiene éxito pero el segundo falla (por ejemplo, el DNI ya existe), sin transacción quedaría un usuario sin perfil de paciente. Con `BEGIN/ROLLBACK`, al detectar el error se deshace todo y la base de datos queda en el estado anterior, sin registros huérfanos.

---

### 6. ¿Qué es un trigger? Describí el trigger implementado.

Un trigger es una acción automática que la base de datos ejecuta ante un evento específico (INSERT, UPDATE o DELETE) sobre una tabla, sin necesidad de invocarlo explícitamente desde el código. En este sistema se implementó el trigger `tr_cancelacion_turno`: se dispara después de cada UPDATE en la tabla `turnos`. Cuando detecta que el campo `estado` cambió de cualquier valor a `'cancelado'`, ejecuta automáticamente un UPDATE en `pacientes` incrementando el campo `cancelaciones` para ese paciente. Así se lleva un registro automático de cancelaciones sin que el código de la API deba ocuparse de ello.

---

## Usuario de prueba (datos de ejemplo)

Los datos de ejemplo en `database.sql` incluyen usuarios con contraseña `Test1234`. Sin embargo, los hashes en el script son de ejemplo y pueden no coincidir. Se recomienda registrar un usuario nuevo desde la interfaz.

---

## Notas de seguridad

- El archivo `.env` **no debe subirse al repositorio** (está en `.gitignore`).
- Las contraseñas se almacenan siempre hasheadas con bcrypt (salt 10).
- Los tokens JWT expiran en 8 horas por defecto.
