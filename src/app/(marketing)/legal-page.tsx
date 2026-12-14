import { Alert } from "@/components/ui/alert";

export function LegalPage({ title, children, draft = true }: { title: string; children: React.ReactNode; draft?: boolean }) {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-6 py-16 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_p]:leading-7 [&_p]:text-muted-foreground [&_li]:text-muted-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
      <h1 className="display text-5xl">{title}</h1>
      {draft && (
        <Alert tone="warning">
          Draft placeholder. This page must be written or reviewed by a qualified attorney before BUILD360 takes paying
          customers.
        </Alert>
      )}
      {children}
    </article>
  );
}
