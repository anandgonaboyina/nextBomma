'use client';

import { useState, useRef, useEffect } from 'react';

interface ChipAutocompleteProps {
  label: string;
  placeholder: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  lowercase?: boolean;
  allowCustom?: boolean;
  singleSelect?: boolean;
  chipColor?: 'blue' | 'indigo' | 'emerald' | 'amber';
}

const CHIP_STYLES = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
};

export default function ChipAutocomplete({
  label,
  placeholder,
  options,
  selected,
  onChange,
  lowercase = false,
  allowCustom = true,
  singleSelect = false,
  chipColor = 'blue',
}: ChipAutocompleteProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const normalizedSelected = selected.map((s) => s.toLowerCase());
  const trimmedQuery = query.trim();

  const filteredOptions = options
    .filter((opt) => !normalizedSelected.includes(opt.toLowerCase()))
    .filter((opt) =>
      trimmedQuery ? opt.toLowerCase().includes(trimmedQuery.toLowerCase()) : true
    )
    .slice(0, 12);

  const exactMatchExists =
    options.some((opt) => opt.toLowerCase() === trimmedQuery.toLowerCase()) ||
    normalizedSelected.includes(trimmedQuery.toLowerCase());

  const addItem = (rawValue: string) => {
    const cleaned = lowercase ? rawValue.trim().toLowerCase() : rawValue.trim();
    if (!cleaned) return;
    if (normalizedSelected.includes(cleaned.toLowerCase())) {
      setQuery('');
      return;
    }

    if (singleSelect) {
      onChange([cleaned]);
      setOpen(false);
    } else {
      onChange([...selected, cleaned]);
      setOpen(true);
    }
    setQuery('');
    inputRef.current?.focus();
  };

  const removeItem = (target: string) => {
    onChange(selected.filter((item) => item !== target));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        addItem(filteredOptions[0]);
      } else if (allowCustom && trimmedQuery) {
        addItem(trimmedQuery);
      }
    } else if (e.key === 'Backspace' && !query && selected.length > 0) {
      removeItem(selected[selected.length - 1]);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>

      <div
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
        className="min-h-[40px] w-full bg-white border border-gray-300 focus-within:border-blue-600 rounded-xl px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 cursor-text"
      >
        {selected.map((item) => (
          <span
            key={item}
            className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full border ${CHIP_STYLES[chipColor]}`}
          >
            {lowercase ? `#${item}` : item}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeItem(item);
              }}
              className="hover:opacity-70 font-bold leading-none ml-0.5"
              aria-label={`Remove ${item}`}
            >
              ×
            </button>
          </span>
        ))}

        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={selected.length === 0 ? placeholder : 'Type to add more...'}
          className="flex-1 min-w-[120px] bg-transparent text-sm text-gray-900 focus:outline-none py-0.5"
        />
      </div>

      {open && (filteredOptions.length > 0 || (allowCustom && trimmedQuery && !exactMatchExists)) && (
        <div className="absolute z-40 mt-1 w-full max-h-52 overflow-y-auto bg-white border border-gray-200 rounded-xl shadow-lg py-1">
          {filteredOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => addItem(opt)}
              className="w-full text-left px-3.5 py-2 text-xs sm:text-sm text-gray-800 hover:bg-blue-50 hover:text-blue-700 flex items-center justify-between"
            >
              <span>{lowercase ? `#${opt.toLowerCase()}` : opt}</span>
              <span className="text-[11px] text-gray-400">+ Add</span>
            </button>
          ))}

          {allowCustom && trimmedQuery && !exactMatchExists && (
            <button
              type="button"
              onClick={() => addItem(trimmedQuery)}
              className="w-full text-left px-3.5 py-2 text-xs sm:text-sm text-blue-600 font-medium hover:bg-blue-50 border-t border-gray-100"
            >
              + Create &ldquo;{lowercase ? trimmedQuery.toLowerCase() : trimmedQuery}&rdquo;
            </button>
          )}
        </div>
      )}
    </div>
  );
}