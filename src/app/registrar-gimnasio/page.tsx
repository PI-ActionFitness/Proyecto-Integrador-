import type { Metadata } from "next";
import Link from "next/link";
import { PublicSplitLayout } from "@/components/landing";
import { CompanyRegistrationForm } from "@/components/registration";
import { PLATFORM_NAME } from "@/lib/tenant";

export const metadata: Metadata = {
  title: "Registra tu gimnasio • Nomiflex",
  description: "Crea tu gimnasio en Nomiflex con su administrador y su primera sede.",
};

export default function RegisterCompanyPage() {
  return (
    <PublicSplitLayout title="Registra tu gimnasio">
      <div className="mx-auto max-w-2xl">
        <CompanyRegistrationForm apiUrl={process.env.NEXT_PUBLIC_API_URL || undefined} />
        <p className="mt-12 text-ink-2">
          ¿Tu gimnasio ya usa {PLATFORM_NAME}?{" "}
          <Link href="/register" className="font-semibold text-accent-ink underline underline-offset-4">
            Crea tu cuenta de colaborador
          </Link>
        </p>
      </div>
    </PublicSplitLayout>
  );
}
