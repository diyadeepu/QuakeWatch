import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  geoOrthographic,
  geoPath,
  geoGraticule10,
  geoDistance,
} from "d3-geo";
import { feature } from "topojson-client";
import worldData from "world-atlas/countries-110m.json";
import { Activity, X, Pause, Play } from "lucide-react";
import { getSeverity } from "../utils/seismic";

const SIZE = 720;
const PLATES_URL =
  "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json";

export default function ZenMonitor({ quakes, timeframe, lastUpdated, onExit }) {
  const [rotation, setRotation] = useState([0, -18, 0]);
  const [isSpinning, setIsSpinning] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [plateBoundaries, setPlateBoundaries] = useState(null);
  const [clock, setClock] = useState(() => new Date());

  const dragStartRef = useRef({ x: 0, y: 0 });
  const rotStartRef = useRef([0, -18, 0]);

  // ESC key exits Zen Mode
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onExit]);

  // Live corner clock
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch subtle tectonic plate lines
  useEffect(() => {
    let cancelled = false;
    fetch(PLATES_URL)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.features) setPlateBoundaries(data.features);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Slow ambient auto-rotation
  useEffect(() => {
    if (!isSpinning || dragging) return;
    let frameId;
    const tick = () => {
      setRotation((prev) => [(prev[0] + 0.12) % 360, prev[1], 0]);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isSpinning, dragging]);

  const countries = useMemo(
    () => feature(worldData, worldData.objects.countries).features,
    []
  );
  const graticule = useMemo(() => geoGraticule10(), []);

  const projection = useMemo(
    () =>
      geoOrthographic()
        .scale(310)
        .translate([SIZE / 2, SIZE / 2])
        .rotate(rotation)
        .clipAngle(90),
    [rotation]
  );

  const pathGenerator = useMemo(
    () => geoPath().projection(projection),
    [projection]
  );

  const strongest = useMemo(() => {
    if (!quakes.length) return null;
    return quakes.reduce((a, b) => (b.mag > a.mag ? b : a), quakes[0]);
  }, [quakes]);

  const handleMouseDown = (e) => {
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    rotStartRef.current = [...rotation];
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setRotation([
      rotStartRef.current[0] + dx * 0.3,
      Math.max(-75, Math.min(75, rotStartRef.current[1] - dy * 0.3)),
      0,
    ]);
  };

  const handleMouseUp = () => setDragging(false);

  return (
    <div
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className={`fixed inset-0 z-50 bg-[#070A0F] text-slate-200 flex items-center justify-center overflow-hidden select-none ${
        dragging ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      {/* Subtle Ambient Radial Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at center, rgba(56,189,248,0.08) 0%, rgba(7,10,15,0.95) 68%)",
        }}
      />

      {/* Top-Left Minimalist Branding */}
      <div className="absolute top-6 left-7 flex items-center gap-2.5 text-xs font-mono text-slate-400">
        <Activity className="w-4 h-4 text-sky-400" />
        <span className="text-slate-200 font-semibold tracking-wide">
          QUAKEWATCH
        </span>
        <span className="text-slate-600">//</span>
        <span className="flex items-center gap-1.5 text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          AMBIENT MONITOR
        </span>
      </div>

      {/* Top-Right Controls: Pause Spin + Exit */}
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="absolute top-6 right-7 flex items-center gap-2"
      >
        <button
          onClick={() => setIsSpinning((s) => !s)}
          title={isSpinning ? "Pause rotation" : "Resume rotation"}
          className="px-3 py-1.5 rounded-lg bg-[#111722]/80 border border-[#1E293B] text-xs font-mono text-slate-400 hover:text-white hover:border-slate-500 flex items-center gap-1.5 transition cursor-pointer"
        >
          {isSpinning ? (
            <>
              <Pause className="w-3.5 h-3.5" /> Pause
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" /> Spin
            </>
          )}
        </button>

        <button
          onClick={onExit}
          className="px-3 py-1.5 rounded-lg bg-[#111722]/80 border border-[#1E293B] text-xs font-mono text-slate-400 hover:text-white hover:border-slate-500 flex items-center gap-1.5 transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" /> Exit (ESC)
        </button>
      </div>

      {/* Centered Full-Bleed 3D Rotating Globe */}
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="w-[min(88vw,86vh)] h-[min(88vw,86vh)] drop-shadow-[0_0_55px_rgba(56,189,248,0.12)]"
      >
        {/* Ocean Sphere */}
        <path
          d={pathGenerator({ type: "Sphere" })}
          fill="#0B111C"
          stroke="#1E2D42"
          strokeWidth="1.2"
        />

        {/* Subtle Graticule */}
        <path
          d={pathGenerator(graticule)}
          fill="none"
          stroke="#162133"
          strokeWidth="0.6"
        />

        {/* Landmasses */}
        <g>
          {countries.map((geo, idx) => (
            <path
              key={geo.id || idx}
              d={pathGenerator(geo)}
              fill="#111927"
              stroke="#24344D"
              strokeWidth="0.65"
            />
          ))}
        </g>

        {/* Faint Tectonic Plate Boundaries */}
        {plateBoundaries && (
          <g pointerEvents="none">
            {plateBoundaries.map((b, idx) => (
              <path
                key={idx}
                d={pathGenerator(b)}
                fill="none"
                stroke="#F97316"
                strokeOpacity="0.22"
                strokeWidth="0.9"
                strokeDasharray="3 3"
              />
            ))}
          </g>
        )}

        {/* Live Pulsing Epicenters */}
        {quakes.slice(0, 100).map((q) => {
          const dist = geoDistance(
            [q.lon, q.lat],
            [-rotation[0], -rotation[1]]
          );
          if (dist > Math.PI / 2) return null;

          const coords = projection([q.lon, q.lat]);
          if (!coords) return null;
          const [cx, cy] = coords;
          const sev = getSeverity(q.mag);
          const r = Math.max(3, Math.min(12, (q.mag - 1.2) * 2));

          return (
            <g key={q.id}>
              {q.mag >= 4.5 && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r + 6}
                  fill="none"
                  stroke={sev.color}
                  strokeWidth="1.2"
                  className="quake-pulse"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={r + 2.5}
                fill={sev.color}
                fillOpacity="0.18"
              />
              <circle cx={cx} cy={cy} r={Math.max(2, r * 0.45)} fill={sev.color} />
            </g>
          );
        })}
      </svg>

      {/* Bottom-Left Subtle Timestamp */}
      <div className="absolute bottom-6 left-7 text-xs font-mono text-slate-500 space-y-0.5">
        <p className="text-slate-300 text-sm">
          {clock.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}
        </p>
        <p>
          {quakes.length} EVENTS ({timeframe}) • SYNCED {lastUpdated.toUpperCase()}
        </p>
      </div>

      {/* Bottom-Right Peak Event Whisper */}
      {strongest && (
        <div className="absolute bottom-6 right-7 text-right text-xs font-mono text-slate-500 space-y-0.5 max-w-[280px]">
          <p className="text-[10px] tracking-widest uppercase">Peak Event</p>
          <p className="text-slate-200 truncate">
            <span className={getSeverity(strongest.mag).textClass}>
              M {strongest.mag.toFixed(1)}
            </span>{" "}
            • {strongest.place}
          </p>
        </div>
      )}
    </div>
  );
}