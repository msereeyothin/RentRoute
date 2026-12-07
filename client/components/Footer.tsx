import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 text-xs text-muted-foreground sm:px-6">
        <span>RentRoute</span>
        <div className="flex items-center gap-4">
          <Link href="/search" className="hover:text-foreground hover:underline">
            Apartments
          </Link>
          <Link href="/privacy" className="hover:text-foreground hover:underline">
            Privacy Policy
          </Link>
        </div>
      </div>
    </footer>
  );
}
