'use client';

import { useState, useRef, useEffect, useMemo, useCallback } from 'react';

export interface MentionItem {
  id: string;
  type: 'partner' | 'invoice' | 'agreement';
  label: string;
  subtitle?: string;
  insertText: string;
}

export interface MentionCategory {
  type: 'partner' | 'invoice' | 'agreement';
  label: string;
  icon: React.ElementType;
  items: MentionItem[];
}

interface MentionInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  categories: MentionCategory[];
  className?: string;
}

const tagColors: Record<string, string> = {
  partner: 'bg-purple-500/20 text-purple-300 border border-purple-500/30',
  invoice: 'bg-blue-500/20 text-blue-300 border border-blue-500/30',
  agreement: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30',
};

export function MentionInput({ value, onChange, placeholder, categories, className }: MentionInputProps) {
  const [showDropdown, setShowDropdown] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionStartIndex, setMentionStartIndex] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Click-outside dismissal
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter categories by query
  const filteredCategories = useMemo(() => {
    return categories
      .map(cat => ({
        ...cat,
        items: cat.items.filter(item =>
          mentionQuery === '' ||
          item.label.toLowerCase().includes(mentionQuery.toLowerCase()) ||
          item.subtitle?.toLowerCase().includes(mentionQuery.toLowerCase())
        ),
      }))
      .filter(cat => cat.items.length > 0);
  }, [categories, mentionQuery]);

  // Flat list of all visible items for keyboard nav
  const flatItems = useMemo(() => {
    return filteredCategories.flatMap(c => c.items.slice(0, 5));
  }, [filteredCategories]);

  // Reset active index when filtered list changes
  useEffect(() => {
    setActiveIndex(0);
  }, [flatItems.length]);

  // Parse matched tags from current value
  const parsedTags = useMemo(() => {
    const allItems = categories.flatMap(c => c.items);
    return allItems.filter(item => value.includes(item.insertText));
  }, [value, categories]);

  const handleSelectItem = useCallback((item: MentionItem) => {
    if (mentionStartIndex === null) return;
    const before = value.slice(0, mentionStartIndex);
    const after = value.slice(mentionStartIndex + 1 + mentionQuery.length);
    const newValue = `${before}${item.insertText} ${after}`;
    onChange(newValue);
    setShowDropdown(false);
    setMentionQuery('');
    setMentionStartIndex(null);

    setTimeout(() => {
      if (inputRef.current) {
        const pos = before.length + item.insertText.length + 1;
        inputRef.current.focus();
        inputRef.current.setSelectionRange(pos, pos);
      }
    }, 0);
  }, [value, onChange, mentionStartIndex, mentionQuery]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    const cursorPos = e.target.selectionStart || 0;
    onChange(newValue);

    const textBeforeCursor = newValue.slice(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex >= 0) {
      const charBefore = lastAtIndex > 0 ? newValue[lastAtIndex - 1] : ' ';
      if (charBefore === ' ' || lastAtIndex === 0) {
        const query = textBeforeCursor.slice(lastAtIndex + 1);
        if (!query.includes(' ')) {
          setMentionStartIndex(lastAtIndex);
          setMentionQuery(query);
          setShowDropdown(true);
          return;
        }
      }
    }
    setShowDropdown(false);
    setMentionQuery('');
    setMentionStartIndex(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || flatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => Math.min(prev + 1, flatItems.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatItems[activeIndex]) {
        handleSelectItem(flatItems[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  };

  // Track flat index for rendering highlights
  let flatIdx = 0;

  return (
    <div ref={wrapperRef} className="relative">
      <input
        ref={inputRef}
        className={className}
        placeholder={placeholder}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />

      {/* Mention dropdown */}
      {showDropdown && filteredCategories.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-[#111B2E] border border-[#1E3A5F] rounded-xl shadow-lg overflow-hidden max-h-60 overflow-y-auto">
          {filteredCategories.map(cat => {
            const visibleItems = cat.items.slice(0, 5);
            return (
              <div key={cat.type}>
                <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-[#64748B] font-semibold bg-[#0B1426] flex items-center gap-1.5 sticky top-0">
                  <cat.icon className="w-3 h-3" />
                  {cat.label}
                </div>
                {visibleItems.map(item => {
                  const idx = flatIdx++;
                  return (
                    <button
                      key={item.id}
                      className={`w-full text-left px-4 py-2 text-sm text-[#F1F5F9] border-b border-[#1E3A5F]/30 last:border-0 flex items-center justify-between transition-colors ${
                        idx === activeIndex ? 'bg-white/10' : 'hover:bg-white/5'
                      }`}
                      onMouseDown={e => {
                        e.preventDefault();
                        handleSelectItem(item);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                    >
                      <span className="font-medium truncate">{item.label}</span>
                      {item.subtitle && (
                        <span className="text-[#64748B] text-xs ml-2 truncate max-w-[45%]">{item.subtitle}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Tag preview badges */}
      {parsedTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {parsedTags.map(tag => (
            <span
              key={tag.id}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${tagColors[tag.type]}`}
            >
              {tag.type === 'partner' ? 'Partner' : tag.type === 'invoice' ? 'Invoice' : 'Agreement'}:&nbsp;{tag.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
