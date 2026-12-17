import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-start justify-center gap-4 px-4 py-16 sm:px-6">
      <p className="font-mono text-xs font-medium tracking-widest text-muted-foreground uppercase">
        404 • Route Not Found
      </p>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        This page could not be found
      </h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        The requested resource does not exist or may have moved during an ongoing
        release phase.
      </p>
      <Button asChild className="mt-2">
        <Link href="/">Return to Dapper Drop</Link>
      </Button>
    </div>
  );
}
