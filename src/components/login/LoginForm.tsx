"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import { signIn, signOut } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, X } from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";
import { errorMessageOf } from "@/lib/user-error-message";

const BAR_LABEL = "block text-sm font-semibold";
const BAR_INPUT = "w-full bg-transparent text-lg font-medium outline-none";
const BUTTON = "inline-flex min-h-13 items-center justify-center rounded-lg px-6 text-base font-bold disabled:cursor-wait disabled:opacity-60";

function ErrorMessage({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-lg bg-alert-soft p-4 font-semibold text-alert">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

export function LoginForm() {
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
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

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
  const handleVerifyPinAndLogin = async (e?: FormEvent) => {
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
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // El PIN solo se pide si el servidor lo exige para esa cuenta.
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
      <form onSubmit={handleSubmit} aria-busy={loading} className="space-y-3.5">
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <div className="login-bar login-bar-user">
          <label htmlFor="email" className={BAR_LABEL}>Correo o cédula</label>
          <input
            id="email"
            name="email"
            type="text"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={BAR_INPUT}
          />
        </div>
        <div className="login-bar login-bar-password">
          <label htmlFor="password" className={BAR_LABEL}>Contraseña</label>
          <input
            id="password"
            name="password"
            type={isPasswordVisible ? "text" : "password"}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${BAR_INPUT} pr-10`}
          />
          <button
            type="button"
            onClick={() => setIsPasswordVisible((visible) => !visible)}
            aria-label={isPasswordVisible ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute right-4 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full hover:bg-current/10"
          >
            {isPasswordVisible ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
        <button type="submit" disabled={loading} className="login-bar login-bar-submit">
          {loading ? "Verificando…" : "Iniciar sesión"}
          <ArrowRight className="h-6 w-6 shrink-0" aria-hidden="true" />
        </button>
      </form>

      {/* Verificación del PIN de gerencia */}
      {isPinModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isVerifyingPin) handleClosePinModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] p-4"
        >
          <div {...dialogA11y.dialogProps} className="w-full max-w-sm rounded-2xl bg-surface p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <h2 id={dialogA11y.titleId} className="text-2xl font-bold">Verificación de seguridad</h2>
              <button
                type="button"
                aria-label="Cerrar verificación"
                onClick={handleClosePinModal}
                disabled={isVerifyingPin}
                className="-mr-2 -mt-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-current/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-ink-2">Acceso de gerencia</p>

            <form onSubmit={handleVerifyPinAndLogin} className="mt-6 space-y-5">
              {pinError && <ErrorMessage>{pinError}</ErrorMessage>}
              <div>
                <label htmlFor="modal-pin-input" className="mb-2 block font-semibold">PIN de 4 dígitos</label>
                <input
                  ref={pinInputRef}
                  id="modal-pin-input"
                  type="password"
                  required
                  maxLength={4}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  disabled={isVerifyingPin}
                  className="h-16 w-full rounded-lg border bg-canvas px-4 text-center text-3xl font-bold tracking-[0.5em] disabled:opacity-60"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleClosePinModal}
                  disabled={isVerifyingPin}
                  className={`border border-line-strong hover:bg-current/10 ${BUTTON}`}
                >
                  Cancelar
                </button>
                <button type="submit" disabled={isVerifyingPin || pin.length === 0} className={`public-cta ${BUTTON}`}>
                  {isVerifyingPin ? "Verificando…" : "Verificar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
