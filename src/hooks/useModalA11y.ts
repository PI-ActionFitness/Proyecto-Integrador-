"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type RefObject } from "react";

interface ModalA11yOptions {
  // Destino del foco al cerrar si el elemento que abrió el diálogo ya no está en el DOM.
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0,
  );
}

// Semántica y teclado de un diálogo modal (WCAG 2.1.2, 2.4.3): rol, título, Escape,
// foco atrapado dentro del panel y devolución del foco al cerrar. Se aplica al panel.
export function useModalA11y<T extends HTMLElement = HTMLDivElement>(
  isOpen: boolean,
  onClose: () => void,
  { fallbackFocusRef }: ModalA11yOptions = {},
) {
  const ref = useRef<T>(null);
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const panel = ref.current;
    if (panel) {
      const [first] = focusableIn(panel);
      (first ?? panel).focus();
    }
    return () => {
      if (previous?.isConnected) previous.focus();
      // Se lee al cerrar a propósito: el destino debe ser el nodo vigente, no el de la apertura.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      else fallbackFocusRef?.current?.focus();
    };
  }, [isOpen, fallbackFocusRef]);

  const onKeyDown = (event: KeyboardEvent<T>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !ref.current) return;
    const items = focusableIn(ref.current);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return {
    titleId,
    dialogProps: {
      ref,
      role: "dialog" as const,
      "aria-modal": true,
      "aria-labelledby": titleId,
      tabIndex: -1,
      onKeyDown,
    },
  };
}
