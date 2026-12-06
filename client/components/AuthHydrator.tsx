"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";

// Runs hydrate() once on client mount since RootLayout is a Server Component.
export default function AuthHydrator() {
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return null;
}
