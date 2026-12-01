'use client';

import { useEffect, useRef, useState } from 'react';
import { UserProfile } from '@/data/presets';

type TabKey = 'explore' | 'add' | 'lists' | 'settings';

interface BottomPillNavProps {
  activeTab: TabKey;
  user: UserProfile | null;
  onSelect: (tab: TabKey) => void;
}

export default function BottomPillNav({
  activeTab,
  user,
  onSelect,
}: BottomPillNavProps) {
  const btnRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({
    explore: null,
    add: null,
    lists: null,
    settings: null,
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
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [activeTab, user]);

  const baseBtn =
    'relative z-10 flex items-center justify-center gap-1.5 h-9 px-3.5 sm:px-4 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 shrink-0';

  return (
    <nav
      aria-label="Floating navigation"
      className="fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 max-w-full"
    >
      <div className="relative inline-flex items-center gap-1 sm:gap-1.5 bg-white/95 backdrop-blur-md border border-gray-200 shadow-xl shadow-gray-900/10 rounded-full p-1.5 sm:px-2 sm:py-1.5">
        {/* Sliding Active Pill */}
        {pill.ready && (
          <span
            aria-hidden="true"
            style={{
              transform: `translateX(${pill.left}px)`,
              width: `${pill.width}px`,
            }}
            className={`absolute top-1.5 bottom-1.5 left-0 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              activeTab === 'add' ? 'bg-blue-600 shadow-xs' : 'bg-gray-900'
            }`}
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
          className={`${baseBtn} ${
            activeTab === 'explore'
              ? 'text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <svg
            className="w-4 h-4 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <circle cx="11" cy="11" r="8" />
            <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
          </svg>
          <span className="hidden sm:inline">Explore</span>
        </button>

        {/* + Add */}
        <button
          ref={(el) => {
            btnRefs.current.add = el;
          }}
          type="button"
          aria-label="Add"
          onClick={() => onSelect('add')}
          className={`${baseBtn} ${
            activeTab === 'add'
              ? 'text-white'
              : 'text-blue-600 hover:text-blue-700'
          }`}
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
          <span className="hidden md:inline">Add</span>
        </button>

        {/* My Lists */}
        <button
          ref={(el) => {
            btnRefs.current.lists = el;
          }}
          type="button"
          aria-label="My Lists"
          onClick={() => onSelect('lists')}
          className={`${baseBtn} ${
            activeTab === 'lists'
              ? 'text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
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
          <span className="hidden sm:inline">My Lists</span>
        </button>

        {/* Settings / Profile */}
        <button
          ref={(el) => {
            btnRefs.current.settings = el;
          }}
          type="button"
          aria-label={user ? 'Settings' : 'Sign In'}
          onClick={() => onSelect('settings')}
          className={`relative z-10 flex items-center justify-center gap-1.5 h-9 px-2.5 sm:pl-2 sm:pr-3.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 shrink-0 ${
            activeTab === 'settings'
              ? 'text-white'
              : 'text-gray-700 hover:text-gray-900'
          }`}
        >
          {user?.avatar?.url ? (
            <img
              src={user.avatar.url}
              alt={user.username}
              className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover shrink-0"
            />
          ) : (
            <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-blue-100 text-blue-700 text-[11px] sm:text-xs font-bold flex items-center justify-center shrink-0">
              {user ? user.username?.[0]?.toUpperCase() || '?' : '👤'}
            </span>
          )}
          <span className="hidden sm:inline">
            {user ? 'Settings' : 'Sign In'}
          </span>
        </button>
      </div>
    </nav>
  );
}
