'use client';

import React, { memo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { BadgeCheck, Send, Briefcase, Coffee, X } from 'lucide-react';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default memo(function AboutModal({ isOpen, onClose }: AboutModalProps) {
  if (!isOpen) return null;

  const upiId = 'gonaboyinaanandkumar@ybl';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md flex flex-col gap-3 my-8"
      >
        <style
          dangerouslySetInnerHTML={{
            __html: `
              @keyframes gradient-xy {
                0% { background-position: 0% 0%; }
                50% { background-position: 100% 100%; }
                100% { background-position: 0% 0%; }
              }
              .animate-gradient-xy {
                background-size: 400% 400%;
                animation: gradient-xy 4s ease infinite;
              }
              @keyframes float {
                0%, 100% { transform: translateY(0px); }
                50% { transform: translateY(-5px); }
              }
              .animate-float {
                animation: float 4s ease-in-out infinite;
              }
              @keyframes scanline {
                0% { transform: translateY(-100%); opacity: 0; }
                10% { opacity: 1; }
                90% { opacity: 1; }
                100% { transform: translateY(115px); opacity: 0; }
              }
              .animate-scanline {
                animation: scanline 2.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
              }
            `,
          }}
        />

        {/* =========================================
            1. CREATOR & FEATURE REQUEST CARD
            ========================================= */}
        <div className="relative rounded-2xl p-[1px] overflow-hidden shadow-[0_0_25px_rgba(91,75,255,0.25)] group/creator">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 animate-gradient-xy opacity-70" />

          <div className="relative bg-[#0f111a] w-full rounded-2xl flex flex-col overflow-hidden z-10 p-4">
            <div className="absolute -top-20 -right-20 w-56 h-56 bg-indigo-500/20 blur-[60px] rounded-full pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-56 h-56 bg-purple-500/20 blur-[60px] rounded-full pointer-events-none" />

            {/* Close Modal Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close developer info"
              className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-row items-center gap-3.5 w-full pr-8">
              <div className="relative shrink-0 animate-float">
                <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-indigo-500 to-pink-500 opacity-60 blur-sm" />
                <div className="w-16 h-16 sm:w-20 sm:h-20 relative rounded-full overflow-hidden border-2 border-slate-800 shadow-xl bg-black">
                  <img
                    src="/branding/author.jpeg"
                    alt="Gonaboyina Anand Kumar"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col flex-1 items-start text-left min-w-0">
                <div className="flex items-center gap-1.5 w-full">
                  <h2 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
                    Gonaboyina Anand
                  </h2>
                  <BadgeCheck className="text-blue-400 shrink-0 w-4 h-4" />
                </div>
                <p className="text-indigo-300 font-bold uppercase tracking-wider text-[10px]">
                  Full Stack Developer • NextBomma
                </p>
              </div>
            </div>

            <div className="mt-3 bg-white/5 border border-white/10 rounded-xl p-3">
              <p className="text-xs text-white/85 leading-relaxed">
                <span className="text-white font-bold">Have a feature request or bug report?</span>{' '}
                Reach out anytime on Telegram or LinkedIn—let&apos;s make discovering your next movie, anime, or series even better!
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 w-full mt-3">
              <a
                href="https://www.linkedin.com/in/anand-kumar-gonaboyina-b63946378"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 bg-[#0077b5]/15 hover:bg-[#0077b5]/25 border border-[#0077b5]/40 rounded-xl p-2 transition"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-[#38bdf8] w-3.5 h-3.5"
                >
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
                <span className="font-bold text-xs text-white/95">LinkedIn</span>
              </a>

              <a
                href="https://t.me/gAnandKumar"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 bg-[#0088cc]/15 hover:bg-[#0088cc]/25 border border-[#0088cc]/40 rounded-xl p-2 transition"
              >
                <Send className="text-[#38bdf8] w-3.5 h-3.5" />
                <span className="font-bold text-xs text-white/95">Telegram</span>
              </a>

              <a
                href="https://gonaboyina-anand-kumar-portfolio.vercel.app/"
                target="_blank"
                rel="noreferrer"
                className="col-span-2 flex items-center justify-center gap-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 rounded-xl p-2 transition"
              >
                <Briefcase className="text-emerald-400 w-3.5 h-3.5" />
                <span className="font-bold text-xs text-white/95">
                  View My Portfolio Projects
                </span>
              </a>
            </div>
          </div>
        </div>

        {/* =========================================
            2. SINGLE BUY ME A COFFEE CARD
            ========================================= */}
        <div className="relative rounded-2xl p-[1px] overflow-hidden shadow-[0_0_20px_rgba(236,72,153,0.18)]">
          <div className="absolute inset-0 bg-gradient-to-br from-pink-500 via-rose-500 to-amber-500 animate-gradient-xy opacity-50" />

          <div className="relative bg-[#0f0a0f] w-full rounded-2xl flex flex-col items-center p-4 z-10 overflow-hidden text-center">
            <div className="flex items-center gap-1.5 mb-2.5 bg-pink-500/15 border border-pink-500/25 px-3 py-1 rounded-full">
              <Coffee className="w-3.5 h-3.5 text-pink-400" />
              <h3 className="text-[10px] font-black text-pink-300 uppercase tracking-widest">
                Buy Me a Coffee
              </h3>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3.5 bg-black/60 p-3 rounded-xl border border-white/10 w-full justify-center">
              <div className="relative p-2 bg-white rounded-xl shadow-[0_0_15px_rgba(236,72,153,0.2)] overflow-hidden shrink-0">
                <div className="absolute left-1 right-1 h-[2px] bg-pink-500 shadow-[0_0_8px_rgba(236,72,153,1)] z-20 animate-scanline pointer-events-none" />
                <QRCodeSVG
                  value={`upi://pay?pa=${upiId}&pn=Anand%20Kumar&cu=INR`}
                  size={96}
                  className="w-[96px] h-[96px] relative z-10"
                  level="H"
                  includeMargin={false}
                  bgColor="#ffffff"
                  fgColor="#000000"
                />
              </div>

              <div className="flex flex-col text-center sm:text-left min-w-0 gap-1">
                <p className="text-[10px] text-pink-400 uppercase font-black tracking-widest">
                  Scan via any UPI App
                </p>
                <p className="text-xs text-white/80 font-medium">
                  Enjoying NextBomma? Feel free to fuel the next update!
                </p>
                <p className="text-[11px] text-pink-300 font-mono font-bold select-all bg-pink-500/10 border border-pink-500/20 px-2.5 py-1 rounded-lg w-fit mx-auto sm:mx-0 mt-1">
                  {upiId}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});