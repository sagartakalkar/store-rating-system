import { useState } from 'react';
import { Star } from 'lucide-react';

interface StarRatingDisplayProps {
  rating: number | null;
  count?: number;
  emptyLabel?: string;
}

export function StarRatingDisplay({
  rating,
  count,
  emptyLabel = 'No ratings yet',
}: StarRatingDisplayProps) {
  if (rating === null || rating === undefined) {
    return <span className="text-xs text-slate-400">{emptyLabel}</span>;
  }

  return (
    <div className="inline-flex items-center gap-2 tabular-nums">
      <div className="inline-flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = rating >= star - 0.25;
          return (
            <Star
              key={star}
              className={`h-3.5 w-3.5 ${
                filled ? 'fill-amber-500 text-amber-500' : 'fill-slate-100 text-slate-300'
              }`}
            />
          );
        })}
      </div>
      <span className="font-mono text-xs font-semibold text-slate-900">
        {rating.toFixed(2)}
      </span>
      {typeof count === 'number' && (
        <span className="text-xs text-slate-500">({count})</span>
      )}
    </div>
  );
}

interface StarRatingInputProps {
  value: number | null;
  onChange: (value: number) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

export function StarRatingInput({
  value,
  onChange,
  disabled = false,
  size = 'md',
}: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const activeValue = hovered ?? value ?? 0;
  const iconClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div
      className="inline-flex items-center gap-1"
      onMouseLeave={() => setHovered(null)}
      role="radiogroup"
      aria-label="Select rating from 1 to 5"
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const isLit = activeValue >= star;
        return (
          <button
            key={star}
            type="button"
            disabled={disabled}
            onMouseEnter={() => !disabled && setHovered(star)}
            onClick={() => !disabled && onChange(star)}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
            aria-checked={value === star}
            role="radio"
            className="rounded p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Star
              className={`${iconClass} transition-colors ${
                isLit
                  ? 'fill-amber-500 text-amber-500'
                  : 'fill-transparent text-slate-300 hover:text-amber-400'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
