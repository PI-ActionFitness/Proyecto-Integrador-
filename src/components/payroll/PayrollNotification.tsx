import { AlertTriangle, CheckCircle2 } from "lucide-react";

export interface PayrollNotice {
  type: "success" | "error";
  message: string;
}

export function PayrollNotification({
  notification,
}: {
  notification: PayrollNotice;
}) {
  return (
    <div
      className={`p-4 rounded-xl text-xs flex items-center gap-2.5 border font-semibold shadow-xs ${
        notification.type === "success"
          ? "bg-emerald-50 text-emerald-900 border-emerald-200"
          : "bg-red-50 text-red-900 border-red-200"
      }`}
    >
      {notification.type === "success" ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
      ) : (
        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
      )}
      <span>{notification.message}</span>
    </div>
  );
}
