import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center sm:py-24">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">This page is not on the board</h1>
      <p className="text-muted">The link may be old, or the game may have been removed.</p>
      <div className="flex justify-center gap-2 pt-2">
        <ButtonLink href="/">Home</ButtonLink>
        <ButtonLink href="/play" variant="secondary">
          Play
        </ButtonLink>
      </div>
    </div>
  );
}
