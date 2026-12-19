import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  geoEquirectangular,
  geoOrthographic,
  geoPath,
  geoGraticule10,
  geoDistance,
} from "d3-geo";
import { feature } from "topojson-client";
import worldData from "world-atlas/countries-110m.json";
import {
  Globe,
  Map as MapIcon,
  ExternalLink,
  Layers,
  Play,
  Pause,
  RotateCcw,
} from "lucide-react";
import { getSeverity, formatCoords } from "../utils/seismic";

const WIDTH = 800;
const HEIGHT = 430;
const LON_LINES = [-120, -60, 0, 60, 120];
const LAT_LINES = [-60, -30, 0, 30, 60];
const PLATES_URL =
  "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json";

export default function SeismicMap({
  quakes,
  selectedQuake,
  selectedIndex,
  onSelectQuake,
  zoom,
  onZoomChange,
  pan,
  onPanChange,
  isDark,
}) {
  // 2D vs 3D Globe mode
  const [mapMode, setMapMode] = useState("2d"); // "2d" | "3d"
  const [rotation, setRotation] = useState([0, -15, 0]); // [lon, lat, roll] for 3D globe

  // Drag state
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const rotStartRef = useRef([0, -15, 0]);
  const flyAnimRef = useRef(null);
  const hasMountedRef = useRef(false);
  const lastFlownIdRef = useRef(null);

  // Tectonic Plate Boundaries state
  const [showFaultLines, setShowFaultLines] = useState(true);
  const [plateBoundaries, setPlateBoundaries] = useState(null);

  // Time-Lapse state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(100);

  // Fetch tectonic plate boundaries once
  useEffect(() => {
    let cancelled = false;
    fetch(PLATES_URL)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.features) {
          setPlateBoundaries(data.features);
        }
      })
      .catch((err) => console.error("Failed to load fault lines:", err));
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset time-lapse whenever dataset changes
  useEffect(() => {
    setIsPlaying(false);
    setPlayhead(100);
  }, [quakes]);

  // Advance playhead while playing
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setPlayhead((prev) => {
        if (prev >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return Math.min(100, +(prev + 0.6).toFixed(2));
      });
    }, 50);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const countries = useMemo(
    () => feature(worldData, worldData.objects.countries).features,
    []
  );

  const graticule = useMemo(() => geoGraticule10(), []);

  // 2D Equirectangular projection
  const proj2D = useMemo(
    () =>
      geoEquirectangular()
        .scale(126)
        .translate([WIDTH / 2, HEIGHT / 2 + 12]),
    []
  );

  // 3D Orthographic projection
  const proj3D = useMemo(
    () =>
      geoOrthographic()
        .scale(185 * zoom)
        .translate([WIDTH / 2, HEIGHT / 2])
        .rotate(rotation)
        .clipAngle(90),
    [zoom, rotation]
  );

  const activeProjection = mapMode === "3d" ? proj3D : proj2D;
  const pathGenerator = useMemo(
    () => geoPath().projection(activeProjection),
    [activeProjection]
  );

  // Smooth Fly-To Camera when a new earthquake is selected
  useEffect(() => {
    if (!selectedQuake) return;

    // Skip auto-zoom on initial page load so the full world is visible first
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      lastFlownIdRef.current = selectedQuake.id;
      return;
    }

    if (lastFlownIdRef.current === selectedQuake.id) return;
    lastFlownIdRef.current = selectedQuake.id;

    if (mapMode === "2d") {
      const coords = proj2D([selectedQuake.lon, selectedQuake.lat]);
      if (!coords) return;
      const [px, py] = coords;
      const targetZoom = Math.max(zoom, 2.5);
      const maxPanX = ((targetZoom - 1) * WIDTH) / 2;
      const maxPanY = ((targetZoom - 1) * HEIGHT) / 2;

      const rawX = -(px - WIDTH / 2) * targetZoom;
      const rawY = -(py - HEIGHT / 2) * targetZoom;

      if (onZoomChange) onZoomChange(targetZoom);
      onPanChange({
        x: Math.max(-maxPanX, Math.min(maxPanX, rawX)),
        y: Math.max(-maxPanY, Math.min(maxPanY, rawY)),
      });
    } else {
      // Smoothly rotate 3D globe to face the epicenter
      if (flyAnimRef.current) cancelAnimationFrame(flyAnimRef.current);

      const startRot = [...rotation];
      const targetLon = -selectedQuake.lon;
      const targetLat = Math.max(-75, Math.min(75, -selectedQuake.lat));
      const deltaLon = ((targetLon - startRot[0] + 540) % 360) - 180;
      const deltaLat = targetLat - startRot[1];
      const duration = 700;
      const startTime = performance.now();

      const animate = (now) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3); // cubic ease-out
        setRotation([
          startRot[0] + deltaLon * ease,
          startRot[1] + deltaLat * ease,
          0,
        ]);
        if (t < 1) {
          flyAnimRef.current = requestAnimationFrame(animate);
        }
      };

      flyAnimRef.current = requestAnimationFrame(animate);
    }
  }, [selectedQuake, mapMode]);

  const mapQuakes = useMemo(() => quakes.slice(0, 80), [quakes]);

  // Time window for scrubber
  const { minTime, maxTime } = useMemo(() => {
    if (!mapQuakes.length) {
      const now = Date.now();
      return { minTime: now - 3600000, maxTime: now };
    }
    let min = mapQuakes[0].time;
    let max = mapQuakes[0].time;
    for (const q of mapQuakes) {
      if (q.time < min) min = q.time;
      if (q.time > max) max = q.time;
    }
    if (min === max) min = max - 60000;
    return { minTime: min, maxTime: max };
  }, [mapQuakes]);

  const currentTime = minTime + (playhead / 100) * (maxTime - minTime);
  const pulseWindow = (maxTime - minTime) * 0.06;

  const visibleQuakes = useMemo(() => {
    if (playhead >= 100) return mapQuakes;
    return mapQuakes.filter((q) => q.time <= currentTime);
  }, [mapQuakes, playhead, currentTime]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (playhead >= 100) setPlayhead(0);
      setIsPlaying(true);
    }
  };

  const handleResetTimelapse = () => {
    setIsPlaying(false);
    setPlayhead(100);
  };

  // Mouse drag: pan in 2D (when zoomed), spin Earth in 3D
  const handleMouseDown = (e) => {
    if (mapMode === "2d" && zoom <= 1) return;
    if (flyAnimRef.current) cancelAnimationFrame(flyAnimRef.current);
    setDragging(true);
    if (mapMode === "3d") {
      setDragStart({ x: e.clientX, y: e.clientY });
      rotStartRef.current = [...rotation];
    } else {
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    if (mapMode === "3d") {
      const sensitivity = 0.35 / Math.sqrt(zoom);
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      setRotation([
        rotStartRef.current[0] + dx * sensitivity,
        Math.max(-80, Math.min(80, rotStartRef.current[1] - dy * sensitivity)),
        0,
      ]);
    } else {
      const maxPanX = ((zoom - 1) * WIDTH) / 2;
      const maxPanY = ((zoom - 1) * HEIGHT) / 2;
      const nextX = Math.max(
        -maxPanX,
        Math.min(maxPanX, e.clientX - dragStart.x)
      );
      const nextY = Math.max(
        -maxPanY,
        Math.min(maxPanY, e.clientY - dragStart.y)
      );
      onPanChange({ x: nextX, y: nextY });
    }
  };

  const handleMouseUp = () => setDragging(false);

  const transform2D = `translate(${WIDTH / 2 + pan.x}, ${
    HEIGHT / 2 + pan.y
  }) scale(${zoom}) translate(${-WIDTH / 2}, ${-HEIGHT / 2})`;

  const formattedPlayheadTime =
    playhead >= 100
      ? "LIVE"
      : new Date(currentTime).toLocaleString([], {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });

  const isDraggable = mapMode === "3d" || zoom > 1;

  return (
    <div
      className={`rounded-2xl overflow-hidden flex flex-col border transition-colors ${
        isDark
          ? "bg-[#131822] border-[#222B3A]"
          : "bg-white border-slate-200 shadow-sm"
      }`}
    >
      {/* Map Header */}
      <div
        className={`px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
          isDark ? "border-[#222B3A]" : "border-slate-200"
        }`}
      >
        <div
          className={`flex items-center gap-2 text-sm font-semibold ${
            isDark ? "text-slate-100" : "text-slate-900"
          }`}
        >
          <Globe className="w-4 h-4 text-sky-500" />
          Global Seismic Map
          <span className="text-[11px] font-mono font-normal text-slate-400">
            {mapMode === "3d"
              ? "(drag to spin)"
              : zoom > 1
              ? "(drag to pan)"
              : ""}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {/* 2D Map / 3D Globe Toggle */}
          <div
            className={`flex items-center border p-0.5 rounded-lg text-xs font-mono ${
              isDark
                ? "bg-[#0B0E14] border-[#222B3A]"
                : "bg-slate-100 border-slate-200"
            }`}
          >
            <button
              onClick={() => setMapMode("2d")}
              className={`flex items-center gap-1 px-2 py-1 rounded-md transition cursor-pointer ${
                mapMode === "2d"
                  ? isDark
                    ? "bg-[#1E2E42] text-sky-300 font-semibold"
                    : "bg-white text-sky-600 font-semibold shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <MapIcon className="w-3 h-3" /> 2D
            </button>
            <button
              onClick={() => setMapMode("3d")}
              className={`flex items-center gap-1 px-2 py-1 rounded-md transition cursor-pointer ${
                mapMode === "3d"
                  ? isDark
                    ? "bg-[#1E2E42] text-sky-300 font-semibold"
                    : "bg-white text-sky-600 font-semibold shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Globe className="w-3 h-3" /> 3D Globe
            </button>
          </div>

          {/* Show Fault Lines Toggle */}
          <button
            onClick={() => setShowFaultLines((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
              showFaultLines
                ? isDark
                  ? "bg-orange-500/15 border-orange-500/40 text-orange-300"
                  : "bg-orange-50 border-orange-300 text-orange-700"
                : isDark
                ? "bg-[#0B0E14] border-[#222B3A] text-slate-400 hover:text-white"
                : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Fault Lines
          </button>
        </div>
      </div>

      {/* Interactive SVG Map Area */}
      <div
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative min-h-[430px] flex items-center justify-center overflow-hidden ${
          isDark ? "bg-[#0B0E14]" : "bg-slate-100"
        } ${
          isDraggable ? (dragging ? "cursor-grabbing" : "cursor-grab") : ""
        }`}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-full select-none"
        >
          <g
            transform={mapMode === "2d" ? transform2D : undefined}
            style={{
              transition:
                mapMode === "2d" && !dragging
                  ? "transform 650ms cubic-bezier(0.22, 1, 0.36, 1)"
                  : "none",
            }}
          >
            {mapMode === "3d" ? (
              <>
                {/* 3D Ocean Sphere */}
                <path
                  d={pathGenerator({ type: "Sphere" })}
                  fill={isDark ? "#0D131F" : "#DBEAFE"}
                  stroke={isDark ? "#24344D" : "#93C5FD"}
                  strokeWidth="1.2"
                />
                {/* 3D Graticule Grid */}
                <path
                  d={pathGenerator(graticule)}
                  fill="none"
                  stroke={isDark ? "#1B2638" : "#BFDBFE"}
                  strokeWidth="0.6"
                />
              </>
            ) : (
              <>
                {/* 2D Longitude Gridlines & Labels */}
                {LON_LINES.map((lon) => {
                  const x = proj2D([lon, 0])[0];
                  const label =
                    lon === 0
                      ? "0°"
                      : lon < 0
                      ? `${Math.abs(lon)}°W`
                      : `${lon}°E`;
                  return (
                    <g key={lon}>
                      <line
                        x1={x}
                        y1={24}
                        x2={x}
                        y2={HEIGHT}
                        stroke={isDark ? "#1B2332" : "#E2E8F0"}
                        strokeWidth={0.7 / zoom}
                      />
                      <text
                        x={x}
                        y={16}
                        textAnchor="middle"
                        fill="#64748B"
                        fontSize={9 / Math.sqrt(zoom)}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {/* 2D Latitude Gridlines */}
                {LAT_LINES.map((lat) => {
                  const y = proj2D([0, lat])[1];
                  return (
                    <line
                      key={lat}
                      x1={0}
                      y1={y}
                      x2={WIDTH}
                      y2={y}
                      stroke={isDark ? "#1B2332" : "#E2E8F0"}
                      strokeWidth={0.7 / zoom}
                    />
                  );
                })}
              </>
            )}

            {/* World Landmasses */}
            <g>
              {countries.map((geo, idx) => (
                <path
                  key={geo.id || idx}
                  d={pathGenerator(geo)}
                  fill={isDark ? "#111723" : "#FFFFFF"}
                  stroke={isDark ? "#243044" : "#CBD5E1"}
                  strokeWidth={mapMode === "3d" ? 0.6 : 0.6 / zoom}
                />
              ))}
            </g>

            {/* Tectonic Plate Boundaries Overlay */}
            {showFaultLines && plateBoundaries && (
              <g pointerEvents="none">
                {plateBoundaries.map((boundary, idx) => (
                  <path
                    key={idx}
                    d={pathGenerator(boundary)}
                    fill="none"
                    stroke="#F97316"
                    strokeOpacity={isDark ? 0.45 : 0.65}
                    strokeWidth={mapMode === "3d" ? 1.1 : 1.1 / zoom}
                    strokeDasharray={
                      mapMode === "3d"
                        ? "3 2"
                        : `${3 / zoom} ${2 / zoom}`
                    }
                  />
                ))}
              </g>
            )}

            {/* Earthquake Epicenters */}
            {visibleQuakes.map((q) => {
              // In 3D mode, hide quakes on the back hemisphere of the globe
              if (mapMode === "3d") {
                const dist = geoDistance(
                  [q.lon, q.lat],
                  [-rotation[0], -rotation[1]]
                );
                if (dist > Math.PI / 2) return null;
              }

              const coords = activeProjection([q.lon, q.lat]);
              if (!coords) return null;
              const [cx, cy] = coords;
              const sev = getSeverity(q.mag);
              const isSelected = selectedQuake?.id === q.id;
              const isFresh =
                playhead < 100 && currentTime - q.time <= pulseWindow;
              const scaleFactor = mapMode === "3d" ? 1 : 1 / Math.sqrt(zoom);
              const baseR =
                Math.max(3.5, Math.min(13, (q.mag - 1.2) * 2.1)) * scaleFactor;

              return (
                <g
                  key={q.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectQuake(q);
                  }}
                  className="cursor-pointer"
                >
                  {(isSelected || isFresh || q.mag >= 6.0) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={baseR + 5 * scaleFactor}
                      fill="none"
                      stroke={sev.color}
                      strokeWidth={1.3 * scaleFactor}
                      className="quake-pulse"
                    />
                  )}

                  <circle
                    cx={cx}
                    cy={cy}
                    r={baseR + (isSelected || isFresh ? 7 : 3) * scaleFactor}
                    fill={sev.color}
                    fillOpacity={isSelected || isFresh ? 0.28 : 0.14}
                    stroke={sev.color}
                    strokeOpacity={isSelected || isFresh ? 0.95 : 0.5}
                    strokeWidth={
                      (isSelected || isFresh ? 1.2 : 0.8) * scaleFactor
                    }
                  />

                  <circle
                    cx={cx}
                    cy={cy}
                    r={Math.max(2.2 * scaleFactor, baseR * 0.48)}
                    fill={sev.color}
                  />

                  {isSelected && (
                    <g
                      transform={`translate(${cx + 10 * scaleFactor}, ${
                        cy - 16 * scaleFactor
                      }) scale(${scaleFactor})`}
                    >
                      <rect
                        x="0"
                        y="0"
                        width="48"
                        height="19"
                        rx="4"
                        fill={isDark ? "#131822" : "#FFFFFF"}
                        stroke={sev.color}
                        strokeWidth="1"
                      />
                      <text
                        x="24"
                        y="13"
                        textAnchor="middle"
                        fill={sev.color}
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        M {q.mag.toFixed(1)}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* Bottom-Left Floating Magnitude Scale */}
        <div
          className={`absolute bottom-4 left-4 backdrop-blur-md border rounded-xl px-4 py-3 ${
            isDark
              ? "bg-[#131822]/90 border-[#222B3A]"
              : "bg-white/90 border-slate-200 shadow-sm"
          }`}
        >
          <p className="text-[10px] font-mono tracking-wider uppercase text-slate-400 mb-2">
            Magnitude Scale
          </p>
          <div
            className={`flex items-center gap-4 text-xs ${
              isDark ? "text-slate-300" : "text-slate-700"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" /> Minor
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Moderate
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F97316]" /> Strong
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" /> Major
            </span>
          </div>
        </div>

        {/* Bottom-Right Floating Selected Event Card */}
        {selectedQuake && (
          <div
            className={`absolute bottom-4 right-4 w-[310px] backdrop-blur-md border rounded-xl p-4 shadow-xl space-y-2.5 ${
              isDark
                ? "bg-[#131822]/95 border-[#222B3A]"
                : "bg-white/95 border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
              <span>Selected Event</span>
              <span>
                {String(selectedIndex + 1).padStart(2, "0")} /{" "}
                {String(quakes.length).padStart(2, "0")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded text-xs font-mono font-bold border ${
                  getSeverity(selectedQuake.mag).badgeBg
                }`}
              >
                M {selectedQuake.mag.toFixed(1)}
              </span>
              <span
                className={`text-xs font-semibold truncate ${
                  isDark ? "text-white" : "text-slate-900"
                }`}
              >
                • {selectedQuake.place}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>
                Depth{" "}
                <strong className={isDark ? "text-slate-200" : "text-slate-800"}>
                  {selectedQuake.depth.toFixed(1)} km
                </strong>
              </span>
              <span>{formatCoords(selectedQuake.lat, selectedQuake.lon)}</span>
            </div>

            <div
              className={`pt-2 border-t flex items-center justify-between text-[11px] ${
                isDark ? "border-[#222B3A]" : "border-slate-200"
              }`}
            >
              <span className="text-slate-400">
                Tsunami Alert:{" "}
                <strong
                  className={
                    selectedQuake.tsunami
                      ? "text-red-500"
                      : isDark
                      ? "text-slate-200"
                      : "text-slate-800"
                  }
                >
                  {selectedQuake.tsunami ? "Advisory Active" : "No Warning"}
                </strong>
              </span>
              <a
                href={selectedQuake.url}
                target="_blank"
                rel="noreferrer"
                className="text-sky-500 hover:text-sky-400 font-medium flex items-center gap-1"
              >
                View USGS Report <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Seismic Time-Lapse Scrubber Bar */}
      <div
        className={`px-5 py-3 border-t flex flex-wrap items-center gap-3 ${
          isDark
            ? "border-[#222B3A] bg-[#0F141D]"
            : "border-slate-200 bg-slate-50"
        }`}
      >
        <button
          onClick={handleTogglePlay}
          disabled={mapQuakes.length === 0}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-40 ${
            isPlaying
              ? "bg-sky-500 text-white"
              : isDark
              ? "bg-[#1E2E42] text-sky-300 hover:bg-sky-500/30 border border-sky-500/30"
              : "bg-sky-600 text-white hover:bg-sky-700"
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5 fill-current" /> Pause
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" /> Time-Lapse
            </>
          )}
        </button>

        {playhead < 100 && (
          <button
            onClick={handleResetTimelapse}
            title="Return to Live"
            className={`p-1.5 rounded-lg border transition cursor-pointer ${
              isDark
                ? "bg-[#131822] border-[#222B3A] text-slate-400 hover:text-white"
                : "bg-white border-slate-200 text-slate-500 hover:text-slate-900"
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}

        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={playhead}
          onChange={(e) => {
            setIsPlaying(false);
            setPlayhead(Number(e.target.value));
          }}
          className="flex-1 min-w-[140px] accent-sky-500 cursor-pointer"
        />

        <div className="flex items-center gap-2.5 text-xs font-mono">
          <span
            className={`px-2 py-0.5 rounded border ${
              playhead >= 100
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                : isDark
                ? "bg-[#131822] border-[#222B3A] text-sky-300"
                : "bg-white border-slate-200 text-sky-700"
            }`}
          >
            {formattedPlayheadTime}
          </span>
          <span className="text-slate-400">
            {visibleQuakes.length}/{mapQuakes.length}
          </span>
        </div>
      </div>
    </div>
  );
}