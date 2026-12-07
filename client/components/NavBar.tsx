"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FiMapPin, FiMenu, FiX, FiLogOut, FiUser } from "react-icons/fi";
import { useAuthStore } from "@/store/useAuthStore";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
}

export default function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, isHydrated, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavItem[] = !currentUser
    ? [
        { href: "/", label: "Home" },
        { href: "/search", label: "Apartments" },
      ]
    : currentUser.role === "RENTER"
      ? [
          { href: "/", label: "Home" },
          { href: "/search", label: "Apartments" },
          { href: "/destinations", label: "Destinations" },
          { href: "/compare", label: "Compare" },
          { href: "/profile", label: "Profile" },
        ]
      : [
          { href: "/", label: "Home" },
          { href: "/search", label: "Apartments" },
          { href: "/manage", label: "Manage Buildings" },
          { href: "/inquiries", label: "Inquiries" },
          { href: "/profile", label: "Profile" },
        ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname === "/home";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand / Home */}
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold tracking-tight text-foreground"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <FiMapPin className="h-4 w-4" />
          </span>
          <span className="text-base">RentRoute</span>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                isActive(item.href)
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Auth Area */}
        <div className="hidden items-center gap-2.5 md:flex">
          {/* Hold auth buttons until hydration finishes to avoid flashing Log in on reload. */}
          {!isHydrated ? (
            <span className="h-8 w-28 animate-pulse rounded-md bg-muted" />
          ) : currentUser ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-md border px-2.5 py-1 text-sm hover:bg-muted/60"
              >
                <FiUser className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="max-w-[140px] truncate font-medium">
                  {currentUser.displayName}
                </span>
                <Badge variant="secondary" className="text-[11px]">
                  {currentUser.role === "RENTER" ? "Renter" : "Landlord"}
                </Badge>
              </Link>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <FiLogOut className="h-3.5 w-3.5" />
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Log in
              </Link>
              <Link
                href="/register"
                className={buttonVariants({ variant: "default", size: "sm" })}
              >
                Register
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <FiX className="h-5 w-5" /> : <FiMenu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t bg-background px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium",
                  isActive(item.href)
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-3 border-t pt-3">
            {currentUser ? (
              <div className="flex items-center justify-between gap-2">
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 text-sm font-medium"
                >
                  <FiUser className="h-4 w-4 text-muted-foreground" />
                  <span>{currentUser.displayName}</span>
                  <Badge variant="secondary" className="text-[11px]">
                    {currentUser.role === "RENTER" ? "Renter" : "Landlord"}
                  </Badge>
                </Link>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <FiLogOut className="h-3.5 w-3.5" />
                  Logout
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "flex-1"
                  )}
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "flex-1"
                  )}
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
