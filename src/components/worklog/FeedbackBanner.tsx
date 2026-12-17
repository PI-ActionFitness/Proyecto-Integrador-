import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { WorkLogFeedback } from "./useWorkLogForm";

interface FeedbackBannerProps {
  feedback: WorkLogFeedback;
}

export function FeedbackBanner({ feedback }: FeedbackBannerProps) {
  return (
    <div
      className={`mb-5 p-3.5 rounded-xl text-xs flex items-center gap-2 border font-medium ${
        feedback.type === "success"
          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
          : "bg-red-50 text-red-800 border-red-200"
      }`}
    >
      {feedback.type === "success" ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
      )}
      <span>{feedback.message}</span>
    </div>
  );
}
