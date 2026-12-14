/** Sort order for a card dropped before `beforeId` (or at the end) of a column sorted ascending. */
export function orderFor(column: { id: string; sort_order: number }[], beforeId: string | null): number {
  if (column.length === 0) return 0;
  if (beforeId === null) return column[column.length - 1].sort_order + 1;
  const idx = column.findIndex((d) => d.id === beforeId);
  if (idx === -1) return column[column.length - 1].sort_order + 1;
  if (idx === 0) return column[0].sort_order - 1;
  return (column[idx - 1].sort_order + column[idx].sort_order) / 2;
}
