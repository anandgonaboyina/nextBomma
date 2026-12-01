'use client';

import { useEffect, useRef, useState } from 'react';

export type NavTabKey = 'explore' | 'add' | 'lists';

interface BottomPillNavProps {
  activeTab: NavTabKey;
  theme?: 'light' | 'dark';
  onSelect: (tab: NavTabKey) => void;
}

export default function BottomPillNav({
  activeTab,
  theme = 'dark',
  onSelect,
}: BottomPillNavProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<NavTabKey, HTMLButtonElement | null>>({
    explore: null,
    add: null,
    lists: null,
  });

  const [pill, setPill] = useState({ left: 0, width: 0, ready: false });

  useEffect(() => {
    const updatePill = () => {
      const el = btnRefs.current[activeTab];
      if (!el) return;
      setPill({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: true,
      });
    };

    updatePill();
    const raf = requestAnimationFrame(updatePill);

    const observer = new ResizeObserver(updatePill);
    if (containerRef.current) observer.observe(containerRef.current);
    window.addEventListener('resize', updatePill);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', updatePill);
    };
  }, [activeTab]);

  const isDarkTheme = theme === 'dark';

  const shellClass = isDarkTheme
    ? 'bg-white/95 border-[#e1e4f3] shadow-[0_14px_34px_-10px_rgba(0,0,0,0.85)]'
    : 'bg-[#141833]/95 border-[#272d57] shadow-[0_14px_34px_-10px_rgba(20,23,43,0.45)]';

  const activePillClass =
    activeTab === 'add'
      ? isDarkTheme
        ? 'bg-[#5b4bff]'
        : 'bg-[#8b7dff]'
      : isDarkTheme
        ? 'bg-[#14172b]'
        : 'bg-white';

  const getBtnTextClass = (tab: NavTabKey) => {
    if (activeTab === tab) {
      if (tab === 'add') return 'text-white';
      return isDarkTheme ? 'text-white' : 'text-[#14172b]';
    }
    if (tab === 'add') {
      return isDarkTheme
        ? 'text-[#4033d6] hover:text-[#281eb8]'
        : 'text-[#bcb5ff] hover:text-white';
    }
    return isDarkTheme
      ? 'text-[#555b7d] hover:text-[#14172b]'
      : 'text-[#a4aad1] hover:text-white';
  };

  const baseBtn =
    'relative z-10 flex items-center justify-center gap-1.5 h-9 px-3.5 sm:px-5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 shrink-0 cursor-pointer';

  return (
    <nav
      aria-label="Floating navigation"
      className="fixed inset-x-0 bottom-4 sm:bottom-5 z-50 flex justify-center pointer-events-none px-3"
    >
      <div
        ref={containerRef}
        className={`pointer-events-auto relative inline-flex items-center justify-center gap-1 sm:gap-1.5 backdrop-blur-md border rounded-full p-1.5 transition-colors duration-300 ${shellClass}`}
      >
        {/* Sliding Active Pill */}
        {pill.ready && (
          <span
            aria-hidden="true"
            style={{
              transform: `translateX(${pill.left}px)`,
              width: `${pill.width}px`,
            }}
            className={`absolute top-1.5 bottom-1.5 left-0 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${activePillClass}`}
          />
        )}

        {/* Explore */}
        <button
          ref={(el) => {
            btnRefs.current.explore = el;
          }}
          type="button"
          aria-label="Explore"
          onClick={() => onSelect('explore')}
          className={`${baseBtn} ${getBtnTextClass('explore')}`}
        >
          <svg
            className="w-4 h-4 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="M21 21l-4.3-4.3" />
          </svg>
          <span>Explore</span>
        </button>

        {/* + Add */}
        <button
          ref={(el) => {
            btnRefs.current.add = el;
          }}
          type="button"
          aria-label="Add"
          onClick={() => onSelect('add')}
          className={`${baseBtn} ${getBtnTextClass('add')}`}
        >
          <svg
            className="w-4 h-4 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" d="M12 5v14M5 12h14" />
          </svg>
          <span>Add</span>
        </button>

        {/* My Lists */}
        <button
          ref={(el) => {
            btnRefs.current.lists = el;
          }}
          type="button"
          aria-label="My Lists"
          onClick={() => onSelect('lists')}
          className={`${baseBtn} ${getBtnTextClass('lists')}`}
        >
          <svg
            className="w-4 h-4 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"
            />
          </svg>
          <span>My Lists</span>
        </button>
      </div>
    </nav>
  );
}