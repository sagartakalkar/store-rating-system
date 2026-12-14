import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

interface SortableHeaderProps {
  label: string;
  field: string;
  currentSortBy: string;
  currentSortDir: 'asc' | 'desc';
  onSort: (field: string) => void;
  align?: 'left' | 'right';
}

export function SortableHeader({
  label,
  field,
  currentSortBy,
  currentSortDir,
  onSort,
  align = 'left',
}: SortableHeaderProps) {
  const isActive = currentSortBy === field;

  return (
    <th
      scope="col"
      className={`px-4 py-3 text-xs font-semibold tracking-wide text-slate-600 select-none ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-1 py-0.5 transition-colors hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
          isActive ? 'text-slate-950' : 'text-slate-600'
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          currentSortDir === 'asc' ? (
            <ArrowUp className="h-3.5 w-3.5 text-slate-900" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5 text-slate-900" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        )}
      </button>
    </th>
  );
}
