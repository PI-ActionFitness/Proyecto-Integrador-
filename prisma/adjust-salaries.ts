import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { currentLegalYear } from "../src/lib/legal-parameters";
import {
  ANNUAL_RAISE_AUDIT_ACTION,
  annualRaiseBlockReason,
  computeSalaryAdjustments,
  type SalaryAdjustmentMode,
} from "../src/lib/salary-adjustment";

/**
 * Ajuste de salarios base de colaboradores activos.
 *   floor:  sube al mínimo del año a quien esté por debajo.
 *   annual: incremento anual con la variación del mínimo (solo desde el 1 de enero, una vez por año).
 *
 * Simula por defecto; escribe solo con --apply.
 *   npx tsx prisma/adjust-salaries.ts --mode=floor --year=2026
 *   npx tsx prisma/adjust-salaries.ts --mode=annual --year=2027 --apply
 */

function arg(name: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
}

const cop = (n: number) => `$${n.toLocaleString("es-CO")}`;

function databaseLabel(): string {
  const raw = process.env.DATABASE_URL ?? "";
  try {
    const url = new URL(raw);
    return `${url.hostname}${url.pathname}`;
  } catch {
    return "(DATABASE_URL no definida)";
  }
}

async function main() {
  const mode = arg("mode") as SalaryAdjustmentMode | undefined;
  const year = Number(arg("year"));
  const apply = process.argv.includes("--apply");
  if ((mode !== "floor" && mode !== "annual") || !Number.isInteger(year)) {
    throw new Error("Uso: --mode=floor|annual --year=AAAA [--apply]");
  }

  console.log(`Base: ${databaseLabel()} · modo ${mode} · año ${year} · ${apply ? "APLICAR" : "simulación"}`);

  const marker = `Salaries:${year}`;
  if (mode === "annual") {
    const already = (await prisma.auditLog.count({ where: { action: ANNUAL_RAISE_AUDIT_ACTION, resource: marker } })) > 0;
    const reason = annualRaiseBlockReason(year, currentLegalYear(), already);
    if (reason) {
      console.log(`Bloqueado: ${reason}`);
      if (apply) process.exitCode = 1;
      if (apply || already) return;
    }
  }

  const employees = await prisma.employee.findMany({
    where: { isActive: true },
    select: { id: true, name: true, role: true, baseSalary: true },
    orderBy: { name: "asc" },
  });
  const changes = computeSalaryAdjustments(employees, { mode, year });
  const byId = new Map(employees.map((e) => [e.id, e]));

  if (changes.length === 0) {
    console.log("Sin cambios: ningún salario requiere ajuste.");
    return;
  }
  console.table(
    changes.map((c) => ({ colaborador: byId.get(c.id)?.name, rol: byId.get(c.id)?.role, actual: cop(c.from), nuevo: cop(c.to) })),
  );

  if (!apply) {
    console.log("Simulación: no se escribió nada. Repite con --apply para aplicar.");
    return;
  }

  await prisma.$transaction(async (tx) => {
    for (const c of changes) {
      await tx.employee.update({ where: { id: c.id }, data: { baseSalary: c.to } });
      await tx.auditLog.create({
        data: {
          userId: "SYSTEM:adjust-salaries",
          action: mode === "annual" ? "ANNUAL_SALARY_RAISE_EMPLOYEE" : "SALARY_FLOOR_ADJUSTMENT",
          resource: `Employee:${c.id}`,
          oldValues: { baseSalary: c.from },
          newValues: { baseSalary: c.to, year },
        },
      });
    }
    if (mode === "annual") {
      await tx.auditLog.create({
        data: {
          userId: "SYSTEM:adjust-salaries",
          action: ANNUAL_RAISE_AUDIT_ACTION,
          resource: marker,
          newValues: { employees: changes.length },
        },
      });
    }
  });
  console.log(`Aplicado: ${changes.length} salario(s) actualizados y auditados.`);
}

main()
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
