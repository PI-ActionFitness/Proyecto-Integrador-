"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { NomiflexMark, ThemeToggle } from "@/components/shell";
import { CURRENT_TENANT } from "@/lib/tenant";
import { signIn, signOut } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import {
  Lock,
  Mail,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  X,
  Loader2,
} from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";
import { errorMessageOf } from "@/lib/user-error-message";

function LoginForm() {
  const searchParams = useSearchParams();
  const rawCallbackUrl = searchParams.get("callbackUrl");
  const urlError = searchParams.get("error");
  // Evitar bucles: si callbackUrl apunta a login o está vacío, ir a la ruta por defecto
  const callbackUrl = rawCallbackUrl && !rawCallbackUrl.includes("/login") ? rawCallbackUrl : "/dashboard";

  // Estados del formulario principal
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Manejo de errores de redirección (ej: AccessDenied desde middleware cuando un empleado intenta acceder a /admin)
  useEffect(() => {
    if (urlError === "AccessDenied") {
      setError("No tienes permisos de administrador.");
      // Forzar el cierre de sesión en el cliente para vaciar SessionProvider y limpiar Navbar
      signOut({ redirect: false });
    } else if (urlError === "CredentialsSignin") {
      setError("Credenciales inválidas. Por favor verifica tus datos.");
    } else if (urlError) {
      setError("Ha ocurrido un error de autenticación. Por favor inicia sesión.");
    }
  }, [urlError]);

  // Estados para el Modal de Verificación de Seguridad (Admin)
  const [isPinModalOpen, setIsPinModalOpen] = useState<boolean>(false);
  const [pin, setPin] = useState<string>("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState<boolean>(false);

  // Referencia para auto-focus en el PIN del Modal
  const pinInputRef = useRef<HTMLInputElement>(null);

  // Bloqueo de scroll cuando el modal de seguridad está abierto
  useEffect(() => {
    if (isPinModalOpen) {
      document.body.style.overflow = "hidden";
      const timer = setTimeout(() => {
        pinInputRef.current?.focus();
      }, 60);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = "unset";
      };
    } else {
      document.body.style.overflow = "unset";
    }
  }, [isPinModalOpen]);

  // Abrir Modal de PIN para Administrador
  const handleOpenAdminModal = () => {
    setIsPinModalOpen(true);
    setPin("");
    setPinError(null);
    setIsVerifyingPin(false);
  };

  // Cerrar y limpiar Modal de PIN
  const handleClosePinModal = () => {
    setIsPinModalOpen(false);
    setPin("");
    setPinError(null);
    setIsVerifyingPin(false);
  };

  const dialogA11y = useModalA11y(isPinModalOpen, () => {
    if (!isVerifyingPin) handleClosePinModal();
  });

  // Validación y Login del PIN en el Modal de Seguridad
  const handleVerifyPinAndLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPinError(null);

    if (pin.trim().length !== 4) {
      setPinError("El PIN debe tener 4 dígitos.");
      pinInputRef.current?.focus();
      return;
    }

    setIsVerifyingPin(true);

    try {
      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        pin: pin.trim(),
        redirect: false,
        callbackUrl: "/admin",
      });

      if (res?.error) {
        if (
          res.error === "CredentialsSignin" ||
          res.error.toLowerCase().includes("contraseña") ||
          res.error.toLowerCase().includes("pin")
        ) {
          setPinError("PIN de seguridad incorrecto. Intenta de nuevo.");
        } else {
          setPinError(res.error);
        }
        setIsVerifyingPin(false);
        setPin("");
        pinInputRef.current?.focus();
      } else {
        const dest = rawCallbackUrl && !rawCallbackUrl.includes("/login") && !rawCallbackUrl.includes("error=") ? rawCallbackUrl : "/admin";
        window.location.href = dest;
      }
    } catch {
      setPinError("PIN de seguridad incorrecto. Intenta de nuevo.");
      setIsVerifyingPin(false);
      setPin("");
      pinInputRef.current?.focus();
    }
  };

  // Envío tradicional del formulario manual
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Solo abrimos el modal de PIN anticipadamente si es la cuenta de admin principal configurada.
    // Todos los demás usuarios pasan por autenticación y, solo si en la BD tienen rol ADMIN, el servidor exigirá el PIN.
    const isKnownAdmin = email.toLowerCase().trim() === "admin@actionfitness.com";

    if (isKnownAdmin) {
      setLoading(false);
      handleOpenAdminModal();
      return;
    }

    try {
      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
        callbackUrl,
      });

      if (res?.error) {
        if (
          res.error.toLowerCase().includes("pin") ||
          res.error.toLowerCase().includes("administrador")
        ) {
          setLoading(false);
          handleOpenAdminModal();
          return;
        }
        setError(res.error === "CredentialsSignin" ? "Credenciales inválidas" : res.error);
        setLoading(false);
      } else {
        // Para colaboradores regulares, si callbackUrl intentaba ir a /admin (ej: tras ser redirigido con AccessDenied), redirigir al panel
        const isTargetingAdmin = callbackUrl.startsWith("/admin");
        const dest = !isTargetingAdmin && callbackUrl && !callbackUrl.includes("/login") && !callbackUrl.includes("error=")
          ? callbackUrl
          : "/dashboard";
        window.location.href = dest;
      }
    } catch (err) {
      setError(errorMessageOf(err) || "Ocurrió un error al iniciar sesión");
      setLoading(false);
    }
  };

  return (
    <>
      <div className="w-full max-w-md space-y-6 pt-10 duration-200 sm:pt-0">
        {/* Logo y Encabezado */}
        <div className="text-center space-y-2">
          <h1 className="flex justify-center text-white">
            <NomiflexMark size={36} className="[&>span:last-child]:text-3xl" />
          </h1>
          <p className="text-sm text-white/80">
            Espacio de trabajo: <span className="font-semibold text-white">{CURRENT_TENANT.name}</span>
          </p>
        </div>

        {/* Tarjeta de Login */}
        <div className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8 space-y-5 border border-slate-800 relative overflow-hidden">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Iniciar Sesión
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ingresa tus credenciales autorizadas
            </p>
          </div>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-red-900">No se pudo iniciar sesión</p>
                <p className="font-medium leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Input Controlado Correo o Cédula */}
            <div>
              <label htmlFor="email" className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                Correo o Cédula
              </label>
              <input
                id="email"
                name="email"
                type="text"
                required
                autoComplete="username"
                placeholder="correo@actionfitness.com o Cédula"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-sm"
              />
            </div>

            {/* Input Controlado Contraseña */}
            <div>
              <label htmlFor="password" className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                Contraseña
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-sm rounded-xl shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? "Verificando..." : "Ingresar al Sistema"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="text-center space-y-2">
          <p className="text-xs text-white">
            ¿Eres nuevo colaborador de Action Fitness?{" "}
            <Link
              href="/register"
              className="text-white font-bold underline underline-offset-2 hover:text-white/80 transition-colors"
            >
              Regístrate aquí
            </Link>
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver al inicio
          </Link>
          <p className="text-[11px] text-white">
            Acceso protegido con cifrado de contraseñas y PIN de 2FA (NextAuth.js &amp; Bcrypt)
          </p>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL DE VERIFICACIÓN DE SEGURIDAD (ADMIN 2FA)          */}
      {/* ======================================================== */}
      {isPinModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isVerifyingPin) {
              handleClosePinModal();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm duration-200"
        >
          <div {...dialogA11y.dialogProps} className="bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-slate-200 overflow-hidden duration-200">
            {/* Cabecera del Modal */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-amber-500">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 id={dialogA11y.titleId} className="text-sm font-bold text-white tracking-wide">
                    Verificación de Seguridad
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Acceso de gerencia, {CURRENT_TENANT.name}
                  </p>
                </div>
              </div>

              <button aria-label="Cerrar"
                type="button"
                onClick={handleClosePinModal}
                disabled={isVerifyingPin}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>

            {/* Cuerpo del Modal */}
            <form onSubmit={handleVerifyPinAndLogin} className="p-6 space-y-4">
              <div className="text-center space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono bg-amber-100 text-amber-900 border border-amber-300">
                  Doble Factor (2FA)
                </span>
                <p className="text-xs text-slate-600 font-medium">
                  Ingresa tu PIN gerencial de 4 dígitos para autorizar el acceso
                </p>
              </div>

              {/* Mensaje de Error en Rojo */}
              {pinError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span className="font-semibold">{pinError}</span>
                </div>
              )}

              {/* Input PIN Candado */}
              <div>
                <input
                  ref={pinInputRef}
                  id="modal-pin-input"
                  type="password"
                  required
                  autoFocus
                  maxLength={4}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  disabled={isVerifyingPin}
                  className="w-full py-3.5 px-4 bg-slate-50 border-2 border-amber-400 rounded-xl text-2xl font-black text-slate-900 text-center tracking-[0.5em] focus:outline-none focus:ring-4 focus:ring-amber-500/20 focus:border-amber-500 focus:bg-white shadow-inner transition-all placeholder:tracking-normal placeholder:font-normal placeholder:text-slate-300 disabled:opacity-50"
                />
              </div>

              {/* Botones de Acción */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClosePinModal}
                  disabled={isVerifyingPin}
                  className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={isVerifyingPin || pin.length === 0}
                  className="w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 text-xs font-black rounded-xl shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isVerifyingPin ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Verificando...</span>
                    </>
                  ) : (
                    <span>Verificar</span>
                  )}
                </button>
              </div>

              <p className="text-[10px] text-slate-400 text-center pt-1">
                Ingresa tu PIN gerencial de 4 dígitos configurado para tu cuenta.
              </p>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default function LoginPage() {
  return (
    <div className="relative min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 selection:bg-amber-500 selection:text-slate-950">
      <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeToggle className="border border-white/20 text-white hover:bg-white/10" />
      </div>
      <div className="absolute left-4 top-4 z-10 sm:left-6 sm:top-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2 text-[11px] font-bold text-white backdrop-blur transition-colors hover:bg-slate-700"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver al inicio
        </Link>
      </div>
      <Suspense fallback={<div className="text-white text-xs">Cargando formulario...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
