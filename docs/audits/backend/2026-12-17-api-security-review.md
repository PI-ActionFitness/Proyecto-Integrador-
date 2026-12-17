# Auditoría de API y seguridad

**Fecha:** 2026-12-17  
**Repositorio:** `PI-ActionFitness/Proyecto-Integrador-`  
**Rama y commit inspeccionados:** `frontend @ 7ee22d738c54f893a917084c4e34b5bd20808ca1`  
**Método:** inspección estática de los 17 Route Handlers, `src/lib/auth.ts`, `src/proxy.ts`, `src/lib/tenant.ts` y `prisma/schema.prisma`.  
**Limitación:** no se ejecutó la aplicación ni pruebas dinámicas; no se inspeccionó configuración real de producción ni secretos del entorno.

## Resumen ejecutivo

La aplicación implementa autenticación con NextAuth Credentials, JWT, dos roles (`ADMIN` y `EMPLOYEE`) y autorización repetida en la mayoría de los Route Handlers. El acceso a páginas y a rutas API generales también pasa por `src/proxy.ts`; por eso `GET /api/locations`, aunque no consulta la sesión dentro de su propio handler, queda protegido por el proxy en el matcher actual.

La implementación sigue siendo single-tenant: `CURRENT_TENANT` está fijado a Action Fitness y el esquema Prisma no declara una entidad de organización/tenant ni relaciones de pertenencia.

## Hallazgos

### 🔴 SEC-01 — Credenciales demo deterministas y sembrado automático

**Evidencia:** `src/lib/auth.ts`.

- Cuando `prisma.user.count() === 0`, el flujo de autenticación llama a `seedInitialUsers()`.
- El seed contiene contraseñas conocidas en código (`admin123`, `empleado123`) y PIN `2828`.
- Si una cuenta ADMIN llega al flujo sin `securityPin`, se asigna el PIN conocido `2828`.
- El seed crea/actualiza el administrador sin establecer explícitamente `status: "ACTIVE"`; el esquema define `User.status @default(PENDING)`. El flujo de autorización bloquea cuentas `PENDING` antes de validar el PIN. En un primer arranque vacío, esto puede dejar la cuenta administrativa sembrada sin posibilidad de iniciar sesión.

**Impacto:** credenciales predecibles y riesgo de acceso no autorizado si las cuentas demo quedan habilitadas; además, posible bloqueo del primer administrador.

**Acción recomendada:** eliminar el sembrado de usuarios desde `authorize()`; crear un proceso explícito y seguro de bootstrap, sin contraseñas/PIN compartidos, que obligue a configurar credenciales iniciales y deje trazabilidad. No activar cuentas automáticamente como workaround.

### 🔴 SEC-02 — Contraseñas temporales basadas en cédula

**Evidencia:** `src/app/api/admin/bulk-import-employees/route.ts` y `src/app/api/admin/employees/[id]/route.ts`.

- La importación masiva crea usuarios nuevos con contraseña inicial igual al número de documento y estado `ACTIVE`.
- El PATCH administrativo con `resetPassword` también establece la contraseña como número de documento.
- El flujo no obliga en estos fragmentos a cambiar la contraseña en el siguiente inicio de sesión.

**Impacto:** la cédula es un dato identificativo que puede ser conocido o inferido; utilizarla como secreto permite suplantación de cuentas y facilita ataques dirigidos.

**Acción recomendada:** usar invitación o enlace de activación de un solo uso, o contraseña temporal aleatoria de alta entropía con expiración y cambio obligatorio. Invalidar sesiones después del restablecimiento.

### 🟠 SEC-03 — JWT no revalida estado/rol durante la sesión

**Evidencia:** callbacks `jwt` y `session` de `src/lib/auth.ts`.

El callback copia `id`, `role` y `employeeId` al token al iniciar sesión. No consulta nuevamente la base de datos en solicitudes posteriores. La sesión tiene duración máxima de 30 días.

**Impacto:** una cuenta desactivada o cuyo rol cambie puede conservar permisos hasta que expire o se invalide el JWT.

**Acción recomendada:** definir una estrategia de revocación/versión de sesión y revalidar estado/rol en operaciones sensibles. Evaluar reducir la duración de sesión y revocar sesiones al cambiar credenciales o estado.

### 🟠 SEC-04 — Rate limiting en memoria y confianza en cabecera IP

**Evidencia:** `src/proxy.ts`.

El límite de cinco intentos por minuto usa un `Map` local y toma la primera IP de `x-forwarded-for`.

**Impacto:** las instancias serverless no comparten el contador; el límite puede reiniciarse entre instancias. Si el proxy de infraestructura no sobrescribe/valida la cabecera, la IP puede ser falsificada.

**Acción recomendada:** usar un almacén compartido con operación atómica (por ejemplo Redis administrado) y obtener IP desde cabeceras confiables configuradas en el despliegue.

### 🟠 SEC-05 — Operaciones de nómina no atómicas

**Evidencia:** `src/app/api/admin/close-period/route.ts` y `src/app/api/payroll-periods/[id]/pay/route.ts`.

La transición de estado de `PayrollPeriod` y el `updateMany` de `WorkLog.isClosed` se ejecutan como operaciones separadas. La ruta alternativa de pago duplica parte de la lógica.

**Impacto:** si falla la segunda operación, el período y sus turnos pueden quedar en estados inconsistentes. La duplicidad facilita divergencia de reglas.

**Acción recomendada:** consolidar las transiciones en un único servicio de dominio y una transacción Prisma; agregar control de concurrencia/estado previo y auditoría inmutable.

### 🟠 SEC-06 — PUT de turnos no replica validaciones de creación

**Evidencia:** `src/app/api/work-logs/[id]/route.ts`.

El PUT está limitado a ADMIN y bloquea períodos cerrados, pero no usa `WorkLogSchema` ni replica todas las validaciones de `POST /api/work-logs`. El cálculo pasa `isNextDayHoliday = false`.

**Impacto:** editar un turno puede permitir datos que no serían aceptados al crearlo y calcular incorrectamente cruces a festivo del día siguiente.

**Acción recomendada:** extraer validación y cálculo a un servicio común usado por POST y PUT; validar horario, solapes, jornada, festivos, autorización de novedad y período.

### 🟠 SEC-07 — Exposición prolongada de datos y consultas sin paginación

**Evidencia:** `GET /api/work-logs`, `GET /api/admin/employees/[id]` y `GET /api/admin/consolidated`.

Las consultas devuelven relaciones y registros de turnos sin paginación explícita. La API limita el acceso por rol, pero no hay aislamiento por tenant.

**Impacto:** cargas elevadas y mayor superficie de exposición si una cuenta administrativa es comprometida. En un futuro SaaS, los filtros actuales no aíslan empresas.

**Acción recomendada:** paginar/limitar, aplicar proyección mínima de campos, y diseñar aislamiento tenant antes de incorporar más organizaciones.

### 🟢 SEC-08 — GET /api/locations depende de la protección global del proxy

**Evidencia:** `src/app/api/locations/route.ts` no consulta sesión en el handler; `src/proxy.ts` incluye el matcher general y exige token para rutas no públicas.

**Impacto:** la protección depende de mantener correctamente el matcher y la configuración del proxy. Si la ruta se excluye accidentalmente, el handler no ofrece una segunda comprobación.

**Acción recomendada:** añadir validación de sesión en el handler o centralizar una función de autorización server-side. Mantener la defensa en profundidad.

## Controles observados

- Los endpoints administrativos revisados comprueban `session.user.role === "ADMIN"` dentro del handler.
- `GET /api/work-logs` fuerza el `employeeId` de sesión para EMPLOYEE.
- `POST /api/work-logs` fuerza el `employeeId` de sesión para EMPLOYEE y valida con `WorkLogSchema`.
- `PUT /api/work-logs/[id]` es exclusivo de ADMIN.
- `DELETE /api/work-logs/[id]` permite ADMIN o propietario EMPLOYEE en período abierto.
- El registro público crea empleado y usuario en una transacción y deja la cuenta en `PENDING`.
- El cambio de contraseña verifica la contraseña actual y persiste un hash bcrypt.
- El proxy protege páginas y rutas generales; los endpoints administrativos vuelven a validar rol.

## Matriz de prioridad

| ID | Prioridad | Tema | Estado |
|---|---|---|---|
| SEC-01 | 🔴 Crítico | Seed y credenciales demo deterministas | Pendiente |
| SEC-02 | 🔴 Crítico | Contraseña = cédula | Pendiente |
| SEC-03 | 🟠 Importante | JWT sin revalidación de estado/rol | Pendiente |
| SEC-04 | 🟠 Importante | Rate limit local/IP no confiable | Pendiente |
| SEC-05 | 🟠 Importante | Cierre/pago sin transacción unificada | Pendiente |
| SEC-06 | 🟠 Importante | Validaciones distintas en PUT y POST de turnos | Pendiente |
| SEC-07 | 🟠 Importante | Consultas sin paginación / sin tenant isolation | Pendiente |
| SEC-08 | 🟢 Mejora | Defensa en profundidad para sedes | Pendiente |

## Recomendación de secuencia

1. Resolver SEC-01 y SEC-02 antes de exponer el sistema a usuarios reales.
2. Resolver SEC-03 y SEC-04 antes de considerar la autenticación apta para producción multiinstancia.
3. Resolver SEC-05 y SEC-06 antes de usar el módulo de nómina como fuente operativa/contable definitiva.
4. Diseñar paginación y aislamiento tenant antes de abrir el SaaS a más organizaciones.

## Alcance legal

Las reglas de nómina, salarios, recargos y límites legales descritos por el código deben validarse con asesor laboral/contable y fuentes oficiales colombianas. Esta auditoría es técnica y no certifica cumplimiento legal.
