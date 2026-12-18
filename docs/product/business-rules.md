# Reglas de negocio implementadas

**Fuente:** inspección estática de `frontend @ 7ee22d738c54f893a917084c4e34b5bd20808ca1` (2026-12-17).  
**Archivos principales:** `src/app/api/work-logs/route.ts`, `src/app/api/work-logs/[id]/route.ts`, `src/app/api/admin/close-period/route.ts`, `src/app/api/payroll-periods/[id]/pay/route.ts`, `src/lib/constants.ts`, `src/lib/calculations.ts`, `src/lib/payroll-period-utils.ts`, `src/lib/validations.ts`.

> Este documento describe el comportamiento observado en el código. No constituye certificación de cumplimiento laboral ni sustituye el SRS del producto objetivo. Los parámetros legales y cálculos deben validarse con asesoría laboral/contable y fuentes oficiales colombianas.

## 1. Roles y alcance operativo

- Roles de usuario: `ADMIN` y `EMPLOYEE`.
- Roles laborales del empleado: `COACH`, `COACH_PRO`, `ASEADOR`, `ASESOR`.
- El registro público admite actualmente `COACH` y `COACH_PRO`; los demás se rechazan en esta fase.
- Un empleado autenticado solo puede consultar y crear turnos para su propio `employeeId`; el backend ignora el identificador externo y usa el de la sesión.
- ADMIN puede consultar y gestionar información de todos los empleados del tenant único actual.

## 2. Tipos de turno y horarios predeterminados

| Tipo | Horario configurado | Duración |
|---|---|---:|
| `AM` | 05:00–13:00 | 8 h |
| `PM` | 13:00–21:00 | 8 h |
| `INTERMEDIO` | 10:00–18:00 | 8 h |
| `PARTIDO` | 05:20–09:35 y 17:10–20:20 | 7 h 25 min |
| `DESCANSO` | 00:00–00:00 | 0 h |

Los horarios son valores predeterminados; el registro admite tiempos reales validados por `WorkLogSchema`. Los turnos nocturnos pueden cruzar medianoche.

## 3. Reglas operativas al registrar turnos

El backend de `POST /api/work-logs`:

1. Valida el payload con `WorkLogSchema`.
2. Fuerza el `employeeId` de sesión cuando el actor es EMPLOYEE.
3. Rechaza registros cuya fecha pertenezca a un período `CERRADA` o `PAGADA`.
4. Rechaza turnos `PARTIDO` fuera de lunes a viernes o en días festivos, según `isPartidoAllowedOnDate()`.
5. Detecta domingos/festivos en servidor; no confía en `isHoliday` enviado por el cliente.
6. Para COACH/COACH_PRO, rechaza turno `PM` en sábado, domingo o festivo salvo que se marque `authorizedNovedad`.
7. Calcula horas y pago en servidor.
8. Aplica límite configurado de máximo 2 horas extras diarias y validaciones de acumulado/solapamiento.
9. La base de datos impide duplicar la combinación `employeeId + date + startTime1`.

## 4. Reglas de edición y eliminación

- `PUT /api/work-logs/[id]`: solo ADMIN; rechaza períodos cerrados/pagados y aplica **las mismas reglas y el mismo cálculo que el POST** (`src/lib/worklog-rules.ts`, desde 2026-12-18). El propio turno se excluye de solapes y del acumulado diario; si cambia el tipo sin enviar horas, toma el horario del tipo nuevo.
- `DELETE /api/work-logs/[id]`: ADMIN o el empleado propietario; rechaza períodos cerrados/pagados.
- Los cambios y borrados de turnos invocan `logAudit()`.

## 5. Estados de nómina quincenal

Cada período se identifica como `YYYY-MM-Q1` o `YYYY-MM-Q2`.

| Estado | Significado |
|---|---|
| `EN_CURSO` | Período abierto para registrar y modificar turnos. |
| `CERRADA` | Cierre administrativo; bloquea turnos. |
| `PAGADA` | Estado final; los turnos permanecen bloqueados. |

Transiciones observadas:

- `EN_CURSO → CERRADA`: acción `CLOSE`.
- `CERRADA → EN_CURSO`: acción `REOPEN`.
- `CERRADA → PAGADA`: acción `PAY`.
- `PAGADA` no se puede reabrir mediante el endpoint revisado.

El cierre guarda snapshots de cantidad de turnos y valor total. El código actual actualiza el período y los flags de turnos en operaciones separadas; no asumir atomicidad hasta resolver SEC-05.

## 6. Parámetros de cálculo configurados

El código contiene, entre otros, estos parámetros:

- Divisor mensual de horas: 210.
- Jornada estándar configurada: 8 horas.
- Máximo de horas extras diarias configurado: 2.
- Franja nocturna configurada: 19:00–06:00.
- Recargo nocturno ordinario configurado: 35%.
- Horas extra: diurna 1,25×, nocturna 1,75×; en domingo/festivo se **suma** el recargo dominical (no se multiplica). Desde 2026-12-18.
- Multiplicador dominical/festivo base: 1.90, con parámetros legales dinámicos por fecha.
- Salario mínimo, auxilio y parámetros adicionales se consultan desde `src/lib/legal-parameters.ts`.

**Advertencia:** estos valores son una descripción del código inspeccionado, no una afirmación de que estén jurídicamente vigentes o sean correctos para todos los períodos. Mantener la validación normativa fuera del alcance de una migración documental.

## 7. Liquidación quincenal (desde 2026-12-18)

Fuente única: `src/lib/payroll`. Todos los colaboradores tienen salario fijo.

- **Básico:** salario/2 por quincena (salario completo en mes).
- **Suplementario** (lo que se paga encima del básico), por turno:
  - recargo nocturno: 35 % de las horas ordinarias entre 19:00 y 06:00;
  - recargo dominical/festivo: (multiplicador − 1) sobre las horas ordinarias del domingo o festivo (+90 % hasta junio 2027; +100 % desde julio 2027);
  - horas extra: desde la 8.ª hora del turno, con los multiplicadores de la sección 6;
  - **día extra** (`WorkLog.isExtraDay`): además, las horas ordinarias del turno a 1,00×.
- **Auxilio de transporte:** proporcional a los días (15 por defecto), solo hasta 2 SMMLV.
- **Auxilio de movilidad:** $119.278 por quincena ($238.556 por mes), no salarial.
- **IBC:** básico + suplementario + incapacidad; mínimo el SMMLV proporcional a los días. Excluye transporte, movilidad, monta y completar turno.
- **Deducciones:** salud 4 % y pensión 4 % del IBC; el desprendible admite otras deducciones manuales.
- Cada concepto se redondea a pesos una vez por periodo.
- El desprendible permite ajustar cada concepto; sin ajustes coincide con la tabla quincenal, el Excel y la explicación IA.

## 8. Salarios

- Al crear un colaborador, el salario por defecto es el mínimo del año en curso (hora de Colombia), editable; se avisa si queda por debajo.
- COACH_PRO: $2.200.000 en 2026, ajustado cada año con la variación del mínimo.
- Ajustes masivos con `prisma/adjust-salaries.ts` (simulación por defecto, `--apply` para escribir, auditado): `floor` lleva al mínimo del año; `annual` aplica la variación del mínimo, solo desde el 1 de enero y una vez por año.

## 9. Reglas pendientes de definición

- Política definitiva para permitir o no que EMPLOYEE elimine turnos abiertos.
- Snapshot de la liquidación al cerrar (E2.5).
- Tratamiento de cambios de salario posteriores a la creación de turnos.
- Persistencia o reconstrucción histórica del desglose de recargos.
- Parámetros legales por año y su aprobación formal.

Consultar [preguntas abiertas](../status/open-questions.md) y [SRS](./requirements.md) antes de modificar estas reglas.
