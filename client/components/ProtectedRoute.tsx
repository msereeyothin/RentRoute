"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/store/useAuthStore";
import type { UserRole } from "@/types";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { currentUser, isHydrated } = useAuthStore();
  const allowedRolesKey = allowedRoles?.join(",") ?? "";

  useEffect(() => {
    // Wait for session hydration so logged-in users aren't bounced to /login on reload.
    if (!isHydrated) return;
    if (!currentUser) {
      const search = typeof window !== "undefined" ? window.location.search : "";
      const fullPath = search ? `${pathname}${search}` : pathname;
      router.replace(`/login?next=${encodeURIComponent(fullPath)}`);
      return;
    }
    if (allowedRolesKey) {
      const roles = allowedRolesKey.split(",");
      if (!roles.includes(currentUser.role)) {
        router.replace("/");
      }
    }
  }, [isHydrated, currentUser, allowedRolesKey, pathname, router]);

  if (!isHydrated) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6 text-sm text-muted-foreground">
        Checking session...
      </div>
    );
  }

  if (!currentUser) return null;
  if (allowedRolesKey && !allowedRolesKey.split(",").includes(currentUser.role)) {
    return null;
  }

  return <>{children}</>;
}
