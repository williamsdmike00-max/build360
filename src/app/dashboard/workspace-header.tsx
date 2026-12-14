export function WorkspaceHeader({ title, guidance }: { title: string; guidance: string }) {
  return (
    <header>
      <p className="kicker mb-3">Business planning</p>
      <h1 className="display text-5xl leading-none">{title}</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">{guidance}</p>
    </header>
  );
}
