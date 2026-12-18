import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  /** Lets the header hide what the open box covers. */
  onExpandedChange?: (expanded: boolean) => void;
}

// Must match the header's logo (h-10 w-10 = 2.5rem) plus its gap (gap-3 = 0.75rem).
const COLLAPSED_WIDTH = '2.5rem';
const EXPANDED_WIDTH = 'calc(100% - 3.25rem)';

/**
 * Sits at the right of the header as a search icon. On hover or click it
 * grows leftward, covering the title and email, until it reaches the logo.
 * It stays open while focused or holding text, and shrinks back otherwise.
 * Must be placed inside a `position: relative` header.
 */
export function SearchBox({ value, onChange, onExpandedChange }: SearchBoxProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const expanded = hovered || focused || value.length > 0;

  useEffect(() => {
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ width: expanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH }}
      className="absolute inset-y-0 right-0 z-10 flex items-center overflow-hidden rounded-xl border border-line bg-surface transition-[width] duration-300 ease-out focus-within:border-focus"
    >
      <button
        type="button"
        aria-label="Search"
        tabIndex={expanded ? -1 : 0}
        onClick={() => inputRef.current?.focus()}
        className="absolute inset-y-0 left-0 flex w-10 items-center justify-center text-fg-muted"
      >
        <Search className="h-4 w-4" />
      </button>

      <input
        ref={inputRef}
        type="search"
        value={value}
        placeholder="Search items"
        aria-label="Search items"
        tabIndex={expanded ? 0 : -1}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('');
            setHovered(false);
            inputRef.current?.blur();
          }
        }}
        className={`h-full w-full min-w-0 bg-transparent pr-9 pl-10 text-sm text-fg outline-none transition-opacity duration-200 placeholder:text-fg-faint [&::-webkit-search-cancel-button]:hidden ${
          expanded ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange('');
            inputRef.current?.focus();
          }}
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-fg-faint hover:text-fg-muted"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
