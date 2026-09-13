"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth, getRoleRedirectPath } from "@/lib/auth-context";
import { Loader2 } from "lucide-react";

export default function HomePage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated && user) {
        router.replace(getRoleRedirectPath(user.role));
      } else {
        router.replace("/login");
      }
    }
  }, [isLoading, isAuthenticated, user, router]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 bg-slate-950 text-white">
      <Loader2 className="w-8 h-8 animate-spin text-red-500 mb-3" />
      <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
        Routing to OCCD Operations Portal...
      </p>
    </main>
  );
}
