import type { ComponentProps, ReactNode } from "react";

/** A plain bordered panel. Used sparingly: most screens separate content with rules instead. */
export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return (
    <div
      className={`rounded-lg border border-line bg-surface p-4 sm:p-5 ${className}`}
      {...props}
    />
  );
}

/** A titled block separated from the previous one by a rule. */
export function Section({
  title,
  aside,
  children,
  className = "",
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`border-t border-line pt-5 ${className}`}>
      {(title || aside) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}
