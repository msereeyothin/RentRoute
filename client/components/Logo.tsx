import { cn } from "@/lib/utils";

/**
 * RentRoute wordmark. Size it with a font-size class (e.g. `text-[26px]`).
 * The text is drawn four times (outline, rim, fill, shine); only the wrapper
 * is exposed to assistive tech.
 */
export default function Logo({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="RentRoute" className={cn("rr-logo", className)}>
      <span className="rr-logo-outline" aria-hidden="true">RentRoute</span>
      <span className="rr-logo-rim" aria-hidden="true">RentRoute</span>
      <span className="rr-logo-fill" aria-hidden="true">RentRoute</span>
      <span className="rr-logo-shine" aria-hidden="true">RentRoute</span>
    </span>
  );
}
