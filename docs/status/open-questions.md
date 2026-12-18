> **Migración documental (2026-12-17):** contenido trasladado desde `nomiflex-docs /nomiflex-cerebro-docs/dudas-tecnicas.md`. La fecha y referencia de verificación del documento original se conservan como contexto histórico; no considerar sus métricas ni su estado como revalidados contra el HEAD actual. Consultar [estado actual](../status/current-status.md) y reauditar antes de tomar decisiones de implementación.

# Dudas Técnicas y Definiciones Abiertas — Nomiflex

Preguntas pendientes por confirmar con el equipo o gerencia antes de tocar las áreas relacionadas.

> Revisado al 2026-12-17 contra el código de `nomina-action-fitness` (`frontend` @ `53fb943`, árbol limpio), `docs/ESTADO-ACTUAL.md` y la baseline `docs/baseline/2026-12-16-auditoria-baseline.md`.

- [ ] **Estrategia de multitenancy (E5.1):** La dirección es convertir a Nomiflex en SaaS multiempresa (CLAUDE.md §7–8); hoy la app es single-tenant con `CURRENT_TENANT = Action Fitness` fijo en `src/lib/tenant.ts` y sin `Company`/`organizationId` en `schema.prisma`. La baseline recomienda schema compartido + `organizationId` + RLS y un ADR previo. *Pregunta:* ¿Se aprueba ese enfoque (vs. base/schema por tenant), el modelo `Organization` + `Membership` + roles por organización y la migración con Action Fitness como organización por defecto? ¿Cómo se alinea con lo ya esbozado en `develop` (`companyId`, `SUPER_ADMIN`) que no existe en `frontend`?
- [ ] **Rate limiting en producción serverless (Vercel):** `src/proxy.ts` usa un `Map` en memoria (`rateLimitMap`) con 5 intentos/minuto por IP para POST `/api/auth*` y `/api/register`. En serverless las instancias no comparten memoria. *Pregunta:* ¿Se migra a Redis/Upstash o almacén persistente, o se mantiene en memoria para el alcance actual? (Relacionado con E1.4.)
- [ ] **Política de edición/borrado de turnos por empleados:** `PUT /api/work-logs/[id]` es solo `ADMIN`, pero un `EMPLOYEE` sí puede ejecutar `DELETE /api/work-logs/[id]` sobre sus propios turnos si la quincena está `EN_CURSO`. *Pregunta:* ¿Se permite que el empleado elimine (o edite) sus turnos abiertos o se restringe también el borrado a Gerencia?
- [ ] **Desglose granular de horas extras en `WorkLog`:** El tipo TypeScript `WorkLog` (`src/types/payroll.ts`) contempla campos opcionales (`extraDayHours`, `extraNightHours`, `extraHolidayDayHours`, `extraHolidayNightHours`, `holidayDayHours`, `regularHours`, `nightSurchargeHours`, `holidayNightHours`), pero `prisma/schema.prisma` solo persiste `hoursWorked` y `totalPayment`, recalculando el desglose al vuelo en reportes. *Pregunta:* ¿Se requiere persistir cada columna de recargo en PostgreSQL para auditoría histórica o se mantiene el cálculo dinámico?
- [x] **Fuente única de liquidación y fórmula oficial (E2.2):** *Resuelta el 2026-12-18 (ver abajo).* confirmado y medido el 2026-12-17 (coach con SMMLV 2026, 5 turnos, quincena 1 de diciembre): tabla quincenal `$1.318.609` vs. desprendible `$1.070.720` (+23 % en la tabla). La tabla suma el valor completo de las horas de turno al básico y, para salario fijo, paga dos veces las horas ordinarias; el desprendible calcula `shiftMetrics.otPay` pero no lo suma al devengado salvo ajuste manual del recargo. *Preguntas:* ¿Se adopta el modelo del desprendible + sumar horas extra (recomendado en `docs/ESTADO-ACTUAL.md`)? ¿El dominical para salario fijo se paga como 1.90x completo o solo como recargo de 0.90? ¿Qué conceptos (IBC, auxilio, movilidad, monta, completar turno, incapacidad) deben persistirse en la foto de cierre (`PayrollRun`/`PayrollLine`)? Cualquier cambio de fórmula debe validarse con asesor laboral/contable antes de tocar los tests de referencia.
- [ ] **Parámetros legales 2027 y salarios en base:** La E2.0 cargó SMMLV `$1.927.746`, auxilio `$294.254` y recargo dominical `2.00x` desde 2027-07-01 (Ley 2466/2025) con base en el acuerdo tripartito del 15-12-2026. *Pregunta:* ¿Confirma un asesor laboral/contable los valores y fechas? ¿Quién ejecuta la actualización de salarios en la base a `$1.927.746` para quienes ganan el mínimo desde el 2027-01-01 (acción en la app, fuera del código; pendiente #2 en `docs/ESTADO-ACTUAL.md`)?
- [ ] **Recálculo de `totalPayment` al cambiar el salario:** `WorkLog.totalPayment` se calcula al crear/editar el turno con el `baseSalary` vigente; si después cambia el salario del empleado, los turnos anteriores conservan el pago anterior (comportamiento no documentado). *Pregunta:* ¿Es intencional (snapshot histórico) o debe recalcularse al liquidar el período?
- [ ] **Documento del Sprint 1 (`DOCS.md`):** `Nomiflex_Sprint_Backlog_Sprint_.md` es en realidad un `.docx` del plan de Sprint 1 (multitenancy) que referencia un `DOCS.md` inexistente en el repo y ramas `feature/multi-tenant` / `feature/landing-page`. El estado actual y el roadmap vigente están en `docs/` del repo de código y en este cerebro. *Pregunta:* ¿Se convierte el sprint backlog a Markdown actualizado con la Etapa 5 de la baseline, o se archiva como histórico?


---

## Nuevos puntos confirmados en frontend @ 7ee22d7 (2026-12-17)

La siguiente lista se agrega a las preguntas heredadas; no reemplaza ni marca como resueltas las anteriores.

- [x] **Bootstrap seguro de ADMIN (SEC-01, 🔴):** *2026-12-18: autoseed y PIN por defecto eliminados; el alta inicial queda en `prisma db seed` (E1.6 pendiente).* retirar el seed automático desde `authorize()` y definir un bootstrap que cree el primer administrador con credenciales únicas y estado explícito. El seed actual incluye credenciales conocidas y el ADMIN creado no fija `ACTIVE`, aunque el login bloquea `PENDING`. ¿Quién administrará el bootstrap en cada entorno?
- [ ] **Activación y restablecimiento de credenciales (SEC-02, 🔴):** sustituir contraseña = cédula en importación masiva y reset administrativo por invitación/activación de un solo uso o contraseña temporal aleatoria con expiración y cambio obligatorio.
- [x] **Revocación de sesión (SEC-03, 🟠):** *2026-12-18: revalidación cada 5 min y `maxAge` de 12 h.* decidir mecanismo para invalidar JWT cuando se desactiva una cuenta, cambia el rol o se restablece la contraseña.
- [ ] **Rate limit compartido (SEC-04, 🟠):** definir proveedor compartido para rate limiting y cabeceras IP confiables del entorno de despliegue.
- [ ] **Atomicidad del cierre de nómina (SEC-05, 🟠):** consolidar CLOSE/REOPEN/PAY en un servicio transaccional y retirar la ruta duplicada de pago.
- [x] **Reglas compartidas de turno (SEC-06, 🟠):** *2026-12-18: `src/lib/worklog-rules.ts` en POST y PUT.* unificar las validaciones de POST y PUT para evitar que una edición permita datos que el alta rechazaría.
- [x] **Defensa en profundidad de sedes (SEC-08, 🟢):** *2026-12-18: el handler valida sesión.* añadir autorización dentro de `GET /api/locations`, aunque hoy esté cubierto por el proxy.

## Resoluciones del 2026-12-18

Decisiones del usuario aplicadas en el código:

- **Todos los colaboradores tienen salario fijo.** Al crearlos, el salario por defecto es el mínimo del año en curso y es editable.
- **Día extra:** cada turno indica si es "dentro de la jornada" (el salario cubre las horas ordinarias; solo se pagan recargos) o "día extra" (también se pagan las horas ordinarias; un domingo marcado sale a 1,90× completo).
- **Horas extra:** desde la 8.ª hora después del inicio del turno.
- **Salarios 2027:** en dos pasos. El 2026-12-18 se subió a quienes estaban bajo el mínimo 2026; el 1 de enero de 2027 se aplica el incremento del mínimo a todos, incluido el COACH_PRO de $2.200.000 (→ $2.422.199).
- **Reinicio de contraseña:** la cédula se mantiene como contraseña temporal por comodidad, con cambio obligatorio al iniciar sesión.

## Nuevas preguntas para el asesor laboral/contable

- [ ] ¿El auxilio de movilidad ($119.278 por quincena) aplica a todos los colaboradores? Hoy se suma por defecto en todas las salidas.
- [ ] Horas extra en domingo/festivo: el código **suma** los recargos (diurna 1,25 + 0,90 = 2,15×; nocturna 1,75 + 0,90 = 2,65×). ¿Es el criterio correcto?
- [ ] ¿"Completar turno" y "auxilio de monta" son salariales? Hoy no entran al IBC.
- [ ] ¿La importación masiva debe seguir creando cuentas con la cédula como contraseña? Si se mantiene, falta marcar el cambio obligatorio (SEC-02).
