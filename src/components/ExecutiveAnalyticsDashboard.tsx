"use client";

import React, { useState, useEffect } from "react";
import {
  TrendingUp,
  DollarSign,
  Users,
  Building2,
  Flame,
  Calendar,
  BarChart3,
  Activity,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import type { DashboardSummary } from "@/lib/dashboard";

interface ExecutiveDashboardProps {
  summary: DashboardSummary | null;
  error?: string | null;
  onRetry?: () => void;
  monthLabel: string;
  showOnlyCharts?: boolean;
}

export function ExecutiveAnalyticsDashboard({ summary, error = null, onRetry, monthLabel, showOnlyCharts = false }: ExecutiveDashboardProps) {
  // Evitar desajustes de hidratación en SSR de Next.js montando Recharts en cliente
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (error) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center space-y-3">
        <p role="alert" className="text-sm font-semibold text-alert">
          {error}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center px-3 py-1.5 bg-surface-2 hover:bg-surface text-ink border border-line rounded-lg text-xs font-bold transition-colors cursor-pointer"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!summary) {
    return (
      <div aria-busy="true" className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-ink-2">
        Cargando gráficas...
      </div>
    );
  }

  const chartDataByLocation = summary.byLocation;
  const chartDataDailyTrends = summary.byDay;
  const hasChartData = chartDataByLocation.length > 0 || chartDataDailyTrends.length > 0;
  const topLocation = summary.byLocation[0] ?? null;
  const topLocationPercent =
    topLocation && summary.supplementary > 0 ? Math.round((topLocation.supplementary / summary.supplementary) * 100) : 0;

  if (!mounted) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-slate-400 text-xs animate-pulse">
        Cargando visualizaciones ejecutivas...
      </div>
    );
  }

  return (
    <div className="space-y-6 duration-300">
      {/* 4 TARJETAS EJECUTIVAS EN MODO DARK PREMIUM */}
      {!showOnlyCharts && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Costo Total de Nómina */}
          <div className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg relative overflow-hidden transition-all group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-all pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                Nómina Estimada
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <TrendingUp className="w-3 h-3" />
                +3.4%
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
              ${summary.estimatedPayroll.toLocaleString("es-CO")}
            </p>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-medium">
              <span>Básico: ${summary.basic.toLocaleString("es-CO")}</span>
              <span className="text-amber-400">Extra: ${summary.supplementary.toLocaleString("es-CO")}</span>
            </div>
          </div>

          {/* KPI 2: Total Horas Extras y Recargos */}
          <div className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg relative overflow-hidden transition-all group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-all pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Horas Extras & Recargos
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <Activity className="w-3 h-3" />
                Supervisado
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl sm:text-3xl font-black text-amber-400 font-mono tracking-tight">
                {Math.round((summary.overtimeHours + summary.holidayHours) * 100) / 100}
              </p>
              <span className="text-xs font-bold text-slate-400">hrs acumuladas</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-medium">
              <span>Total horas del mes: {Math.round(summary.hoursWorked * 100) / 100}h</span>
              <span className="text-emerald-400 font-bold">CST 2026</span>
            </div>
          </div>

          {/* KPI 3: Total Empleados Activos */}
          <div className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg relative overflow-hidden transition-all group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-all pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-400" />
                Colaboradores Activos
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                100% Planta
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                {summary.activeEmployees}
              </p>
              <span className="text-xs font-semibold text-slate-400">
                {summary.employeesWithShifts} con turnos
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-medium">
              <span>Entrenadores & Coaches</span>
              <span className="text-blue-400 font-bold">Action Fitness</span>
            </div>
          </div>

          {/* KPI 4: Sede con Mayor Gasto */}
          <div className="bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 shadow-lg relative overflow-hidden transition-all group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl group-hover:bg-purple-500/20 transition-all pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-purple-400" />
                Sede Mayor Impacto
              </span>
              {topLocationPercent > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  {topLocationPercent}% volumen
                </span>
              )}
            </div>
            <p className="text-xl sm:text-2xl font-black text-white truncate tracking-tight">
              {topLocation ? topLocation.name : "Sin turnos en el periodo"}
            </p>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2 font-medium">
              <span>Gasto suplementario</span>
              <span className="text-purple-400 font-mono font-bold">
                ${(topLocation?.supplementary ?? 0).toLocaleString("es-CO")}
              </span>
            </div>
          </div>
        </div>
      )}

      {!hasChartData ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-ink-2">
          No hay turnos en este periodo
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-w-0">
        {/* GRÁFICO 1: GASTO NÓMINA VS. SEDE (BARRAS) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Gasto Suplementario por Sede
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Distribución de recargos y turnos en Barranquilla ({monthLabel})
              </p>
            </div>
            <span className="px-2 py-1 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-[10px] font-bold rounded-lg font-mono">
              Recharts • Bares
            </span>
          </div>

          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartDataByLocation} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" opacity={0.65} vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="var(--chart-axis)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: "var(--chart-grid)" }}
                  interval={0}
                  tick={{ fill: "var(--chart-axis)", fontWeight: 600 }}
                />
                <YAxis
                  stroke="var(--chart-axis)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `$${(val / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  cursor={{ fill: "var(--chart-cursor)", opacity: 0.55 }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-slate-950/95 border border-slate-700/80 p-3 rounded-xl shadow-2xl backdrop-blur-md">
                          <p className="text-xs font-black text-white mb-1.5 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                            {d.name}
                          </p>
                          <div className="space-y-1 text-[11px] font-medium text-slate-300 font-mono">
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400">Total Liquidado:</span>
                              <span className="font-bold text-cyan-400">
                                ${d.supplementary.toLocaleString("es-CO")} COP
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400">Horas Trabajadas:</span>
                              <span className="text-slate-200">{d.hours} hrs</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400">Turnos Registrados:</span>
                              <span className="text-slate-200">{d.shifts}</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="supplementary"
                  fill="var(--chart-brand)"
                  radius={[8, 8, 0, 0]}
                  name="Costo Suplementario"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* GRÁFICO 2: CURVA DE HORAS EXTRAS Y RECARGOS (ÁREA MONOTONA) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col justify-between min-w-0 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-purple-400" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Evolución Diaria de Horas Extras & Recargos
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Detección de sobrecostos y picos de operación nocturna
              </p>
            </div>
            <span className="px-2 py-1 bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[10px] font-bold rounded-lg font-mono">
              Recharts • Área
            </span>
          </div>

          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartDataDailyTrends} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                <defs>
                  <linearGradient id="gradientNocturnas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-brand)" stopOpacity={0.48} />
                    <stop offset="95%" stopColor="var(--chart-brand)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradientExtras" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-warning)" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="var(--chart-warning)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" opacity={0.65} vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="var(--chart-axis)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: "var(--chart-grid)" }}
                  tick={{ fill: "var(--chart-axis)", fontWeight: 600 }}
                />
                <YAxis
                  stroke="var(--chart-axis)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  unit="h"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-slate-950/95 border border-slate-700/80 p-3 rounded-xl shadow-2xl backdrop-blur-md">
                          <p className="text-xs font-black text-white mb-1.5 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-purple-400" />
                            {d.label} ({monthLabel})
                          </p>
                          <div className="space-y-1 text-[11px] font-medium font-mono">
                            <div className="flex justify-between gap-4 text-purple-300">
                              <span>Recargo Nocturno:</span>
                              <span className="font-bold">{d.nightHours} hrs</span>
                            </div>
                            <div className="flex justify-between gap-4 text-amber-300">
                              <span>Horas Extras Diurnas:</span>
                              <span className="font-bold">{d.overtimeHours} hrs</span>
                            </div>
                            <div className="flex justify-between gap-4 text-emerald-400 border-t border-slate-800 pt-1">
                              <span>Costo Estimado Día:</span>
                              <span className="font-bold">${d.supplementary.toLocaleString("es-CO")} COP</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="nightHours"
                  stroke="var(--chart-brand)"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#gradientNocturnas)"
                  name="Horas Nocturnas (35%)"
                />
                <Area
                  type="monotone"
                  dataKey="overtimeHours"
                  stroke="var(--chart-warning)"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#gradientExtras)"
                  name="Horas Extras (1.25x)"
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="circle"
                  wrapperStyle={{ paddingBottom: 10, fontSize: 11, fontWeight: 600, color: "var(--chart-axis)" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
