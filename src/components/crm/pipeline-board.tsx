"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/finance/decimal";
import { orderFor } from "@/lib/crm/board";
import { deleteDeal, moveDeal } from "@/app/dashboard/crm-actions";

export interface BoardStage {
  id: string;
  name: string;
  kind: "open" | "won" | "lost";
}
export interface BoardDeal {
  id: string;
  title: string;
  value: number | null;
  stage_id: string;
  sort_order: number;
  expected_close: string | null;
  contact_id: string | null;
  contact_name: string | null;
}

export function PipelineBoard({ stages, deals: initial, currency }: { stages: BoardStage[]; deals: BoardDeal[]; currency: string }) {
  const [deals, setDeals] = useState(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  // Take fresh server data when it arrives (adjusting state during render).
  const [synced, setSynced] = useState(initial);
  if (synced !== initial) {
    setSynced(initial);
    setDeals(initial);
  }

  const byStage = useMemo(() => {
    const map = new Map<string, BoardDeal[]>(stages.map((s) => [s.id, []]));
    for (const d of [...deals].sort((a, b) => a.sort_order - b.sort_order)) map.get(d.stage_id)?.push(d);
    return map;
  }, [deals, stages]);

  function move(dealId: string, stageId: string, beforeId: string | null) {
    const deal = deals.find((d) => d.id === dealId);
    if (!deal || beforeId === dealId) return;
    const column = (byStage.get(stageId) ?? []).filter((d) => d.id !== dealId);
    const sortOrder = orderFor(column, beforeId);
    const previous = deals;
    setDeals((ds) => ds.map((d) => (d.id === dealId ? { ...d, stage_id: stageId, sort_order: sortOrder } : d)));
    setError(null);
    start(async () => {
      const res = await moveDeal(dealId, stageId, sortOrder);
      if (res?.error) {
        setDeals(previous);
        setError(res.error);
      }
    });
  }

  function remove(dealId: string) {
    const previous = deals;
    setDeals((ds) => ds.filter((d) => d.id !== dealId));
    start(async () => {
      const res = await deleteDeal(dealId);
      if (res?.error) {
        setDeals(previous);
        setError(res.error);
      }
    });
  }

  const money = (v: number) => formatMoney(v, currency);

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="-mx-4 overflow-x-auto px-4 pb-4 lg:-mx-10 lg:px-10">
        <div className="flex min-w-max gap-4">
          {stages.map((stage) => {
            const column = byStage.get(stage.id) ?? [];
            const total = column.reduce((sum, d) => sum + (d.value ?? 0), 0);
            return (
              <section
                key={stage.id}
                aria-label={`${stage.name}, ${column.length} deals`}
                className={cn("flex w-72 shrink-0 flex-col border border-border bg-card", overStage === stage.id && "border-rule bg-muted/50")}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverStage(stage.id);
                }}
                onDragLeave={() => setOverStage((s) => (s === stage.id ? null : s))}
                onDrop={(e) => {
                  e.preventDefault();
                  setOverStage(null);
                  const id = e.dataTransfer.getData("text/plain") || dragId;
                  if (id) move(id, stage.id, null);
                }}
              >
                <header className="border-b border-rule px-4 py-3">
                  <p className={cn("kicker", stage.kind === "won" && "text-gold")}>{stage.name}</p>
                  <p className="mt-1 flex items-baseline justify-between text-xs text-muted-foreground">
                    <span>
                      {column.length} {column.length === 1 ? "deal" : "deals"}
                    </span>
                    <span className="num text-sm text-foreground">{money(total)}</span>
                  </p>
                </header>
                <ol className="flex min-h-32 flex-1 flex-col gap-2 p-2">
                  {column.map((d) => (
                    <li
                      key={d.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", d.id);
                        e.dataTransfer.effectAllowed = "move";
                        setDragId(d.id);
                      }}
                      onDragEnd={() => setDragId(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setOverStage(null);
                        const id = e.dataTransfer.getData("text/plain") || dragId;
                        if (id) move(id, stage.id, d.id);
                      }}
                      className={cn(
                        "group cursor-grab border border-border bg-background p-3 text-sm active:cursor-grabbing",
                        dragId === d.id && "opacity-40",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium leading-snug">{d.title}</p>
                        <button
                          type="button"
                          onClick={() => remove(d.id)}
                          className="text-muted-foreground opacity-0 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                          aria-label={`Delete deal ${d.title}`}
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                      {d.contact_id && (
                        <Link href={`/dashboard/contacts/${d.contact_id}`} className="mt-1 block truncate text-xs text-muted-foreground underline-offset-4 hover:underline">
                          {d.contact_name}
                        </Link>
                      )}
                      <div className="mt-3 flex items-end justify-between gap-2">
                        <span className="num text-sm">{d.value != null ? money(d.value) : "No value"}</span>
                        {d.expected_close && (
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            {new Date(`${d.expected_close}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </span>
                        )}
                      </div>
                      <label className="sr-only" htmlFor={`move-${d.id}`}>
                        Move {d.title} to stage
                      </label>
                      <select
                        id={`move-${d.id}`}
                        value={d.stage_id}
                        onChange={(e) => move(d.id, e.target.value, null)}
                        className="mt-2 w-full border-0 border-t border-border bg-transparent pt-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground focus-visible:outline-none"
                      >
                        {stages.map((s) => (
                          <option key={s.id} value={s.id}>
                            Move to: {s.name}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                  {column.length === 0 && <li className="m-auto px-4 text-center text-xs text-muted-foreground">Drag a deal here</li>}
                </ol>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
