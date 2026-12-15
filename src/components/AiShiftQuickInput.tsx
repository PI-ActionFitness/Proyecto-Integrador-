"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Mic,
  MicOff,
  Loader2,
  Check,
  AlertCircle,
  Wand2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { ParsedShift, ParsedShiftType } from "@/infrastructure/ai/types";

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultItem>>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

interface AiShiftQuickInputProps {
  onApplyShift: (shift: ParsedShift) => void;
}

const MAX_LENGTH = 500;

export default function AiShiftQuickInput({ onApplyShift }: AiShiftQuickInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedShift | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const win = window as WindowWithSpeech;
      setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignorar errores al desmontar reconocimiento
        }
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const win = window as WindowWithSpeech;
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setError("Tu navegador no soporta dictado por voz (Web Speech API). Usa Google Chrome o escribe el turno.");
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    setError(null);

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = "es-CO";
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const transcriptParts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i]?.[0]?.transcript;
          if (item) transcriptParts.push(item);
        }
        const spoken = transcriptParts.join(" ").trim();
        if (spoken) {
          setText((prev) => {
            const combined = prev.trim() ? `${prev.trim()} ${spoken}` : spoken;
            return combined.slice(0, MAX_LENGTH);
          });
        }
      };

      recognition.onerror = (event) => {
        if (event.error === "not-allowed") {
          setError("Permiso de micrófono denegado. Habilítalo en tu navegador para dictar turnos.");
        } else if (event.error !== "aborted") {
          setError("No se pudo capturar el audio. Intenta de nuevo o escribe el turno.");
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setError("Error al iniciar el reconocimiento de voz.");
      setIsListening(false);
    }
  };

  const handleInterpret = async () => {
    const cleanText = text.trim();
    if (!cleanText) {
      setError("Escribe o dicta la descripción del turno primero.");
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/ai/parse-shift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanText }),
      });

      const result = (await response.json()) as {
        success: boolean;
        data?: ParsedShift;
        error?: string;
      };

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.error || "No se pudo interpretar el turno.");
      }

      setPreview(result.data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error inesperado al interpretar el turno.";
      setError(message);
      setPreview(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreviewFieldChange = <K extends keyof ParsedShift>(
    field: K,
    value: ParsedShift[K]
  ) => {
    setPreview((prev) => {
      if (!prev) return prev;
      const updated: ParsedShift = { ...prev, [field]: value };
      if (field === "shiftType" && value === "DESCANSO") {
        updated.startTime1 = "00:00";
        updated.endTime1 = "00:00";
        updated.startTime2 = null;
        updated.endTime2 = null;
      } else if (field === "shiftType" && value !== "PARTIDO") {
        updated.startTime2 = null;
        updated.endTime2 = null;
      }
      return updated;
    });
  };

  const handleUseData = () => {
    if (!preview) return;
    onApplyShift(preview);
  };

  const confidencePercent = preview ? Math.round(preview.confidence * 100) : 0;

  return (
    <div className="mb-5 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-amber-50/40 overflow-hidden shadow-xs">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-indigo-50/50 transition-colors cursor-pointer"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Registro Rápido con IA / Voz
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
                Asistente
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Dicta o escribe tu turno en lenguaje natural y revisa los datos antes de guardar
            </p>
          </div>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-1 space-y-3 border-t border-indigo-100">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="ai-shift-text"
                className="text-[11px] font-bold text-slate-700"
              >
                Describe tu turno
              </label>
              <span className="text-[10px] font-mono text-slate-400">
                {text.length}/{MAX_LENGTH}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="ai-shift-text"
                type="text"
                maxLength={MAX_LENGTH}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleInterpret();
                  }
                }}
                placeholder="Hoy entré 5:20 am salí 9:35 am, volví 5:10 pm a 8:20 pm"
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={!speechSupported && !isListening}
                  title={
                    speechSupported
                      ? isListening
                        ? "Detener dictado"
                        : "Dictar turno por voz"
                      : "Dictado por voz disponible en Chrome/Edge"
                  }
                  className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    isListening
                      ? "bg-red-600 text-white border-red-600 animate-pulse"
                      : "bg-white text-slate-700 border-slate-300 hover:border-indigo-400 hover:text-indigo-700"
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" />
                      <span>Escuchando...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Voz</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleInterpret()}
                  disabled={isLoading || !text.trim()}
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Interpretando...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Interpretar con IA</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {preview && (
            <div className="p-3.5 rounded-xl bg-white border border-indigo-200 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-800">
                  Vista previa editable (no guarda automáticamente)
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                    confidencePercent >= 80
                      ? "bg-emerald-100 text-emerald-800"
                      : confidencePercent >= 50
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Confianza: {confidencePercent}%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Tipo de turno
                  </label>
                  <select
                    value={preview.shiftType ?? ""}
                    onChange={(e) =>
                      handlePreviewFieldChange(
                        "shiftType",
                        (e.target.value || null) as ParsedShiftType
                      )
                    }
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
                  >
                    <option value="">Sin detectar</option>
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                    <option value="PARTIDO">PARTIDO</option>
                    <option value="DESCANSO">DESCANSO</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Entrada 1
                  </label>
                  <input
                    type="time"
                    disabled={preview.shiftType === "DESCANSO"}
                    value={preview.startTime1 ?? ""}
                    onChange={(e) =>
                      handlePreviewFieldChange("startTime1", e.target.value || null)
                    }
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Salida 1
                  </label>
                  <input
                    type="time"
                    disabled={preview.shiftType === "DESCANSO"}
                    value={preview.endTime1 ?? ""}
                    onChange={(e) =>
                      handlePreviewFieldChange("endTime1", e.target.value || null)
                    }
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 disabled:opacity-50"
                  />
                </div>
              </div>

              {preview.shiftType === "PARTIDO" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-amber-800 mb-1">
                      Entrada 2 (Bloque tarde)
                    </label>
                    <input
                      type="time"
                      value={preview.startTime2 ?? ""}
                      onChange={(e) =>
                        handlePreviewFieldChange("startTime2", e.target.value || null)
                      }
                      className="w-full px-2.5 py-1.5 bg-amber-50/50 border border-amber-300 rounded-lg text-xs font-bold text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-amber-800 mb-1">
                      Salida 2 (Bloque tarde)
                    </label>
                    <input
                      type="time"
                      value={preview.endTime2 ?? ""}
                      onChange={(e) =>
                        handlePreviewFieldChange("endTime2", e.target.value || null)
                      }
                      className="w-full px-2.5 py-1.5 bg-amber-50/50 border border-amber-300 rounded-lg text-xs font-bold text-slate-800"
                    />
                  </div>
                </div>
              )}

              {preview.notes && (
                <p className="text-[11px] text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
                  {preview.notes}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  onClick={handleUseData}
                  disabled={!preview.shiftType}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Usar estos datos</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
