import type { Metadata } from "next";
import { API_BASE, endpointGroups } from "@/lib/api/endpoints";

export const metadata: Metadata = { title: "API Docs" };

const methodColor: Record<string, string> = {
  GET: "text-ok",
  POST: "text-x",
  PUT: "text-warn",
  PATCH: "text-warn",
  DELETE: "text-bad",
};

function Example({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-muted">{title}</p>
      <pre className="overflow-x-auto rounded-md border border-line bg-paper p-3 font-mono text-xs leading-relaxed">
        {body}
      </pre>
    </div>
  );
}

function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export default function DocsPage() {
  return (
    <div className="grid gap-10 lg:grid-cols-[12rem_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <nav aria-label="API sections" className="sticky top-20 space-y-1 text-sm">
          {endpointGroups.map((group) => (
            <a
              key={group.name}
              href={`#${slug(group.name)}`}
              className="block py-1 text-muted hover:text-ink"
            >
              {group.name}
            </a>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 space-y-10">
        <header className="space-y-4">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">API reference</h1>
          <p className="text-[15px] text-muted">
            Base URL <code className="font-mono text-ink">{API_BASE}</code>. Every response is JSON
            in one of two shapes:
          </p>
          <pre className="overflow-x-auto rounded-md border border-line bg-surface p-4 font-mono text-xs leading-relaxed">
            {`// success
{ "success": true, "data": { ... } }

// error
{ "success": false, "error": { "code": "INVALID_MOVE", "message": "Cell is occupied" } }`}
          </pre>
        </header>

        {endpointGroups.map((group) => (
          <section key={group.name} id={slug(group.name)} className="scroll-mt-20">
            <h2 className="mb-2 text-lg font-semibold">{group.name}</h2>
            <ul className="divide-y divide-line border-y border-line">
              {group.endpoints.map((e) => {
                const hasDetails = Boolean(e.request || e.response || e.errors);
                const summary = (
                  <>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span
                        className={`w-14 shrink-0 font-mono text-xs font-semibold ${methodColor[e.method]}`}
                      >
                        {e.method}
                      </span>
                      <code className="font-mono text-[13px] break-all">{e.path}</code>
                      {e.status !== "live" && (
                        <span className="text-xs text-muted">({e.status})</span>
                      )}
                    </div>
                    <p className="mt-1 text-[15px] sm:pl-[4.25rem]">{e.summary}</p>
                    {e.requirements.length > 0 && (
                      <p className="mt-1 font-mono text-[11px] text-muted sm:pl-[4.25rem]">
                        {e.requirements.join(" · ")}
                      </p>
                    )}
                  </>
                );
                return (
                  <li key={e.method + e.path}>
                    {hasDetails ? (
                      <details className="group">
                        <summary className="cursor-pointer list-none py-3 [&::-webkit-details-marker]:hidden">
                          {summary}
                          <span className="mt-1 block text-xs text-muted group-open:hidden sm:pl-[4.25rem]">
                            Show examples ↓
                          </span>
                        </summary>
                        <div className="space-y-3 pb-4 sm:pl-[4.25rem]">
                          {e.request && <Example title="Request body" body={e.request} />}
                          {e.response && (
                            <Example title="Response (the data field)" body={e.response} />
                          )}
                          {e.errors && (
                            <div>
                              <p className="mb-1 text-xs font-medium text-muted">Errors</p>
                              <ul className="list-disc space-y-0.5 pl-5 text-[13px]">
                                {e.errors.map((error) => (
                                  <li key={error}>{error}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </details>
                    ) : (
                      <div className="py-3">{summary}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
