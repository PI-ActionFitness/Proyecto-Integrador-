"use client";

import type { ReactNode, RefObject } from "react";
import { X } from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";

interface LocationDialogProps {
  isOpen: boolean;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

// Marco común de los diálogos de sedes: fondo, panel, título y cierre accesibles.
export function LocationDialog({
  isOpen,
  title,
  closeLabel,
  onClose,
  children,
  fallbackFocusRef,
}: LocationDialogProps) {
  const { titleId, dialogProps } = useModalA11y(isOpen, onClose, { fallbackFocusRef });
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-(--overlay-backdrop) p-3 sm:p-4">
      <div
        {...dialogProps}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-surface shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
          <h2 id={titleId} className="text-base font-bold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-md p-1.5 text-ink-3 hover:bg-surface-2 hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
