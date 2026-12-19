import React, { useState } from "react";
import { ShieldCheck, AlertTriangle, Radio, RotateCw } from "lucide-react";

const SAFETY_PHASES = [
  {
    id: "before",
    phase: "PHASE 01",
    title: "Before",
    subtitle: "Prepare your space & kit",
    accent: "text-sky-400",
    border: "border-sky-500/35",
    bgGlow: "from-sky-500/15 to-transparent",
    icon: ShieldCheck,
    iconAnim: "animate-pulse",
    points: [
      {
        emoji: "🔩",
        text: "Secure tall shelves, mirrors, and heavy electronics to wall studs",
      },
      {
        emoji: "🎒",
        text: "Pack 72-hour essentials: water, flashlight, first-aid, power bank",
      },
      {
        emoji: "🛋️",
        text: "Identify safe spots in each room (under sturdy desks, away from glass)",
      },
      {
        emoji: "📞",
        text: "Save an out-of-area family contact for post-quake check-ins",
      },
    ],
  },
  {
    id: "during",
    phase: "PHASE 02",
    title: "During",
    subtitle: "Drop, Cover, and Hold On",
    accent: "text-amber-400",
    border: "border-amber-500/35",
    bgGlow: "from-amber-500/15 to-transparent",
    icon: AlertTriangle,
    iconAnim: "animate-bounce",
    points: [
      {
        emoji: "⬇️",
        text: "DROP onto your hands and knees before the shaking knocks you down",
      },
      {
        emoji: "🛡️",
        text: "COVER your head and neck under a sturdy table or interior wall",
      },
      {
        emoji: "✊",
        text: "HOLD ON to your shelter until all shaking completely stops",
      },
      {
        emoji: "🏠",
        text: "Stay indoors—do not run outside or stand in doorways",
      },
    ],
  },
  {
    id: "after",
    phase: "PHASE 03",
    title: "After",
    subtitle: "Expect aftershocks & assess",
    accent: "text-emerald-400",
    border: "border-emerald-500/35",
    bgGlow: "from-emerald-500/15 to-transparent",
    icon: Radio,
    iconAnim: "animate-pulse",
    points: [
      {
        emoji: "🩹",
        text: "Check yourself and others for injuries before moving around",
      },
      {
        emoji: "🌊",
        text: "If near the coast and shaking lasted 20+ sec, move to high ground",
      },
      {
        emoji: "🔥",
        text: "Smell gas? Leave immediately and shut off the main valve if safe",
      },
      {
        emoji: "💬",
        text: "Use text messages instead of calls to keep networks clear",
      },
    ],
  },
];

export default function SafetyCards({ isDark }) {
  const [flipped, setFlipped] = useState({});

  const toggleFlip = (id) => {
    setFlipped((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Inline 3D Flip Utilities */}
      <style>{`
        .flip-perspective { perspective: 1200px; }
        .flip-inner {
          position: relative;
          width: 100%;
          height: 100%;
          transition: transform 600ms cubic-bezier(0.22, 1, 0.36, 1);
          transform-style: preserve-3d;
        }
        .flip-inner.is-flipped { transform: rotateY(180deg); }
        .flip-face {
          position: absolute;
          inset: 0;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        .flip-back { transform: rotateY(180deg); }
      `}</style>

      {/* 3 Tap-to-Flip Safety Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {SAFETY_PHASES.map((card) => {
          const Icon = card.icon;
          const isFlipped = !!flipped[card.id];

          return (
            <div
              key={card.id}
              onClick={() => toggleFlip(card.id)}
              className="flip-perspective h-[360px] cursor-pointer select-none"
            >
              <div className={`flip-inner ${isFlipped ? "is-flipped" : ""}`}>
                {/* FRONT FACE */}
                <div
                  className={`flip-face rounded-2xl border p-6 flex flex-col justify-between overflow-hidden relative ${
                    isDark
                      ? `bg-[#131822] ${card.border}`
                      : "bg-white border-slate-200 shadow-sm"
                  }`}
                >
                  {/* Subtle Top Gradient Glow */}
                  <div
                    className={`absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${card.bgGlow} pointer-events-none`}
                  />

                  <div className="relative flex items-center justify-between">
                    <span className="text-[11px] font-mono tracking-widest text-slate-400">
                      {card.phase}
                    </span>
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${
                        isDark
                          ? "bg-[#0B0E14] border-[#222B3A] text-slate-400"
                          : "bg-slate-50 border-slate-200 text-slate-500"
                      }`}
                    >
                      {card.points.length} steps
                    </span>
                  </div>

                  {/* Centered Animated Icon & Title */}
                  <div className="relative flex flex-col items-center text-center space-y-4 my-auto">
                    <div
                      className={`w-16 h-16 rounded-2xl border flex items-center justify-center ${
                        isDark
                          ? "bg-[#0B0E14] border-[#222B3A]"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <Icon
                        className={`w-8 h-8 ${card.accent} ${card.iconAnim}`}
                      />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold tracking-tight">
                        {card.title}
                      </h3>
                      <p
                        className={`text-sm mt-1 ${
                          isDark ? "text-slate-400" : "text-slate-600"
                        }`}
                      >
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="relative flex items-center justify-center gap-1.5 text-xs font-mono text-slate-400">
                    <RotateCw className="w-3.5 h-3.5" />
                    Tap to flip
                  </div>
                </div>

                {/* BACK FACE (Emoji Points) */}
                <div
                  className={`flip-face flip-back rounded-2xl border p-6 flex flex-col justify-between ${
                    isDark
                      ? `bg-[#131822] ${card.border}`
                      : "bg-white border-slate-200 shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-500/15">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${card.accent}`} />
                      <span className="text-sm font-bold">
                        {card.title} an Earthquake
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {card.phase}
                    </span>
                  </div>

                  <div className="space-y-2.5 my-auto py-3">
                    {card.points.map((point, idx) => (
                      <div
                        key={idx}
                        className={`flex items-start gap-3 p-2.5 rounded-xl border ${
                          isDark
                            ? "bg-[#0B0E14] border-[#222B3A] text-slate-200"
                            : "bg-slate-50 border-slate-200 text-slate-800"
                        }`}
                      >
                        <span className="text-sm leading-snug shrink-0">
                          {point.emoji}
                        </span>
                        <span className="text-xs leading-relaxed">
                          {point.text}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-slate-400">
                    <RotateCw className="w-3 h-3" />
                    Tap to flip back
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}