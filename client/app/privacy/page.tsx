import Link from "next/link";
import { FiArrowLeft, FiShield } from "react-icons/fi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
      >
        <FiArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <FiShield className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight">Privacy Policy</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Last updated: December 6, 2026
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Information We Collect</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            When you create a RentRoute account, we store your username, a
            bcrypt-hashed password (never stored or returned in plaintext),
            display name, bio, role (Renter or Landlord), private email address,
            and optional private phone number.
          </p>
          <p>
            For Renters, we store saved apartment buildings, regular
            destinations (address, coordinates, trip frequency, travel mode),
            cached commute durations, and submitted tour requests. For
            Landlords, we store claimed buildings, amenities, unit availability,
            and public business contact information.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            2. Public vs. Private Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Your personal email address, private phone number, saved
            destinations, and tour request details are never exposed to other
            visitors on public profile pages (<code>/profile/{"{uid}"}</code>).
            You can view and edit your private fields at any time from your own{" "}
            <Link href="/profile" className="text-primary hover:underline">
              Profile
            </Link>{" "}
            page.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            3. Sessions & Third-Party Services
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            RentRoute uses a single HTTP-only session cookie (
            <code>connect.sid</code>) to keep you signed in across page reloads.
            Logging out immediately destroys your server-side session.
          </p>
          <p>
            Address searches and place details are proxied through{" "}
            <strong>Geoapify</strong>, travel-time calculations through{" "}
            <strong>TravelTime</strong>, and map tiles through{" "}
            <strong>OpenStreetMap</strong>. Only search queries and coordinates
            are sent to these services — never your personal account details.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
