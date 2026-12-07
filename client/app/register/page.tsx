"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FiEye, FiEyeOff, FiAlertCircle } from "react-icons/fi";
import { useAuthStore } from "@/store/useAuthStore";
import { getApiErrorMessage } from "@/services/api";
import type { UserRole } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const safeNext = nextPath.startsWith("/") ? nextPath : "/";

  const { register, isLoading } = useAuthStore();

  const [role, setRole] = useState<UserRole>("RENTER");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Role-specific optional fields
  const [budget, setBudget] = useState("");
  const [moveInDate, setMoveInDate] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [officePhone, setOfficePhone] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");

  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUser = username.trim();
    if (trimmedUser.length < 3) {
      setError("Username must be at least 3 characters.");
      return;
    }
    if (!/^[a-zA-Z0-9_.-]+$/.test(trimmedUser)) {
      setError(
        "Username may only include letters, numbers, dots, hyphens, and underscores."
      );
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    try {
      await register({
        username: trimmedUser,
        password,
        email: email.trim(),
        phone: phone.trim() || undefined,
        displayName: displayName.trim() || trimmedUser,
        role,
        ...(role === "RENTER"
          ? {
              budget: budget ? Number(budget) : undefined,
              moveInDate: moveInDate || undefined,
            }
          : {
              companyName: companyName.trim() || undefined,
              officePhone: officePhone.trim() || undefined,
              licenseNumber: licenseNumber.trim() || undefined,
            }),
      });
      router.push(safeNext);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to create account. Please try again.")
      );
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Create your RentRoute account</CardTitle>
          <CardDescription>
            Choose whether you&apos;re searching for an apartment or managing buildings.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Role Selector */}
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium leading-none">
                Account Role
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label
                  htmlFor="role-renter"
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors",
                    role === "RENTER"
                      ? "border-primary bg-muted/60"
                      : "hover:bg-muted/30"
                  )}
                >
                  <input
                    id="role-renter"
                    type="radio"
                    name="role"
                    value="RENTER"
                    checked={role === "RENTER"}
                    onChange={() => setRole("RENTER")}
                    className="mt-0.5 accent-primary"
                  />
                  <div>
                    <div className="text-sm font-medium">Renter</div>
                    <div className="text-xs text-muted-foreground">
                      Save buildings, compare weekly commutes, request tours
                    </div>
                  </div>
                </label>

                <label
                  htmlFor="role-landlord"
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors",
                    role === "LANDLORD"
                      ? "border-primary bg-muted/60"
                      : "hover:bg-muted/30"
                  )}
                >
                  <input
                    id="role-landlord"
                    type="radio"
                    name="role"
                    value="LANDLORD"
                    checked={role === "LANDLORD"}
                    onChange={() => setRole("LANDLORD")}
                    className="mt-0.5 accent-primary"
                  />
                  <div>
                    <div className="text-sm font-medium">Landlord</div>
                    <div className="text-xs text-muted-foreground">
                      Claim buildings, post unit availability, handle inquiries
                    </div>
                  </div>
                </label>
              </div>
            </fieldset>

            {/* Core Identity Fields */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-username">Username *</Label>
                <Input
                  id="reg-username"
                  type="text"
                  autoComplete="username"
                  placeholder="e.g. mayalin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Cannot be changed later.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-displayname">Display Name</Label>
                <Input
                  id="reg-displayname"
                  type="text"
                  placeholder="e.g. Maya Lin"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-password">Password *</Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? (
                    <FiEyeOff className="h-4 w-4" />
                  ) : (
                    <FiEye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-email">Email (private) *</Label>
                <Input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-phone">Phone (private, optional)</Label>
                <Input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="(617) 555-0148"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            {/* Role-specific Optional Fields */}
            {role === "RENTER" ? (
              <div className="grid grid-cols-1 gap-4 rounded-lg border bg-muted/30 p-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-budget">Target Monthly Budget ($)</Label>
                  <Input
                    id="reg-budget"
                    type="number"
                    min={0}
                    step={50}
                    placeholder="e.g. 2200"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="text-right tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-movein">Target Move-In Date</Label>
                  <Input
                    id="reg-movein"
                    type="date"
                    value={moveInDate}
                    onChange={(e) => setMoveInDate(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-company">Company / Management Name</Label>
                  <Input
                    id="reg-company"
                    type="text"
                    placeholder="e.g. Fenway Properties LLC"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-office-phone">Public Office Phone</Label>
                    <Input
                      id="reg-office-phone"
                      type="tel"
                      placeholder="(617) 555-0199"
                      value={officePhone}
                      onChange={(e) => setOfficePhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-license">License # (optional)</Label>
                    <Input
                      id="reg-license"
                      type="text"
                      placeholder="e.g. MA-90412"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading
                ? "Creating account..."
                : `Create ${role === "RENTER" ? "Renter" : "Landlord"} Account`}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex justify-center text-sm text-muted-foreground">
          <p>
            Already have an account?{" "}
            <Link
              href={
                searchParams.get("next")
                  ? `/login?next=${encodeURIComponent(safeNext)}`
                  : "/login"
              }
              className="font-medium text-link underline-offset-4 hover:underline"
            >
              Log in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center p-6 text-sm text-muted-foreground">
          Loading...
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
