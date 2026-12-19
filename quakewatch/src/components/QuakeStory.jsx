import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  geoOrthographic,
  geoPath,
  geoGraticule10,
  geoDistance,
} from "d3-geo";
import { feature } from "topojson-client";
import worldData from "world-atlas/countries-110m.json";
import { MapPin, Zap, Layers, Globe, Crosshair } from "lucide-react";
import { getSeverity, timeAgo } from "../utils/seismic";

const SIZE = 560;
const PLATES_URL =
  "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json";

function magToTntTons(mag) {
  return Math.pow(10, 1.5 * mag + 4.8) / 4.184e9;
}

function formatTnt(tons) {
  if (tons >= 1e6) return `${(tons / 1e6).toFixed(2)}M tons`;
  if (tons >= 1e3) return `${(tons / 1e3).toFixed(1)}k tons`;
  if (tons >= 1) return `${tons.toFixed(1)} tons`;
  return `${(tons * 1000).toFixed(0)} kg`;
}

export default function QuakeStory({
  quakes,
  timeframe,
  isDark,
  onJumpToQuake,
}) {
  const [activeStep, setActiveStep] = useState(0);
  const [rotation, setRotation] = useState([0, -18, 0]);
  const [scale, setScale] = useState(230);
  const [plateBoundaries, setPlateBoundaries] = useState(null);

  const stepRefs = useRef([]);
  const rotRef = useRef([0, -18, 0]);
  const scaleRef = useRef(230);

  const storyData = useMemo(() => {
    if (!quakes.length) return null;
    const strongest = quakes.reduce(
      (a, b) => (b.mag > a.mag ? b : a),
      quakes[0]
    );
    const totalEnergy = quakes.reduce((sum, q) => sum + magToTntTons(q.mag), 0);
    const strongestEnergy = magToTntTons(strongest.mag);
    const energySharePct =
      totalEnergy > 0 ? (strongestEnergy / totalEnergy) * 100 : 0;

    return {
      strongest,
      totalEnergy,
      strongestEnergy,
      energySharePct,
    };
  }, [quakes]);

  // Load tectonic plate boundaries
  useEffect(() => {
    let cancelled = false;
    fetch(PLATES_URL)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d?.features) setPlateBoundaries(d.features);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Observe scrolling narrative cards
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute("data-step"));
            if (!Number.isNaN(idx)) setActiveStep(idx);
          }
        });
      },
      { rootMargin: "-35% 0px -35% 0px", threshold: 0.1 }
    );

    stepRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [quakes.length]);

  // Smoothly animate 3D globe camera based on activeStep
  useEffect(() => {
    if (!storyData) return;
    const { strongest } = storyData;
    let frameId;

    const animate = () => {
      if (activeStep === 0) {
        // Step 0: Slow ambient spin, zoomed out
        rotRef.current = [(rotRef.current[0] + 0.18) % 360, -18, 0];
        scaleRef.current += (230 - scaleRef.current) * 0.08;
      } else {
        // Steps 1–3: Smooth fly-to strongest quake
        const targetLon = -strongest.lon;
        const targetLat = -strongest.lat;
        const targetScale = activeStep === 2 ? 380 : activeStep === 3 ? 340 : 320;

        // Shortest angular delta for longitude
        let dLon = ((targetLon - rotRef.current[0] + 540) % 360) - 180;
        let dLat = targetLat - rotRef.current[1];

        rotRef.current = [
          rotRef.current[0] + dLon * 0.08,
          rotRef.current[1] + dLat * 0.08,
          0,
        ];
        scaleRef.current += (targetScale - scaleRef.current) * 0.08;
      }

      setRotation([...rotRef.current]);
      setScale(scaleRef.current);
      frameId = requestAnimationFrame(animate);
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [activeStep, storyData]);

  const countries = useMemo(
    () => feature(worldData, worldData.objects.countries).features,
    []
  );
  const graticule = useMemo(() => geoGraticule10(), []);

  const projection = useMemo(
    () =>
      geoOrthographic()
        .scale(scale)
        .translate([SIZE / 2, SIZE / 2])
        .rotate(rotation)
        .clipAngle(90),
    [rotation, scale]
  );

  const pathGenerator = useMemo(
    () => geoPath().projection(projection),
    [projection]
  );

  if (!storyData) {
    return (
      <div
        className={`border rounded-2xl p-12 text-center ${
          isDark
            ? "bg-[#131822] border-[#222B3A]"
            : "bg-white border-slate-200"
        }`}
      >
        <p className="text-sm font-mono text-slate-400">
          Waiting for live USGS data to generate today&apos;s story...
        </p>
      </div>
    );
  }

  const { strongest, strongestEnergy, energySharePct } = storyData;
  const sev = getSeverity(strongest.mag);
  const depthType =
    strongest.depth < 70
      ? "shallow crustal"
      : strongest.depth <= 300
      ? "intermediate-depth"
      : "deep-mantle";

  const strongestCoords = projection([strongest.lon, strongest.lat]);
  const strongestVisible =
    geoDistance([strongest.lon, strongest.lat], [-rotation[0], -rotation[1]]) <=
    Math.PI / 2;

  const chapters = [
    {
      num: "01",
      label: "The Overview",
      icon: Globe,
      title: `${quakes.length} Tremors Around the Planet`,
      body: `In the last ${timeframe.toLowerCase()}, Earth's crust shifted ${
        quakes.length
      } times across active seismic zones. Scroll down to zoom in on the single most powerful rupture of this window.`,
    },
    {
      num: "02",
      label: "The Epicenter",
      icon: Crosshair,
      title: `M ${strongest.mag.toFixed(1)} — ${strongest.place}`,
      body: `Recorded ${timeAgo(strongest.time)} at ${strongest.lat.toFixed(
        2
      )}°, ${strongest.lon.toFixed(
        2
      )}°, this ${sev.label.toLowerCase()} earthquake struck at a depth of ${strongest.depth.toFixed(
        1
      )} km.`,
    },
    {
      num: "03",
      label: "The Fault Line",
      icon: Layers,
      title: "Why It Ruptured Here",
      body: `Tectonic plate boundaries now highlight the fault network surrounding the epicenter. As a ${depthType} rupture, stress accumulated along grinding rock plates until it snapped free.`,
    },
    {
      num: "04",
      label: "The Energy",
      icon: Zap,
      title: `${energySharePct.toFixed(1)}% of Global Energy`,
      body: `This single event released roughly ${formatTnt(
        strongestEnergy
      )} of TNT equivalent energy—accounting for ${energySharePct.toFixed(
        1
      )}% of all seismic energy recorded worldwide in the last ${timeframe.toLowerCase()}.`,
      showCta: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Column: 4 Scrolling Narrative Cards */}
      <div className="lg:col-span-5 space-y-6 lg:py-10">
        {chapters.map((ch, idx) => {
          const Icon = ch.icon;
          const isActive = activeStep === idx;

          return (
            <div
              key={ch.num}
              ref={(el) => (stepRefs.current[idx] = el)}
              data-step={idx}
              onClick={() => setActiveStep(idx)}
              className={`lg:min-h-[60vh] flex items-center cursor-pointer transition-opacity duration-300 ${
                isActive ? "opacity-100" : "opacity-40 hover:opacity-75"
              }`}
            >
              <div
                className={`w-full border rounded-2xl p-6 space-y-3.5 transition-all duration-300 ${
                  isActive
                    ? isDark
                      ? "bg-[#131822] border-sky-500/50 shadow-xl shadow-sky-500/5"
                      : "bg-white border-sky-400 shadow-md"
                    : isDark
                    ? "bg-[#131822] border-[#222B3A]"
                    : "bg-white border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="flex items-center gap-1.5 text-sky-400 font-semibold">
                    <Icon className="w-3.5 h-3.5" />
                    CHAPTER {ch.num}
                  </span>
                  <span className="uppercase tracking-wider text-slate-400">
                    {ch.label}
                  </span>
                </div>

                <h2 className="text-xl font-bold tracking-tight leading-snug">
                  {ch.title}
                </h2>

                <p
                  className={`text-sm leading-relaxed ${
                    isDark ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {ch.body}
                </p>

                {ch.showCta && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onJumpToQuake(strongest);
                    }}
                    className={`mt-2 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      isDark
                        ? "bg-[#0B0E14] border-sky-500/40 text-sky-300 hover:bg-[#1E2E42]"
                        : "bg-sky-50 border-sky-300 text-sky-700 hover:bg-sky-100"
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Inspect Epicenter on Live Map
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Right Column: Sticky 3D Globe Stage */}
      <div className="lg:col-span-7 lg:sticky lg:top-24">
        <div
          className={`border rounded-2xl p-5 flex flex-col items-center justify-between relative overflow-hidden ${
            isDark
              ? "bg-[#0B0E14] border-[#222B3A]"
              : "bg-slate-900 border-slate-800"
          }`}
        >
          {/* Top-Left Floating Status */}
          <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
            <span>STORY CAM // {chapters[activeStep].label.toUpperCase()}</span>
            <span className={sev.textClass}>
              PEAK: M {strongest.mag.toFixed(1)}
            </span>
          </div>

          {/* 3D Orthographic Globe */}
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="w-full max-w-[520px] h-auto select-none"
          >
            {/* Ocean */}
            <path
              d={pathGenerator({ type: "Sphere" })}
              fill="#0D1422"
              stroke="#1E2D42"
              strokeWidth="1.2"
            />
            {/* Graticule */}
            <path
              d={pathGenerator(graticule)}
              fill="none"
              stroke="#162133"
              strokeWidth="0.6"
            />
            {/* Countries */}
            <g>
              {countries.map((geo, idx) => (
                <path
                  key={geo.id || idx}
                  d={pathGenerator(geo)}
                  fill="#152033"
                  stroke="#273954"
                  strokeWidth="0.65"
                />
              ))}
            </g>

            {/* Tectonic Plate Boundaries (Fade in on Step 2+) */}
            {plateBoundaries && (
              <g
                pointerEvents="none"
                style={{
                  opacity: activeStep >= 2 ? 0.85 : 0,
                  transition: "opacity 600ms ease",
                }}
              >
                {plateBoundaries.map((b, idx) => (
                  <path
                    key={idx}
                    d={pathGenerator(b)}
                    fill="none"
                    stroke="#F97316"
                    strokeWidth="1.3"
                    strokeDasharray="4 3"
                  />
                ))}
              </g>
            )}

            {/* Background Quakes (Dimmed when zoomed onto strongest) */}
            {quakes.slice(0, 90).map((q) => {
              if (q.id === strongest.id) return null;
              const dist = geoDistance(
                [q.lon, q.lat],
                [-rotation[0], -rotation[1]]
              );
              if (dist > Math.PI / 2) return null;
              const pt = projection([q.lon, q.lat]);
              if (!pt) return null;
              return (
                <circle
                  key={q.id}
                  cx={pt[0]}
                  cy={pt[1]}
                  r={Math.max(2, (q.mag - 1.5) * 1.4)}
                  fill={getSeverity(q.mag).color}
                  fillOpacity={activeStep === 0 ? 0.7 : 0.2}
                />
              );
            })}

            {/* Strongest Quake Epicenter + Shockwave Rings */}
            {strongestVisible && strongestCoords && (
              <g>
                {/* Expanding Energy Shockwave on Step 3 */}
                {activeStep === 3 && (
                  <>
                    <circle
                      cx={strongestCoords[0]}
                      cy={strongestCoords[1]}
                      r="52"
                      fill={sev.color}
                      fillOpacity="0.12"
                      stroke={sev.color}
                      strokeOpacity="0.5"
                      strokeWidth="1.2"
                      className="quake-pulse"
                    />
                    <circle
                      cx={strongestCoords[0]}
                      cy={strongestCoords[1]}
                      r="28"
                      fill={sev.color}
                      fillOpacity="0.2"
                      stroke={sev.color}
                      strokeWidth="1.5"
                    />
                  </>
                )}

                {/* Epicenter Target Ring on Step 1+ */}
                {activeStep >= 1 && (
                  <circle
                    cx={strongestCoords[0]}
                    cy={strongestCoords[1]}
                    r="14"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                )}

                <circle
                  cx={strongestCoords[0]}
                  cy={strongestCoords[1]}
                  r="6"
                  fill={sev.color}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              </g>
            )}
          </svg>

          {/* Floating Energy Share Pill on Step 3 */}
          {activeStep === 3 && (
            <div className="mt-2 px-4 py-2 rounded-full bg-sky-500/15 border border-sky-500/40 text-xs font-mono text-sky-300">
              ⚡ {energySharePct.toFixed(1)}% of total {timeframe} global seismic
              energy ({formatTnt(strongestEnergy)} TNT)
            </div>
          )}
        </div>
      </div>
    </div>
  );
}