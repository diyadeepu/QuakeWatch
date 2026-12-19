import React, { useEffect, useState, useRef } from "react";
import { Activity, Crosshair } from "lucide-react";

export default function LoadingScreen({ isDataReady, onComplete }) {
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const [clickRipples, setClickRipples] = useState([]);
  const [epicenterKey, setEpicenterKey] = useState(0);

  // Live animated seismograph path state
  const [wavePath, setWavePath] = useState("");
  const phaseRef = useRef(0);
  const spikeBoostRef = useRef(0);

// 1. Smooth 3-second boot progress synced with live USGS fetch
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        // Hold near 88% if USGS data is still fetching
        if (!isDataReady && prev >= 88) {
          return prev;
        }
        return prev + 1;
      });
    }, 30); // 100 steps × 30ms = 3 seconds

    return () => clearInterval(interval);
  }, [isDataReady]);

  // 2. Fade out smoothly once progress hits 100%
  useEffect(() => {
    if (progress < 100) return;
    const fadeTimer = setTimeout(() => setFadingOut(true), 250);
    const doneTimer = setTimeout(() => {
      if (onComplete) onComplete();
    }, 750);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [progress, onComplete]);

  // 3. Real-time scrolling seismograph animation
  useEffect(() => {
    let frameId;
    const pointsCount = 120;
    const width = 440;
    const midY = 38;

    const animateWave = () => {
      phaseRef.current += 0.16;
      spikeBoostRef.current *= 0.94; // Decay click boost smoothly

      const pts = [];
      for (let i = 0; i <= pointsCount; i++) {
        const t = i / pointsCount;
        const x = t * width;
        // Gaussian envelope so wave spikes in the center and flattens at edges
        const distFromCenter = (t - 0.5) * 2;
        const envelope = Math.exp(-Math.pow(distFromCenter * 2.6, 2));
        const baseNoise =
          Math.sin(i * 0.65 - phaseRef.current) * 0.55 +
          Math.sin(i * 1.45 - phaseRef.current * 1.4) * 0.3 +
          Math.cos(i * 2.3 - phaseRef.current * 0.8) * 0.15;

        const amplitude = (2 + envelope * 26 + spikeBoostRef.current * 14);
        const y = midY + baseNoise * amplitude;
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }

      setWavePath(`M ${pts.join(" L ")}`);
      frameId = requestAnimationFrame(animateWave);
    };

    frameId = requestAnimationFrame(animateWave);
    return () => cancelAnimationFrame(frameId);
  }, []);

  // 4. Click anywhere to spawn a seismic ripple + spike the seismograph
  const handleScreenClick = (e) => {
    const id = Date.now() + Math.random();
    setClickRipples((prev) => [...prev, { id, x: e.clientX, y: e.clientY }]);
    setEpicenterKey((k) => k + 1);
    spikeBoostRef.current = 1.4;

    setTimeout(() => {
      setClickRipples((prev) => prev.filter((r) => r.id !== id));
    }, 1400);
  };

  const statusText =
    progress < 35
      ? "Loading tectonic plate boundaries..."
      : progress < 68
      ? "Initializing 3D globe projection..."
      : progress < 100
      ? "Syncing live USGS seismic feed..."
      : "Telemetry synchronized.";

  return (
    <div
      onClick={handleScreenClick}
      className={`fixed inset-0 z-50 bg-[#0B0E14] text-slate-100 flex flex-col items-center justify-center overflow-hidden select-none cursor-crosshair transition-opacity duration-500 ${
        fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Inline Keyframes for Ripples */}
      <style>{`
        @keyframes seismicExpand {
          0% { transform: scale(0.25); opacity: 0.9; }
          100% { transform: scale(1.35); opacity: 0; }
        }
        @keyframes clickRipple {
          0% { transform: translate(-50%, -50%) scale(0.1); opacity: 0.85; }
          100% { transform: translate(-50%, -50%) scale(1.8); opacity: 0; }
        }
        .ripple-loop-1 {
          transform-box: fill-box;
          transform-origin: center;
          animation: seismicExpand 2.6s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .ripple-loop-2 {
          transform-box: fill-box;
          transform-origin: center;
          animation: seismicExpand 2.6s cubic-bezier(0.16, 1, 0.3, 1) 0.55s infinite;
        }
        .ripple-loop-3 {
          transform-box: fill-box;
          transform-origin: center;
          animation: seismicExpand 2.6s cubic-bezier(0.16, 1, 0.3, 1) 1.1s infinite;
        }
      `}</style>

      {/* Subtle Coordinate Grid Background */}
      <div
        className="absolute inset-0 pointer-events-none opacity-45"
        style={{
          backgroundImage:
            "linear-gradient(to right, #1B2332 1px, transparent 1px), linear-gradient(to bottom, #1B2332 1px, transparent 1px)",
          backgroundSize: "52px 52px",
        }}
      />

      {/* Faint Dashed Tectonic Fault-Line Arcs on Left & Right Edges */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-25"
        preserveAspectRatio="none"
        viewBox="0 0 1440 900"
      >
        <path
          d="M -20 180 C 180 210, 260 360, 120 480 C 20 560, 140 720, 290 880"
          fill="none"
          stroke="#F97316"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />
        <path
          d="M 1460 120 C 1280 200, 1240 340, 1340 480 C 1420 600, 1260 740, 1180 910"
          fill="none"
          stroke="#F97316"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />
      </svg>

      {/* Interactive Click-Anywhere Ripples */}
      {clickRipples.map((r) => (
        <div
          key={r.id}
          className="fixed pointer-events-none"
          style={{ left: r.x, top: r.y }}
        >
          <div
            className="w-40 h-40 rounded-full border border-sky-400/80"
            style={{
              animation: "clickRipple 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards",
            }}
          />
          <div
            className="w-24 h-24 rounded-full border border-red-500/80 absolute top-0 left-0"
            style={{
              animation:
                "clickRipple 1.2s cubic-bezier(0.16, 1, 0.3, 1) 0.18s forwards",
            }}
          />
        </div>
      ))}

      {/* Corner Telemetry Framing */}
      <div className="absolute top-6 left-7 text-[11px] font-mono tracking-wider text-slate-500">
        SYS // USGS-FEED-V1.0
      </div>
      <div className="absolute top-6 right-7 text-[11px] font-mono tracking-wider text-slate-500">
        LAT 34.12°N • LON 139.65°E
      </div>
      <div className="absolute bottom-6 left-7 flex items-center gap-2 text-[11px] font-mono tracking-wider text-slate-500">
        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
        SEISMIC TELEMETRY ACTIVE
      </div>
      <div className="absolute bottom-6 right-7 text-[11px] font-mono tracking-wider text-slate-500">
        EST. SYNC &lt; 2s
      </div>

      {/* Main Centered Stack */}
      <div className="relative z-10 flex flex-col items-center w-full max-w-[500px] px-6">
        {/* 1. Pulsing Seismic Epicenter Graphic */}
        <div
          onMouseEnter={() => {
            setEpicenterKey((k) => k + 1);
            spikeBoostRef.current = 0.9;
          }}
          className="relative w-64 h-52 flex items-center justify-center"
        >
          <svg
            key={epicenterKey}
            viewBox="0 0 280 220"
            className="w-full h-full overflow-visible"
          >
            <defs>
              <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Looping Expanding Ripples */}
            <circle
              cx="140"
              cy="110"
              r="76"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="1.2"
              className="ripple-loop-1"
            />
            <circle
              cx="140"
              cy="110"
              r="54"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="1.2"
              className="ripple-loop-2"
            />
            <circle
              cx="140"
              cy="110"
              r="34"
              fill="none"
              stroke="#EF4444"
              strokeWidth="1.2"
              className="ripple-loop-3"
            />

            {/* Static Concentric Reference Rings */}
            <circle
              cx="140"
              cy="110"
              r="76"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <circle
              cx="140"
              cy="110"
              r="54"
              fill="none"
              stroke="#F59E0B"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
            <circle
              cx="140"
              cy="110"
              r="34"
              fill="none"
              stroke="#EF4444"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />

            {/* Glowing Core */}
            <circle cx="140" cy="110" r="24" fill="url(#coreGlow)" />
            <circle cx="140" cy="110" r="5" fill="#E0F2FE" />

            {/* P-WAVE Callout (Top-Right) */}
            <polyline
              points="196,60 212,48 228,48"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <text
              x="232"
              y="51"
              fill="#94A3B8"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="0.08em"
            >
              P-WAVE
            </text>

            {/* S-WAVE Callout (Bottom-Left) */}
            <polyline
              points="96,136 74,152 54,152"
              fill="none"
              stroke="#EF4444"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <text
              x="12"
              y="155"
              fill="#94A3B8"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="0.08em"
            >
              S-WAVE
            </text>
          </svg>
        </div>

        {/* 2. QuakeWatch Brand Logo */}
        <div className="flex items-center gap-3 mt-1 mb-5">
          <div className="w-9 h-9 rounded-lg bg-[#131C2B] border border-sky-500/35 flex items-center justify-center shadow-lg shadow-sky-500/10">
            <Activity className="w-5 h-5 text-sky-400" />
          </div>
          <span className="text-3xl font-bold tracking-tight text-white">
            QuakeWatch
          </span>
        </div>

        {/* 3. Live Seismograph Waveform Card */}
        <div className="w-full bg-[#131822]/90 border border-[#222B3A] rounded-xl p-4 shadow-2xl">
          <div className="flex items-center justify-between text-[10px] font-mono tracking-wider mb-2">
            <span className="text-slate-300 font-semibold">
              LIVE SEISMOGRAPH
            </span>
            <span className="flex items-center gap-1.5 text-slate-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              CH 01 · VERTICAL
            </span>
          </div>

          <div className="relative h-[76px] rounded-lg bg-[#0B0E14] border border-[#1E2635] overflow-hidden flex items-center">
            <svg viewBox="0 0 440 76" className="w-full h-full">
              <defs>
                <linearGradient id="waveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.4" />
                  <stop offset="50%" stopColor="#38BDF8" stopOpacity="1" />
                  <stop offset="75%" stopColor="#10B981" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.4" />
                </linearGradient>
              </defs>
              {/* Subtle Centerline */}
              <line
                x1="0"
                y1="38"
                x2="440"
                y2="38"
                stroke="#1E2635"
                strokeWidth="1"
              />
              {/* Live Animated Waveform */}
              <path
                d={wavePath}
                fill="none"
                stroke="url(#waveGrad)"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mt-2">
            <span>-4 s</span>
            <span>-2 s</span>
            <span className="text-sky-400 font-semibold">NOW</span>
          </div>
        </div>

        {/* 4. Telemetry Boot Status & Progress Bar */}
        <div className="w-full mt-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="flex items-center gap-2 text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {statusText}
            </span>
            <span className="text-white font-semibold">{progress}%</span>
          </div>

          {/* Progress Track */}
          <div className="relative h-1.5 w-full rounded-full bg-[#1E2635] overflow-visible">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-sky-300 transition-all duration-100 relative"
              style={{ width: `${progress}%` }}
            >
              <span className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_10px_#38BDF8]" />
            </div>
          </div>

          {/* 3 System-Check Pills */}
          <div className="grid grid-cols-3 gap-2 pt-1 text-[10px] font-mono">
            <SystemCheckPill label="Tectonic Plates" done={progress >= 30} />
            <SystemCheckPill label="3D Globe Projection" done={progress >= 60} />
            <SystemCheckPill label="Global Epicenters" done={progress >= 95} />
          </div>
        </div>

        {/* 5. Interactive Micro-Cue */}
        <div className="mt-7 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#131822]/80 border border-[#222B3A] text-[11px] font-mono text-slate-400">
          <Crosshair className="w-3.5 h-3.5 text-slate-500" />
          Click anywhere to trigger a seismic ripple
        </div>
      </div>
    </div>
  );
}

function SystemCheckPill({ label, done }) {
  return (
    <div
      className={`px-2.5 py-1.5 rounded-md border text-center truncate transition-colors ${
        done
          ? "bg-[#131822] border-[#222B3A] text-slate-300"
          : "bg-[#0F141D] border-[#1E2635] text-slate-500"
      }`}
    >
      <span className={done ? "text-emerald-400 mr-1" : "text-sky-400 mr-1"}>
        {done ? "[✓]" : "[..]"}
      </span>
      {label}
    </div>
  );
}