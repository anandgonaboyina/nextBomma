'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import AuthModal from '@/components/AuthModal';
import AddMediaModal from '@/components/AddMediaModal';
import MediaDetailModal from '@/components/MediaDetailModal';
import ProfileSettingsModal from '@/components/ProfileSettingsModal';
import BottomPillNav, { NavTabKey } from '@/components/BottomPillNav';
import AboutModal from '@/components/AboutModal';
import {
  MediaItem,
  MediaType,
  STATUS_LABELS,
  TYPE_LABELS,
  UserProfile,
  WatchlistEntry,
} from '@/data/presets';

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');

type Theme = 'light' | 'dark';
type SortKey = 'taste' | 'rating' | 'recent' | 'year';

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: 'taste', label: 'Your taste' },
  { id: 'rating', label: 'Highest rated' },
  { id: 'recent', label: 'Newly added' },
  { id: 'year', label: 'Release year' },
];

const TYPE_TABS = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'anime', label: 'Anime' },
  { id: 'web_series', label: 'Web Series' },
] as const;

interface FilterMeta {
  categories: { name: string; count: number }[];
  tags: { name: string; count: number }[];
  languages: { name: string; count: number }[];
  years: { year: number; count: number }[];
}

interface UserSearchResult {
  username: string;
  avatarUrl?: string;
  role?: 'user' | 'admin';
  publicCount: number;
}

interface PublicUserProfileData {
  username: string;
  avatar?: { url: string; publicId?: string };
  role?: 'user' | 'admin';
  preferences?: {
    languages: string[];
    categories: string[];
    tags: string[];
  };
  publicList: WatchlistEntry[];
}

/* ========================================================================== */
/* THEME + MOTION STYLES (scoped to .nb-root)                                 */
/* ========================================================================== */
const THEME_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=DM+Sans:opsz,wght@9..40,400..700&display=swap');

.nb-root{
  font-family:'DM Sans',system-ui,-apple-system,sans-serif;
  background:var(--bg); color:var(--text);
  transition:background-color .4s ease,color .4s ease;
}
.nb-root *{ -webkit-tap-highlight-color:transparent; }
.nb-display{ font-family:'Bricolage Grotesque','DM Sans',system-ui,sans-serif; letter-spacing:-.02em; }
.nb-text{ color:var(--text); } .nb-muted{ color:var(--muted); } .nb-faint{ color:var(--faint); }
.nb-accent-text{ color:var(--accent-text); } .nb-star{ color:var(--star); }
.nb-scroll{ overflow-x:auto; scrollbar-width:none; -webkit-overflow-scrolling:touch; }
.nb-scroll::-webkit-scrollbar{ display:none; }

/* ambient page background */
.nb-ambient{ position:fixed; inset:0; z-index:0; pointer-events:none; overflow:hidden; }
.nb-ambient i{ position:absolute; border-radius:50%; filter:blur(90px); opacity:calc(var(--orb-op) * .55); }
.nb-ambient i:nth-child(1){ width:46vmax; height:46vmax; left:-14vmax; top:-16vmax; background:var(--orb-a); animation:nb-drift 26s ease-in-out infinite alternate; }
.nb-ambient i:nth-child(2){ width:38vmax; height:38vmax; right:-12vmax; top:20vh; background:var(--orb-b); animation:nb-drift 32s ease-in-out infinite alternate-reverse; }
.nb-ambient i:nth-child(3){ width:34vmax; height:34vmax; left:30vw; bottom:-20vmax; background:var(--orb-c); animation:nb-drift 38s ease-in-out infinite alternate; }

/* surfaces */
.nb-panel{ background:var(--surface); border:1px solid var(--border); border-radius:22px; box-shadow:var(--shadow); transition:background-color .4s,border-color .4s; }
.nb-glass{ background:var(--glass); backdrop-filter:blur(16px) saturate(1.4); -webkit-backdrop-filter:blur(16px) saturate(1.4); border-bottom:1px solid var(--border); }
.nb-divider{ border-top:1px solid var(--border); }

/* inputs & buttons */
.nb-input{ width:100%; background:var(--surface-2); border:1px solid var(--border); color:var(--text); border-radius:14px; padding:.6rem .9rem; font-size:14px; outline:none; transition:border-color .2s, box-shadow .2s, background-color .2s; }
.nb-input::placeholder{ color:var(--faint); }
.nb-input:focus{ border-color:var(--accent); box-shadow:0 0 0 3px var(--accent-soft); }
.nb-input option{ background:var(--surface); color:var(--text); }
.nb-root input[type='range']{ accent-color:var(--accent); }
.nb-btn{ display:inline-flex; align-items:center; justify-content:center; gap:.4rem; border-radius:14px; font-weight:600; font-size:13px; padding:.55rem .95rem; transition:transform .15s, background-color .2s, border-color .2s, opacity .2s; cursor:pointer; }
.nb-btn:active{ transform:scale(.96); }
.nb-btn:disabled{ opacity:.4; cursor:not-allowed; }
.nb-btn-primary{ background:var(--accent); color:#fff; box-shadow:0 8px 20px -10px var(--accent); }
.nb-btn-primary:hover{ filter:brightness(1.08); }
.nb-btn-ghost{ background:var(--surface-2); color:var(--text); border:1px solid var(--border); }
.nb-btn-ghost:hover{ border-color:var(--accent); }
.nb-icon-btn{ width:34px; height:34px; border-radius:50%; display:grid; place-items:center; background:var(--surface-2); border:1px solid var(--border); color:var(--text); transition:transform .2s, border-color .2s; cursor:pointer; }
@media (min-width:640px){ .nb-icon-btn{ width:38px; height:38px; } }
.nb-icon-btn:hover{ border-color:var(--accent); transform:rotate(14deg); }
.nb-icon-btn svg{ animation:nb-spin-in .45s cubic-bezier(.2,.8,.2,1); }

/* chips */
.nb-chip{ display:inline-flex; align-items:center; gap:.3rem; flex-shrink:0; white-space:nowrap; padding:.34rem .8rem; border-radius:999px; font-size:12.5px; font-weight:600; border:1px solid var(--border); background:var(--surface); color:var(--muted); transition:background-color .2s, color .2s, border-color .2s, transform .15s; cursor:pointer; }
.nb-chip:hover{ border-color:var(--accent); color:var(--text); }
.nb-chip:active{ transform:scale(.95); }
.nb-chip.is-active{ background:var(--accent); border-color:var(--accent); color:#fff; }
.nb-chip small{ opacity:.65; font-size:11px; font-weight:500; }
.nb-pill{ display:inline-block; font-size:10.5px; font-weight:600; padding:.12rem .45rem; border-radius:6px; }
.nb-pill-cat{ background:var(--amber-bg); color:var(--amber-text); }
.nb-pill-tag{ background:var(--accent-soft); color:var(--accent-text); }
.nb-pill-ok{ background:var(--ok-bg); color:var(--ok-text); }

/* segmented control with sliding indicator */
.nb-seg{ position:relative; display:grid; grid-template-columns:repeat(4,1fr); padding:3px; border-radius:14px; background:var(--surface-2); border:1px solid var(--border); }
.nb-seg-ind{ position:absolute; top:3px; bottom:3px; left:3px; width:calc((100% - 6px) / 4); border-radius:11px; background:var(--surface); box-shadow:var(--shadow); transition:transform .38s cubic-bezier(.3,1.3,.5,1); }
.nb-seg button{ position:relative; z-index:1; padding:.4rem .65rem; font-size:12.5px; font-weight:600; color:var(--muted); border-radius:11px; transition:color .2s; white-space:nowrap; cursor:pointer; }
@media (min-width:640px){ .nb-seg button{ font-size:13px; padding:.42rem .9rem; } }
.nb-seg button.is-active{ color:var(--text); }

/* media cards */
.nb-card{ position:relative; display:flex; flex-direction:column; justify-content:space-between; background:var(--surface); border:1px solid var(--border); border-radius:18px; overflow:hidden; box-shadow:var(--shadow);
  transition:transform .3s cubic-bezier(.2,.8,.2,1), border-color .25s, box-shadow .3s, background-color .4s;
  animation:nb-rise .55s cubic-bezier(.2,.8,.2,1) both; animation-delay:calc(min(var(--i,0),11) * 40ms); }
.nb-card:hover{ transform:translateY(-5px); border-color:var(--accent); box-shadow:0 18px 38px -18px var(--accent); }
.nb-card:focus-visible, .nb-tcard:focus-visible, .nb-chip:focus-visible, .nb-btn:focus-visible, .nb-icon-btn:focus-visible{ outline:2px solid var(--accent); outline-offset:2px; }
.nb-banner{ position:relative; overflow:hidden; background:linear-gradient(135deg,#1e2559,#3a2d8f 55%,#7a2d7a); }
.nb-img{ transition:transform .6s cubic-bezier(.2,.8,.2,1); }
.nb-card:hover .nb-img, .nb-tcard:hover .nb-img{ transform:scale(1.08); }
.nb-initial{ position:absolute; inset:0; display:grid; place-items:center; font-size:54px; font-weight:800; color:rgba(255,255,255,.16); }
.nb-badge{ position:absolute; font-size:10px; font-weight:700; padding:.18rem .5rem; border-radius:8px; background:rgba(8,10,22,.72); color:#fff; backdrop-filter:blur(6px); }
.nb-badge-star{ color:#ffc24d; font-size:11.5px; }
.nb-card-title{ transition:color .2s; }
.nb-card:hover .nb-card-title{ color:var(--accent-text); }

/* skeletons */
.nb-skel{ background:linear-gradient(100deg,var(--surface-2) 30%,var(--border) 50%,var(--surface-2) 70%); background-size:220% 100%; animation:nb-shimmer 1.4s linear infinite; border-radius:14px; }

/* TOP RATED FOR YOUR TASTE */
.nb-taste{ position:relative; overflow:hidden; isolation:isolate; border-radius:24px; border:1px solid var(--border); background:linear-gradient(135deg,var(--taste-a),var(--taste-b)); box-shadow:var(--shadow); transition:background .4s; }
@media (min-width:640px){ .nb-taste{ border-radius:28px; } }
.nb-taste::before{ content:''; position:absolute; inset:0; z-index:-1; background-image:radial-gradient(var(--faint) 1px,transparent 1.2px); background-size:24px 24px; opacity:.22; mask-image:linear-gradient(to bottom,#000,transparent 85%); -webkit-mask-image:linear-gradient(to bottom,#000,transparent 85%); }
.nb-taste .orb{ position:absolute; z-index:-1; border-radius:50%; filter:blur(60px); opacity:var(--orb-op); }
.nb-taste .orb.o1{ width:340px; height:340px; left:-80px; top:-120px; background:var(--orb-a); animation:nb-drift 14s ease-in-out infinite alternate; }
.nb-taste .orb.o2{ width:300px; height:300px; right:-60px; top:20px; background:var(--orb-b); animation:nb-drift 18s ease-in-out infinite alternate-reverse; }
.nb-taste .orb.o3{ width:260px; height:260px; left:40%; bottom:-140px; background:var(--orb-c); animation:nb-drift 22s ease-in-out infinite alternate; }
.nb-sparkle{ display:inline-grid; place-items:center; width:34px; height:34px; border-radius:12px; background:linear-gradient(135deg,var(--accent),var(--accent-2)); color:#fff; animation:nb-pulse 3s ease-in-out infinite; }
.nb-tcard{ --mx:50%; --my:50%; position:relative; display:flex; flex-direction:column; text-align:left; background:var(--surface); border:1px solid var(--border); border-radius:20px; overflow:hidden; cursor:pointer;
  box-shadow:var(--shadow); transition:transform .35s cubic-bezier(.2,.8,.2,1), box-shadow .35s, border-color .25s;
  animation:nb-pop .7s cubic-bezier(.2,1.1,.3,1) both; animation-delay:calc(var(--i,0) * 90ms + 120ms); }
.nb-tcard::after{ content:''; position:absolute; inset:0; pointer-events:none; opacity:0; transition:opacity .3s; background:radial-gradient(240px circle at var(--mx) var(--my), rgba(139,125,255,.32), transparent 65%); }
.nb-tcard:hover{ transform:translateY(-8px) scale(1.02); border-color:var(--accent); box-shadow:0 26px 44px -20px var(--accent); }
.nb-tcard:hover::after{ opacity:1; }
.nb-rank{ font-size:48px; line-height:1; font-weight:800; color:transparent; -webkit-text-stroke:1.6px rgba(255,255,255,.92); text-shadow:0 4px 16px rgba(0,0,0,.45); }
.nb-ring{ --p:70; width:36px; height:36px; border-radius:50%; display:grid; place-items:center; background:conic-gradient(var(--star) calc(var(--p) * 1%), rgba(255,255,255,.22) 0); }
.nb-ring > span{ width:28px; height:28px; border-radius:50%; background:rgba(8,10,22,.88); color:#fff; font-size:10.5px; font-weight:700; display:grid; place-items:center; }
.nb-rail{ display:flex; gap:.85rem; overflow-x:auto; scroll-snap-type:x mandatory; scrollbar-width:none; padding:.5rem .25rem 1rem; margin:0 -.25rem; }
.nb-rail::-webkit-scrollbar{ display:none; }
.nb-rail > *{ scroll-snap-align:start; flex:0 0 46%; }
@media (min-width:640px){ .nb-rail > *{ flex-basis:30%; } }
@media (min-width:1024px){ .nb-rail{ overflow:visible; display:grid; grid-template-columns:repeat(6,1fr); } .nb-rail > *{ flex:none; } }

/* filter sheet (bottom sheet on mobile, side drawer on desktop) */
.nb-scrim{ position:fixed; inset:0; z-index:50; background:var(--scrim); backdrop-filter:blur(4px); animation:nb-fade .25s ease both; }
.nb-sheet{ position:fixed; z-index:60; left:0; right:0; bottom:0; max-height:88vh; display:flex; flex-direction:column; background:var(--surface); color:var(--text); border:1px solid var(--border); border-bottom:0; border-radius:28px 28px 0 0; box-shadow:0 -20px 60px -20px rgba(0,0,0,.5); animation:nb-sheet-up .38s cubic-bezier(.2,.9,.25,1) both; }
@media (min-width:1024px){
  .nb-sheet{ left:auto; top:0; width:430px; max-height:none; border-radius:28px 0 0 28px; border-bottom:1px solid var(--border); border-right:0; animation:nb-slide-in .38s cubic-bezier(.2,.9,.25,1) both; }
}
.nb-grabber{ width:42px; height:5px; border-radius:99px; background:var(--border); margin:10px auto 0; }
@media (min-width:1024px){ .nb-grabber{ display:none; } }
.nb-sheet-foot{ padding:.9rem 1.1rem calc(.9rem + env(safe-area-inset-bottom)); border-top:1px solid var(--border); background:var(--surface); }

/* toast */
.nb-toast{ position:fixed; left:50%; bottom:92px; transform:translateX(-50%); z-index:70; background:var(--text); color:var(--bg); padding:.7rem 1.1rem; border-radius:14px; font-size:13px; font-weight:600; box-shadow:var(--shadow); animation:nb-toast 4s ease both; max-width:90vw; }

/* keyframes */
@keyframes nb-rise{ from{ opacity:0; transform:translateY(14px); } to{ opacity:1; transform:none; } }
@keyframes nb-pop{ from{ opacity:0; transform:translateY(30px) scale(.92) rotate(-1.5deg); } to{ opacity:1; transform:none; } }
@keyframes nb-fade{ from{ opacity:0; } to{ opacity:1; } }
@keyframes nb-sheet-up{ from{ transform:translateY(100%); } to{ transform:none; } }
@keyframes nb-slide-in{ from{ transform:translateX(100%); } to{ transform:none; } }
@keyframes nb-drift{ from{ transform:translate3d(0,0,0) scale(1); } to{ transform:translate3d(8vw,6vh,0) scale(1.18); } }
@keyframes nb-shimmer{ from{ background-position:120% 0; } to{ background-position:-120% 0; } }
@keyframes nb-pulse{ 0%,100%{ transform:scale(1) rotate(0); } 50%{ transform:scale(1.1) rotate(8deg); } }
@keyframes nb-spin-in{ from{ transform:rotate(-120deg) scale(.4); opacity:0; } to{ transform:none; opacity:1; } }
@keyframes nb-toast{ 0%{ opacity:0; transform:translate(-50%,16px); } 8%,88%{ opacity:1; transform:translate(-50%,0); } 100%{ opacity:0; transform:translate(-50%,8px); } }

@media (prefers-reduced-motion:reduce){
  .nb-root *, .nb-root *::before, .nb-root *::after{ animation-duration:.001ms !important; animation-iteration-count:1 !important; transition-duration:.001ms !important; }
}
`;

/* ========================================================================== */
/* SMALL PRESENTATIONAL HELPERS                                                */
/* ========================================================================== */
function Icon({ name, size = 17 }: { name: 'search' | 'sliders' | 'sun' | 'moon' | 'x' | 'sparkle' | 'star'; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (name) {
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3" />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...common}>
          <path d="M4 6h8M16 6h4M4 12h2M10 12h10M4 18h10M18 18h2" />
          <circle cx="14" cy="6" r="2" />
          <circle cx="8" cy="12" r="2" />
          <circle cx="16" cy="18" r="2" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...common}>
          <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
        </svg>
      );
    case 'x':
      return (
        <svg {...common}>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z" />
          <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" />
        </svg>
      );
    case 'star':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" />
        </svg>
      );
  }
}

function Avatar({ url, name, size = 26 }: { url?: string; name: string; size?: number }) {
  const style = { width: size, height: size } as React.CSSProperties;
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={name}
      referrerPolicy="no-referrer"
      style={style}
      className="rounded-full object-cover shrink-0"
    />
  ) : (
    <span
      style={{ ...style, background: 'var(--accent)', fontSize: size * 0.42 }}
      className="rounded-full text-white font-bold flex items-center justify-center shrink-0"
    >
      {name?.[0]?.toUpperCase()}
    </span>
  );
}

interface CardProps {
  item: MediaItem;
  index: number;
  rating: string;
  sub: string;
  chips?: { label: string; kind: 'cat' | 'tag' }[];
  review?: string;
  footerLeft: React.ReactNode;
  footerRight: React.ReactNode;
  onClick: () => void;
}

function MediaCard({ item, index, rating, sub, chips = [], review, footerLeft, footerRight, onClick }: CardProps) {
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      style={{ '--i': index } as React.CSSProperties}
      className="nb-card group cursor-pointer"
    >
      <div>
        <div className="nb-banner h-32 sm:h-36 w-full">
          {item.bannerUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.bannerUrl} alt={item.title} loading="lazy" className="nb-img w-full h-full object-cover" />
          ) : (
            <span className="nb-initial nb-display">{item.title?.[0]}</span>
          )}
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent" />
          <span className="nb-badge top-2 left-2 uppercase tracking-wide">{TYPE_LABELS[item.type]}</span>
          <span className="nb-badge nb-badge-star top-2 right-2">★ {rating}</span>
        </div>

        <div className="p-3 space-y-2">
          <div>
            <h3 className="nb-card-title nb-text text-[13px] sm:text-sm font-bold line-clamp-1">{item.title}</h3>
            <p className="nb-faint text-[11px] truncate">{sub}</p>
          </div>
          {review && <p className="nb-muted text-[11.5px] italic line-clamp-2">&ldquo;{review}&rdquo;</p>}
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {chips.map((c) => (
                <span key={`${c.kind}-${c.label}`} className={`nb-pill ${c.kind === 'cat' ? 'nb-pill-cat' : 'nb-pill-tag'}`}>
                  {c.kind === 'tag' ? '#' : ''}
                  {c.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="nb-divider px-3 py-2.5 flex items-center justify-between text-[11px]">
        {footerLeft}
        {footerRight}
      </div>
    </article>
  );
}

function TasteCard({ item, index, onClick }: { item: MediaItem; index: number; onClick: () => void }) {
  const rating = item.averageRating || 0;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ '--i': index } as React.CSSProperties}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
      }}
      className="nb-tcard group"
    >
      <div className="nb-banner h-36 sm:h-40 w-full">
        {item.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.bannerUrl} alt={item.title} loading="lazy" className="nb-img w-full h-full object-cover" />
        ) : (
          <span className="nb-initial nb-display">{item.title?.[0]}</span>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <span className="nb-rank nb-display absolute left-3 bottom-2">{index + 1}</span>
        <div
          className="nb-ring absolute right-2.5 bottom-2.5"
          style={{ '--p': Math.min(100, rating * 10) } as React.CSSProperties}
          title={`Average rating ${rating.toFixed(1)}`}
        >
          <span>{rating.toFixed(1)}</span>
        </div>
      </div>
      <div className="p-3 space-y-0.5 w-full">
        <p className="nb-text text-[13px] font-bold line-clamp-1">{item.title}</p>
        <p className="nb-faint text-[11px] truncate">
          {TYPE_LABELS[item.type]} • {item.languages?.[0]}
        </p>
      </div>
    </button>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} className="nb-panel overflow-hidden" style={{ borderRadius: 18 }}>
          <div className="nb-skel h-32 sm:h-36" style={{ borderRadius: 0 }} />
          <div className="p-3 space-y-2">
            <div className="nb-skel h-3.5 w-4/5" />
            <div className="nb-skel h-3 w-1/2" />
            <div className="nb-skel h-4 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ title, hint }: { title: string; hint: React.ReactNode }) {
  return (
    <div className="nb-panel p-10 sm:p-14 text-center space-y-2" style={{ borderStyle: 'dashed' }}>
      <p className="nb-text text-sm font-bold">{title}</p>
      <p className="nb-muted text-xs">{hint}</p>
    </div>
  );
}

function TagFilterRow({
  label,
  tags,
  selected,
  total,
  onSelect,
}: {
  label: string;
  tags: [string, number][];
  selected: string;
  total: number;
  onSelect: (t: string) => void;
}) {
  if (tags.length === 0) return null;
  return (
    <div className="nb-divider pt-3 flex items-center gap-2">
      <span className="nb-faint text-[11px] font-semibold shrink-0">{label}</span>
      <div className="nb-scroll flex items-center gap-1.5 pb-0.5">
        <button type="button" onClick={() => onSelect('all')} className={`nb-chip ${selected === 'all' ? 'is-active' : ''}`}>
          All <small>{total}</small>
        </button>
        {tags.map(([name, count]) => (
          <button
            key={name}
            type="button"
            onClick={() => onSelect(selected === name ? 'all' : name)}
            className={`nb-chip ${selected === name ? 'is-active' : ''}`}
          >
            #{name} <small>{count}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function countTags(entries: WatchlistEntry[]): [string, number][] {
  const map = new Map<string, number>();
  entries.forEach((entry) => {
    const entryTags = entry.tags?.length ? entry.tags : entry.media?.tags || [];
    entryTags.forEach((t) => map.set(t, (map.get(t) || 0) + 1));
  });
  return Array.from(map).sort((a, b) => b[1] - a[1]);
}

function matchesEntry(entry: WatchlistEntry, tag: string, query: string, type: 'all' | MediaType) {
  if (!entry.media) return false;
  if (type !== 'all' && entry.media.type !== type) return false;
  const entryTags = entry.tags?.length ? entry.tags : entry.media.tags || [];
  if (tag !== 'all' && !entryTags.includes(tag)) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    entry.media.title?.toLowerCase().includes(q) ||
    entry.categories?.some((c) => c.toLowerCase().includes(q)) ||
    entryTags.some((t) => t.toLowerCase().includes(q)) ||
    entry.media.languages?.some((l) => l.toLowerCase().includes(q))
  );
}

/* ========================================================================== */
/* MAIN COMPONENT                                                              */
/* ========================================================================== */
export default function NextBommaDashboard() {
  // Default Dark Theme
  const [theme, setTheme] = useState<Theme>('dark');

  // Auth & Full User Profile state
  const [token, setToken] = useState<string>('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState('');

  // Full-Page View Switch
  const [pageView, setPageView] = useState<'explore' | 'lists' | 'user_profile'>('explore');

  // Own My Lists filters
  const [listVisibilityTab, setListVisibilityTab] = useState<'public' | 'private'>('public');
  const [listSearchQuery, setListSearchQuery] = useState('');
  const [myListSelectedTag, setMyListSelectedTag] = useState('all');

  // Inspected Other User Public Profile state
  const [inspectedUser, setInspectedUser] = useState<PublicUserProfileData | null>(null);
  const [loadingUserProfile, setLoadingUserProfile] = useState(false);
  const [userProfileTag, setUserProfileTag] = useState('all');
  const [userProfileSearch, setUserProfileSearch] = useState('');

  // Curator search (inside filter panel)
  const [curatorQuery, setCuratorQuery] = useState('');
  const [curatorSuggestions, setCuratorSuggestions] = useState<UserSearchResult[]>([]);

  // Modal / panel states
  const [filterOpen, setFilterOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'preferences' | 'account'>('preferences');

  // Top "Picked For Your Taste" row
  const [topTasteItems, setTopTasteItems] = useState<MediaItem[]>([]);

  // Discovery grid, dynamic filters & pagination
  const [items, setItems] = useState<MediaItem[]>([]);
  const [filterMeta, setFilterMeta] = useState<FilterMeta>({
    categories: [],
    tags: [],
    languages: [],
    years: [],
  });

  const [activeType, setActiveType] = useState<'all' | MediaType>('all');
  const [search, setSearch] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTag, setSelectedTag] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedCurator, setSelectedCurator] = useState('all');
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortKey>('taste');

  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [appliedPrefs, setAppliedPrefs] = useState<{
    languages: string[];
    categories: string[];
    tags: string[];
  }>({ languages: ['English'], categories: [], tags: [] });

  const [loading, setLoading] = useState(true);
  const [serverOffline, setServerOffline] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastKey, setToastKey] = useState(0);

  const gridTopRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastKey((k) => k + 1);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // ---- Theme: load saved (default 'dark'), sync document attribute for modals ----
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nb-theme') as Theme | null;
      const resolved: Theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
      setTheme(resolved);
      document.documentElement.setAttribute('data-theme', resolved);
    } catch {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('nb-theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  // ---- Filter sheet: lock scroll + Escape to close ----
  useEffect(() => {
    if (!filterOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [filterOpen]);

  // ---- Debounced live curator (user) search while filter panel is open ----
  useEffect(() => {
    if (!filterOpen) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API}/api/users/search?q=${encodeURIComponent(curatorQuery.trim())}`);
        if (res.ok) setCuratorSuggestions(await res.json());
      } catch {
        // Ignore silent error
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [curatorQuery, filterOpen]);

  // Open another user's public watchlist & taste profile
  const openUserPublicList = useCallback(async (username: string) => {
    if (!username) return;
    setLoadingUserProfile(true);
    setFilterOpen(false);
    setPageView('user_profile');
    setUserProfileTag('all');
    setUserProfileSearch('');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const res = await fetch(`${API}/api/users/public/${encodeURIComponent(username)}`);
      if (res.ok) {
        const data: PublicUserProfileData = await res.json();
        setInspectedUser(data);
      } else {
        showToast('Could not load user profile');
        setPageView('explore');
      }
    } catch {
      showToast('Server error loading user profile');
      setPageView('explore');
    } finally {
      setLoadingUserProfile(false);
    }
  }, []);

  // Load saved session & fetch full /api/users/me
  const fetchFullProfile = useCallback(async (authToken: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`${API}/api/users/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data: UserProfile = await res.json();
        setProfile(data);
        localStorage.setItem(
          'user',
          JSON.stringify({
            id: data._id,
            username: data.username,
            email: data.email,
            role: data.role,
          })
        );
      } else if (res.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setToken('');
        setProfile(null);
        setPageView('explore');
      }
    } catch {
      // Ignore silent offline error
    }
  }, []);

  // Auto-open Sign In modal once after 6 seconds for unauthenticated visitors
  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    if (savedToken || token) return;

    const alreadyPrompted = sessionStorage.getItem('nb-auth-prompted');
    if (alreadyPrompted) return;

    const timer = setTimeout(() => {
      // Double-check they haven't logged in or opened another modal during the delay
      if (!localStorage.getItem('token')) {
        sessionStorage.setItem('nb-auth-prompted', '1');
        setAuthPrompt('Rate titles, write reviews, and build your personal NextBomma list.');
        setAuthModalOpen(true);
      }
    }, 4000); // 4 seconds after page load

    return () => clearTimeout(timer);
  }, [token]);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken) {
      setToken(savedToken);
      if (savedUser) setProfile(JSON.parse(savedUser));
      fetchFullProfile(savedToken);
    }
  }, [fetchFullProfile]);

  const fetchFilterMeta = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/media/filters`);
      if (res.ok) setFilterMeta(await res.json());
    } catch {
      // Ignore silent error
    }
  }, []);

  const fetchTopTaste = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API}/api/media/discover?sort=taste&minRating=7&limit=6&page=1`, { headers });
      if (res.ok) {
        const data = await res.json();
        setTopTasteItems(data.items || []);
        if (data.appliedPreferences) setAppliedPrefs(data.appliedPreferences);
      }
    } catch {
      // Ignore silent error
    }
  }, [token]);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '12',
        sort: sortBy,
      });
      if (activeType !== 'all') params.append('type', activeType);
      if (search.trim()) params.append('search', search.trim());
      if (selectedLanguage !== 'all') params.append('language', selectedLanguage);
      if (selectedCategory !== 'all') params.append('category', selectedCategory);
      if (selectedTag !== 'all') params.append('tag', selectedTag);
      if (selectedYear !== 'all') params.append('year', selectedYear);
      if (selectedCurator !== 'all') params.append('curator', selectedCurator);
      if (minRating > 0) params.append('minRating', String(minRating));

      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API}/api/media/discover?${params.toString()}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
        if (data.appliedPreferences) setAppliedPrefs(data.appliedPreferences);
        setServerOffline(false);
      }
    } catch {
      setServerOffline(true);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    sortBy,
    activeType,
    search,
    selectedLanguage,
    selectedCategory,
    selectedTag,
    selectedYear,
    selectedCurator,
    minRating,
    token,
  ]);

  useEffect(() => {
    fetchFilterMeta();
  }, [fetchFilterMeta]);

  useEffect(() => {
    fetchTopTaste();
  }, [fetchTopTaste]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const updateFilter = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const goPage = (n: number) => {
    setPage(n);
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resetAllFilters = () =>
    updateFilter(() => {
      setActiveType('all');
      setSearch('');
      setSelectedLanguage('all');
      setSelectedCategory('all');
      setSelectedTag('all');
      setSelectedYear('all');
      setSelectedCurator('all');
      setCuratorQuery('');
      setMinRating(0);
    });

  const requireAuth = (prompt: string) => {
    setAuthPrompt(prompt);
    setAuthModalOpen(true);
  };

  const findUserEntryForMedia = (
    mId: string | null
  ): { entry: WatchlistEntry | null; visibility: 'public' | 'private' } => {
    if (!mId || !profile) return { entry: null, visibility: 'public' };
    const pub = profile.publicList?.find((e) => e.media?._id === mId);
    if (pub) return { entry: pub, visibility: 'public' };
    const priv = profile.privateList?.find((e) => e.media?._id === mId);
    if (priv) return { entry: priv, visibility: 'private' };
    return { entry: null, visibility: 'public' };
  };

  const activeEntryInfo = findUserEntryForMedia(selectedMediaId);

  const handleBottomNav = (tab: NavTabKey) => {
    if (tab === 'explore') {
      setPageView('explore');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!token || !profile) {
      requireAuth('Sign in or create an account to add titles and manage your watchlists.');
      return;
    }
    if (tab === 'add') {
      setAddModalOpen(true);
    } else if (tab === 'lists') {
      setPageView('lists');
      setMyListSelectedTag('all');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRemoveWatchlistEntry = async (entryId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) return;
    try {
      const res = await fetch(`${API}/api/users/watchlist/${entryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showToast('Removed from watchlist');
        fetchFullProfile(token);
        fetchCatalog();
        fetchTopTaste();
      }
    } catch {
      // Ignore error
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setProfile(null);
    setPageView('explore');
  };

  // =========================================================================
  // COMPUTED DATA
  // =========================================================================
  const rawMyEntries: WatchlistEntry[] =
    (listVisibilityTab === 'public' ? profile?.publicList : profile?.privateList) || [];
  const myAvailableTags = countTags(rawMyEntries);
  const filteredMyEntries = rawMyEntries.filter((e) =>
    matchesEntry(e, myListSelectedTag, listSearchQuery, activeType)
  );

  const rawOtherEntries: WatchlistEntry[] = inspectedUser?.publicList || [];
  const otherUserAvailableTags = countTags(rawOtherEntries);
  const filteredOtherEntries = rawOtherEntries.filter((e) =>
    matchesEntry(e, userProfileTag, userProfileSearch, activeType)
  );

  const activeFilterCount = [
    selectedLanguage !== 'all',
    selectedCategory !== 'all',
    selectedTag !== 'all',
    selectedYear !== 'all',
    selectedCurator !== 'all',
    minRating > 0,
  ].filter(Boolean).length;

  const hasAnyFilter = activeFilterCount > 0 || activeType !== 'all' || !!search.trim();

  const activeChips: { key: string; label: string; clear: () => void }[] = [];
  if (selectedLanguage !== 'all')
    activeChips.push({ key: 'lang', label: selectedLanguage, clear: () => updateFilter(() => setSelectedLanguage('all')) });
  if (selectedYear !== 'all')
    activeChips.push({ key: 'year', label: selectedYear, clear: () => updateFilter(() => setSelectedYear('all')) });
  if (selectedCategory !== 'all')
    activeChips.push({ key: 'cat', label: selectedCategory, clear: () => updateFilter(() => setSelectedCategory('all')) });
  if (selectedTag !== 'all')
    activeChips.push({ key: 'tag', label: `#${selectedTag}`, clear: () => updateFilter(() => setSelectedTag('all')) });
  if (selectedCurator !== 'all')
    activeChips.push({
      key: 'cur',
      label: selectedCurator === 'admin' ? '★ Admin Picks' : `@${selectedCurator}`,
      clear: () => updateFilter(() => { setSelectedCurator('all'); setCuratorQuery(''); }),
    });
  if (minRating > 0)
    activeChips.push({ key: 'rate', label: `★ ${minRating.toFixed(1)}+`, clear: () => updateFilter(() => setMinRating(0)) });

  const typeIndex = Math.max(0, TYPE_TABS.findIndex((t) => t.id === activeType));

  // =========================================================================
  // FILTER PANEL (bottom sheet on mobile · side drawer on desktop)
  // =========================================================================
  const filterPanel = filterOpen && (
    <>
      <div className="nb-scrim" onClick={() => setFilterOpen(false)} />
      <aside className="nb-sheet" role="dialog" aria-modal="true" aria-label="Filters and sorting">
        <div className="nb-grabber" />
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div>
            <h2 className="nb-display nb-text text-xl font-bold">Filters &amp; sort</h2>
            <p className="nb-muted text-xs">Results update as you pick.</p>
          </div>
          <button type="button" className="nb-icon-btn" onClick={() => setFilterOpen(false)} aria-label="Close filters">
            <Icon name="x" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-6">
          {/* Sort */}
          <section className="space-y-2.5">
            <h3 className="nb-text text-sm font-bold">Sort by</h3>
            <div className="flex flex-wrap gap-2">
              {SORT_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => updateFilter(() => setSortBy(o.id))}
                  className={`nb-chip ${sortBy === o.id ? 'is-active' : ''}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </section>

          {/* Language */}
          {filterMeta.languages.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="nb-text text-sm font-bold">Language</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => updateFilter(() => setSelectedLanguage('all'))}
                  className={`nb-chip ${selectedLanguage === 'all' ? 'is-active' : ''}`}
                >
                  Any
                </button>
                {filterMeta.languages.map((l) => (
                  <button
                    key={l.name}
                    type="button"
                    onClick={() => updateFilter(() => setSelectedLanguage(selectedLanguage === l.name ? 'all' : l.name))}
                    className={`nb-chip ${selectedLanguage === l.name ? 'is-active' : ''}`}
                  >
                    {l.name} <small>{l.count}</small>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Year + rating */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <h3 className="nb-text text-sm font-bold">Release year</h3>
              <select
                value={selectedYear}
                onChange={(e) => updateFilter(() => setSelectedYear(e.target.value))}
                className="nb-input"
              >
                <option value="all">Any year</option>
                {filterMeta.years.map((y) => (
                  <option key={y.year} value={String(y.year)}>
                    {y.year} ({y.count})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="nb-text text-sm font-bold">Minimum rating</h3>
                <span className="nb-star text-xs font-bold">{minRating > 0 ? `★ ${minRating.toFixed(1)}+` : 'Any'}</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={minRating}
                onChange={(e) => updateFilter(() => setMinRating(Number(e.target.value)))}
                className="w-full h-10"
              />
            </div>
          </section>

          {/* Categories */}
          {filterMeta.categories.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="nb-text text-sm font-bold">Categories</h3>
              <div className="flex flex-wrap gap-2">
                {filterMeta.categories.slice(0, 30).map((cat) => (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => updateFilter(() => setSelectedCategory((p) => (p === cat.name ? 'all' : cat.name)))}
                    className={`nb-chip ${selectedCategory === cat.name ? 'is-active' : ''}`}
                  >
                    {cat.name} <small>{cat.count}</small>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Tags */}
          {filterMeta.tags.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="nb-text text-sm font-bold">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {filterMeta.tags.slice(0, 40).map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => updateFilter(() => setSelectedTag((p) => (p === t.name ? 'all' : t.name)))}
                    className={`nb-chip ${selectedTag === t.name ? 'is-active' : ''}`}
                  >
                    #{t.name} <small>{t.count}</small>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Curator */}
          <section className="space-y-2.5">
            <h3 className="nb-text text-sm font-bold">Curated by</h3>
            {selectedCurator !== 'all' ? (
              <div className="flex items-center justify-between rounded-2xl px-3.5 py-2.5" style={{ background: 'var(--accent-soft)' }}>
                <span className="nb-accent-text text-sm font-semibold truncate">
                  {selectedCurator === 'admin' ? '★ Admin Picks' : `@${selectedCurator}`}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  {selectedCurator !== 'admin' && (
                    <button type="button" onClick={() => openUserPublicList(selectedCurator)} className="nb-accent-text text-xs font-semibold underline">
                      View list
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Clear curator"
                    onClick={() => updateFilter(() => { setSelectedCurator('all'); setCuratorQuery(''); })}
                    className="nb-muted"
                  >
                    <Icon name="x" size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <input
                  type="text"
                  value={curatorQuery}
                  onChange={(e) => setCuratorQuery(e.target.value)}
                  placeholder="Find a user by @username…"
                  className="nb-input"
                />
                <div className="rounded-2xl overflow-hidden max-h-56 overflow-y-auto" style={{ border: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    onClick={() => updateFilter(() => setSelectedCurator('admin'))}
                    className="w-full text-left px-3.5 py-2.5 text-sm font-semibold nb-accent-text"
                    style={{ background: 'var(--accent-soft)' }}
                  >
                    ★ Admin Picks
                  </button>
                  {curatorSuggestions.length === 0 ? (
                    <p className="nb-faint px-3.5 py-3 text-xs">No matching users found</p>
                  ) : (
                    curatorSuggestions.map((u) => (
                      <div key={u.username} className="nb-divider flex items-center justify-between px-3.5 py-2.5">
                        <button
                          type="button"
                          onClick={() => updateFilter(() => setSelectedCurator(u.username))}
                          className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                        >
                          <Avatar url={u.avatarUrl} name={u.username} size={24} />
                          <span className="nb-text text-sm font-semibold truncate">@{u.username}</span>
                          <span className="nb-faint text-[11px]">({u.publicCount})</span>
                        </button>
                        <button type="button" onClick={() => openUserPublicList(u.username)} className="nb-accent-text text-xs font-semibold shrink-0 ml-2">
                          Open list →
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </section>
        </div>

        <div className="nb-sheet-foot flex items-center gap-3">
          <button type="button" className="nb-btn nb-btn-ghost flex-1" onClick={resetAllFilters} disabled={!hasAnyFilter}>
            Reset all
          </button>
          <button type="button" className="nb-btn nb-btn-primary flex-[2]" onClick={() => setFilterOpen(false)}>
            Show {totalItems} {totalItems === 1 ? 'title' : 'titles'}
          </button>
        </div>
      </aside>
    </>
  );

  // =========================================================================
  // RENDER
  // =========================================================================
  return (
    <div className="nb-root relative min-h-screen pb-28" data-theme={theme}>
      <style>{THEME_CSS}</style>

      {/* Ambient animated background */}
      <div className="nb-ambient" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      <div className="relative z-10">
        {/* Modals */}
        <AuthModal
          isOpen={authModalOpen}
          promptMessage={authPrompt}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(newToken, loggedUser) => {
            setToken(newToken);
            setProfile(loggedUser);
            fetchFullProfile(newToken);
          }}
        />

        <AddMediaModal
          isOpen={addModalOpen}
          token={token}
          onClose={() => setAddModalOpen(false)}
          onSaved={(message) => {
            showToast(message);
            fetchFilterMeta();
            fetchTopTaste();
            fetchCatalog();
            if (token) fetchFullProfile(token);
          }}
        />

        <MediaDetailModal
          mediaId={selectedMediaId}
          token={token}
          currentUser={profile}
          myEntry={activeEntryInfo.entry}
          myVisibility={activeEntryInfo.visibility}
          onClose={() => setSelectedMediaId(null)}
          onRequireAuth={(msg) => {
            setSelectedMediaId(null);
            requireAuth(msg);
          }}
          onUpdated={(message) => {
            if (message) showToast(message);
            fetchFilterMeta();
            fetchTopTaste();
            fetchCatalog();
            if (token) fetchFullProfile(token);
          }}
          onSelectUser={(username) => openUserPublicList(username)}
        />

        <ProfileSettingsModal
          isOpen={settingsModalOpen}
          initialTab={settingsTab}
          token={token}
          profile={profile}
          onClose={() => setSettingsModalOpen(false)}
          onProfileUpdated={() => {
            fetchFullProfile(token);
            fetchTopTaste();
            fetchCatalog();
          }}
          onLogout={handleLogout}
        />

      <AboutModal
          isOpen={aboutModalOpen}
          onClose={() => setAboutModalOpen(false)}
        />


        {filterPanel}

        {/* ====================== SLIM SINGLE-ROW HEADER ====================== */}
        <div className="sticky top-0 z-30  h-13 sm:h-15 flex flex-col items-center rounded rounded-2xl mt-1 mb-4 gap-1 md:gap-2">
        <header className="nb-glass flex w-full items-center px-3.5 sm:px-6 py-2.5 mb">
          <div className="max-w-7xl w-full mx-auto flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPageView('explore')}
                  className="text-left focus:outline-none shrink-0 flex items-center gap-1"
                >
                  <img src="/branding/logo.png" className="w-12 h-12 border-1 border-white rounded-xl" alt="" />
                  <h1 className="nb-display nb-text text-lg sm:text-2xl font-extrabold leading-none">
                    Next
                    <span style={{ color: 'var(--accent)' }}>Bomma</span>
                  </h1>
                </button>

                {/* Classic Yellow Buy Me a Coffee Button */}
                <button
                  type="button"
                  onClick={() => setAboutModalOpen(true)}
                  title="Buy Me a Coffee & Feature Requests"
                  aria-label="Buy Me a Coffee and Developer Info"
                  className="inline-flex items-center gap-1.5 bg-[#FFDD00] hover:bg-[#ffea55] text-[#000000] border border-[#e6c700] rounded-full px-2.5 py-1 text-[11px] font-extrabold tracking-tight shadow-[0_2px_10px_rgba(255,221,0,0.3)] active:scale-95 transition cursor-pointer shrink-0"
                >
                  <svg
                    className="w-3.5 h-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                    <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                    <line x1="6" y1="2" x2="6" y2="4" />
                    <line x1="10" y1="2" x2="10" y2="4" />
                    <line x1="14" y1="2" x2="14" y2="4" />
                  </svg>
                  <span className="hidden xs:inline sm:inline">Buy me a coffee</span>
                  <span className="xs:hidden sm:hidden">Coffee</span>
                </button>
              </div>

              <p className="nb-faint text-[11px] sm:text-[13px] font-bold mt-0.5">
                Find your next Movie, Anime &amp; Web Series
              </p>
            </div>

            {/* Theme + Compact Profile Pill */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                className="nb-icon-btn"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              >
                <span key={theme} className="grid place-items-center">
                  <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
                </span>
              </button>

              {profile ? (
                <button
                  type="button"
                  onClick={() => {
                    setSettingsTab('preferences');
                    setSettingsModalOpen(true);
                  }}
                  className="nb-btn nb-btn-ghost !rounded-full !pl-1 !pr-1 md:!pr-2.5 !py-1 !h-8 sm:!h-9"
                >
                  <Avatar url={profile.avatar?.url} name={profile.username} size={24} />
                  <span className="text-[11px] hidden md:block sm:text-xs font-bold max-w-[90px] sm:max-w-[120px] truncate">
                    @{profile.username}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => requireAuth('Sign in or register to build your NextBomma watchlist.')}
                  className="nb-btn nb-btn-primary !rounded-full !px-3.5 !py-1.5 !text-xs"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>
        </header>
        <div className="nb-seg w-full md:w-[80vw] z-30">
            <span className="nb-seg-ind" style={{ transform: `translateX(${typeIndex * 100}%)` }} />
            {TYPE_TABS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => updateFilter(() => setActiveType(sec.id))}
                className={activeType === sec.id ? 'is-active' : ''}
              >
                {sec.label}
              </button>
            ))}
          </div>
          </div>
        <main className="max-w-7xl mx-auto p-3.5 sm:p-6 space-y-5 sm:space-y-6 mt-18 md:mt-16">
          {serverOffline && (
            <div
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-xs sm:text-sm"
              style={{ background: 'var(--amber-bg)', color: 'var(--amber-text)', border: '1px solid var(--border)' }}
            >
              <span>
                Can&apos;t reach the server at <strong>{API}</strong>. Check that your Express server is running.
              </span>
              <button
                type="button"
                onClick={() => {
                  fetchFilterMeta();
                  fetchTopTaste();
                  fetchCatalog();
                }}
                className="nb-btn nb-btn-primary !py-1.5 !px-3 shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {toastMsg && (
            <div key={toastKey} className="nb-toast" role="status">
              {toastMsg}
            </div>
          )}

          {/* ============ VIEW 1: OTHER USER'S PUBLIC TASTE & WATCHLIST ============ */}
          {pageView === 'user_profile' ? (
            <section className="space-y-5">
              {loadingUserProfile || !inspectedUser ? (
                <SkeletonGrid />
              ) : (
                <>
                  <div className="nb-panel p-4 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Avatar url={inspectedUser.avatar?.url} name={inspectedUser.username} size={52} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="nb-display nb-text text-lg sm:text-2xl font-extrabold truncate">
                              @{inspectedUser.username}&apos;s taste list
                            </h2>
                            {inspectedUser.role === 'admin' && <span className="nb-pill nb-pill-tag">ADMIN</span>}
                          </div>
                          <p className="nb-muted text-xs">
                            {inspectedUser.publicList.length} public {inspectedUser.publicList.length === 1 ? 'title' : 'titles'} · tap
                            a card to read reviews or save it
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <input
                          type="text"
                          value={userProfileSearch}
                          onChange={(e) => setUserProfileSearch(e.target.value)}
                          placeholder={`Search @${inspectedUser.username}'s list…`}
                          className="nb-input sm:w-64"
                        />
                        <button type="button" onClick={() => setPageView('explore')} className="nb-btn nb-btn-ghost shrink-0">
                          ← Back
                        </button>
                      </div>
                    </div>

                    {inspectedUser.preferences && (
                      <div className="nb-divider pt-3 flex flex-wrap items-center gap-1.5">
                        <span className="nb-faint text-[11px] font-semibold mr-1">Preferred taste</span>
                        {inspectedUser.preferences.languages?.map((l) => (
                          <span key={l} className="nb-pill nb-pill-ok">{l}</span>
                        ))}
                        {inspectedUser.preferences.categories?.map((c) => (
                          <span key={c} className="nb-pill nb-pill-cat">{c}</span>
                        ))}
                        {inspectedUser.preferences.tags?.map((t) => (
                          <span key={t} className="nb-pill nb-pill-tag">#{t}</span>
                        ))}
                      </div>
                    )}

                    <TagFilterRow
                      label="Tags"
                      tags={otherUserAvailableTags}
                      selected={userProfileTag}
                      total={rawOtherEntries.length}
                      onSelect={setUserProfileTag}
                    />
                  </div>

                  {filteredOtherEntries.length === 0 ? (
                    <EmptyState title="No public titles match" hint="Try another tag or clear the search." />
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                      {filteredOtherEntries.map((entry, i) => {
                        const item = entry.media;
                        const entryTags = entry.tags?.length ? entry.tags : item.tags || [];
                        return (
                          <MediaCard
                            key={entry._id}
                            index={i}
                            item={item}
                            rating={entry.personalRating > 0 ? entry.personalRating.toFixed(1) : 'N/A'}
                            sub={`${item.languages?.[0] ?? ''}${item.releaseYear ? ` • ${item.releaseYear}` : ''}`}
                            review={entry.personalReview}
                            chips={entryTags.slice(0, 2).map((t) => ({ label: t, kind: 'tag' as const }))}
                            onClick={() => setSelectedMediaId(item._id)}
                            footerLeft={<span className="nb-muted font-semibold">{STATUS_LABELS[entry.watchStatus]}</span>}
                            footerRight={<span className="nb-accent-text font-semibold">Open →</span>}
                          />
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>
          ) : pageView === 'lists' && profile ? (
            /* ================== VIEW 2: MY WATCHLISTS ================== */
            <section className="space-y-5">
              <div className="nb-panel p-4 sm:p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="nb-display nb-text text-lg sm:text-2xl font-extrabold">@{profile.username}&apos;s watchlists</h2>
                    <p className="nb-muted text-xs">Tap a card to edit your rating or review, or switch between public and private.</p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <div className="nb-seg !grid-cols-2 sm:w-72">
                      <span
                        className="nb-seg-ind"
                        style={{
                          width: 'calc((100% - 6px) / 2)',
                          transform: `translateX(${listVisibilityTab === 'public' ? 0 : 100}%)`,
                        }}
                      />
                      {(['public', 'private'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => {
                            setListVisibilityTab(v);
                            setMyListSelectedTag('all');
                          }}
                          className={listVisibilityTab === v ? 'is-active' : ''}
                        >
                          {v === 'public' ? '🌐 Public' : '🔒 Private'} ({(v === 'public' ? profile.publicList : profile.privateList)?.length || 0})
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={listSearchQuery}
                      onChange={(e) => setListSearchQuery(e.target.value)}
                      placeholder="Filter by title, tag, language…"
                      className="nb-input sm:w-64"
                    />
                  </div>
                </div>

                <TagFilterRow
                  label="Your tags"
                  tags={myAvailableTags}
                  selected={myListSelectedTag}
                  total={rawMyEntries.length}
                  onSelect={setMyListSelectedTag}
                />
              </div>

              {filteredMyEntries.length === 0 ? (
                <EmptyState
                  title={`No titles in your ${listVisibilityTab} watchlist yet`}
                  hint={
                    <>
                      Tap <strong>+ Add</strong> in the bottom bar, or save any card from <strong>Explore</strong>.
                    </>
                  }
                />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                  {filteredMyEntries.map((entry, i) => {
                    const item = entry.media;
                    const entryTags = entry.tags?.length ? entry.tags : item.tags || [];
                    return (
                      <MediaCard
                        key={entry._id}
                        index={i}
                        item={item}
                        rating={entry.personalRating > 0 ? entry.personalRating.toFixed(1) : 'New'}
                        sub={`${STATUS_LABELS[entry.watchStatus]} • ${item.languages?.[0] ?? ''}`}
                        chips={entryTags.slice(0, 2).map((t) => ({ label: t, kind: 'tag' as const }))}
                        onClick={() => setSelectedMediaId(item._id)}
                        footerLeft={<span className="nb-accent-text font-semibold">Edit →</span>}
                        footerRight={
                          <button
                            type="button"
                            onClick={(e) => handleRemoveWatchlistEntry(entry._id, e)}
                            className="nb-faint font-medium hover:underline"
                          >
                            Remove
                          </button>
                        }
                      />
                    );
                  })}
                </div>
              )}
            </section>
          ) : (
            /* ================== VIEW 3: EXPLORE DASHBOARD ================== */
            <>
              {/* ---------- TOP RATED FOR YOUR TASTE ---------- */}
              {topTasteItems.length > 0 && (
                <section className="nb-taste p-4 sm:p-6">
                  <span className="orb o1" />
                  <span className="orb o2" />
                  <span className="orb o3" />

                  <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <span className="nb-sparkle">
                        <Icon name="sparkle" size={18} />
                      </span>
                      <div>
                        <h2 className="nb-display nb-text text-lg sm:text-2xl font-extrabold">Top rated for your taste</h2>
                        <p className="nb-muted text-xs">
                          Leaning towards <span className="nb-text font-semibold">{appliedPrefs.languages.join(', ')}</span>
                          {appliedPrefs.categories.length > 0 && ` · ${appliedPrefs.categories.join(', ')}`}
                        </p>
                      </div>
                    </div>
                    {profile ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsTab('preferences');
                          setSettingsModalOpen(true);
                        }}
                        className="nb-btn nb-btn-ghost !py-1.5"
                      >
                        Edit taste
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => requireAuth('Sign in to tune these picks to your taste.')}
                        className="nb-btn nb-btn-ghost !py-1.5"
                      >
                        Sign in to personalise
                      </button>
                    )}
                  </div>

                  <div className="nb-rail">
                    {topTasteItems.map((item, i) => (
                      <TasteCard key={item._id} item={item} index={i} onClick={() => setSelectedMediaId(item._id)} />
                    ))}
                  </div>
                </section>
              )}

              {/* ---------- TOOLBAR: SEARCH · FILTERS · SORT · QUICK CATEGORIES ---------- */}
              <section className="nb-panel p-3.5 sm:p-5 space-y-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="relative flex-1">
                    <span className="nb-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                      <Icon name="search" size={17} />
                    </span>
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => updateFilter(() => setSearch(e.target.value))}
                      placeholder="Search title, category, tag, language…"
                      className="nb-input !pl-10"
                    />
                  </div>

                  {/* Quick selects on desktop */}
                  <select
                    value={selectedLanguage}
                    onChange={(e) => updateFilter(() => setSelectedLanguage(e.target.value))}
                    className="nb-input hidden lg:block !w-44"
                    aria-label="Language"
                  >
                    <option value="all">All languages</option>
                    {filterMeta.languages.map((l) => (
                      <option key={l.name} value={l.name}>
                        {l.name} ({l.count})
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedYear}
                    onChange={(e) => updateFilter(() => setSelectedYear(e.target.value))}
                    className="nb-input hidden lg:block !w-32"
                    aria-label="Release year"
                  >
                    <option value="all">Any year</option>
                    {filterMeta.years.map((y) => (
                      <option key={y.year} value={String(y.year)}>
                        {y.year}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setFilterOpen(true)}
                    className="nb-btn nb-btn-primary shrink-0 relative !h-[42px]"
                    aria-label="Open filters"
                  >
                    <Icon name="sliders" size={17} />
                    <span className="hidden sm:inline">Filters</span>
                    {activeFilterCount > 0 && (
                      <span
                        className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full text-[11px] font-bold grid place-items-center"
                        style={{ background: 'var(--accent-2)', color: '#fff' }}
                      >
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                </div>

                {/* Sort pills — scrollable on mobile */}
                <div className="flex items-center gap-2">
                  <span className="nb-faint text-[11px] font-semibold shrink-0">Sort</span>
                  <div className="nb-scroll flex items-center gap-1.5">
                    {SORT_OPTIONS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => updateFilter(() => setSortBy(o.id))}
                        className={`nb-chip ${sortBy === o.id ? 'is-active' : ''}`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick category chips */}
                {filterMeta.categories.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="nb-faint text-[11px] font-semibold shrink-0">Genre</span>
                    <div className="nb-scroll flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateFilter(() => setSelectedCategory('all'))}
                        className={`nb-chip ${selectedCategory === 'all' ? 'is-active' : ''}`}
                      >
                        All
                      </button>
                      {filterMeta.categories.slice(0, 14).map((cat) => (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => updateFilter(() => setSelectedCategory((p) => (p === cat.name ? 'all' : cat.name)))}
                          className={`nb-chip ${selectedCategory === cat.name ? 'is-active' : ''}`}
                        >
                          {cat.name} <small>{cat.count}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Active filters summary */}
                {hasAnyFilter && (
                  <div className="nb-divider pt-3 flex flex-wrap items-center gap-2">
                    <span className="nb-muted text-xs mr-1">
                      <strong className="nb-text">{totalItems}</strong> matching {totalItems === 1 ? 'title' : 'titles'}
                    </span>
                    {activeChips.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={c.clear}
                        className="nb-chip is-active !py-0.5"
                        aria-label={`Remove filter ${c.label}`}
                      >
                        {c.label}
                        <Icon name="x" size={12} />
                      </button>
                    ))}
                    <button type="button" onClick={resetAllFilters} className="nb-accent-text text-xs font-semibold hover:underline ml-auto">
                      Reset all
                    </button>
                  </div>
                )}
              </section>

              {/* ---------- MAIN PAGINATED GRID ---------- */}
              <div ref={gridTopRef} className="scroll-mt-24" />
              {loading ? (
                <SkeletonGrid />
              ) : items.length === 0 ? (
                <EmptyState
                  title="No titles match your current filters"
                  hint={
                    <>
                      Try resetting filters, or tap <strong>+ Add</strong> to contribute this title to NextBomma.
                    </>
                  }
                />
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                    {items.map((item, i) => (
                      <MediaCard
                        key={item._id}
                        index={i}
                        item={item}
                        rating={item.averageRating > 0 ? item.averageRating.toFixed(1) : 'New'}
                        sub={`${item.languages?.[0] ?? ''}${item.releaseYear ? ` • ${item.releaseYear}` : ''}`}
                        chips={[
                          ...(item.categories?.slice(0, 1).map((c) => ({ label: c, kind: 'cat' as const })) || []),
                          ...(item.tags?.slice(0, 1).map((t) => ({ label: t, kind: 'tag' as const })) || []),
                        ]}
                        onClick={() => setSelectedMediaId(item._id)}
                        footerLeft={
                          <span className="nb-faint">
                            {item.reviews?.length || 0} {item.reviews?.length === 1 ? 'review' : 'reviews'}
                          </span>
                        }
                        footerRight={<span className="nb-accent-text font-semibold">Details →</span>}
                      />
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-3 pt-4">
                      <button type="button" disabled={page <= 1} onClick={() => goPage(Math.max(1, page - 1))} className="nb-btn nb-btn-ghost">
                        ← Previous
                      </button>
                      <span className="nb-muted text-xs sm:text-sm font-medium text-center">
                        Page <strong className="nb-text">{page}</strong> of <strong className="nb-text">{totalPages}</strong>
                        <span className="hidden sm:inline"> ({totalItems} titles)</span>
                      </span>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => goPage(Math.min(totalPages, page + 1))}
                        className="nb-btn nb-btn-primary"
                      >
                        Next →
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </main>

        {/* Fixed Floating Bottom Pill Navbar (Opposite BG to Active Theme) */}
        <BottomPillNav
          activeTab={addModalOpen ? 'add' : pageView === 'lists' ? 'lists' : 'explore'}
          theme={theme}
          onSelect={handleBottomNav}
        />
      </div>
    </div>
  );
}