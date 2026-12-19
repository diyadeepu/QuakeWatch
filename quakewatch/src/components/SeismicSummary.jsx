import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  Activity,
  Flame,
  Zap,
  Layers,
  MapPin,
  ArrowUpRight,
  Clock,
  Users,
  ArrowDownToLine,
  ShieldAlert,
} from "lucide-react";
import { getSeverity, timeAgo } from "../utils/seismic";

function magToTntTons(mag) {
  const joules = Math.pow(10, 1.5 * mag + 4.8);
  return joules / 4.184e9;
}

function formatTnt(tons) {
  if (tons >= 1e6) return `${(tons / 1e6).toFixed(2)}M tons`;
  if (tons >= 1e3) return `${(tons / 1e3).toFixed(1)}k tons`;
  if (tons >= 1) return `${tons.toFixed(1)} tons`;
  return `${(tons * 1000).toFixed(0)} kg`;
}

const US_STATE_ABBR = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas",
  CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho",
  IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas",
  KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi",
  MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma",
  OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia",
  WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico", VI: "U.S. Virgin Islands",
  GU: "Guam", AS: "American Samoa",
};

function extractRegion(place) {
  if (!place) return "Unknown";
  let raw = place.trim();
  const parts = raw.split(",");
  if (parts.length > 1) {
    raw = parts[parts.length - 1].trim();
  } else {
    const ofSplit = raw.split(" of ");
    if (ofSplit.length > 1) raw = ofSplit[ofSplit.length - 1].trim();
  }
  const upper = raw.toUpperCase();
  return US_STATE_ABBR[upper] || raw;
}

export default function SeismicSummary({
  quakes,
  timeframe,
  isDark,
  onJumpToQuake,
}) {
  const [activeBeat, setActiveBeat] = useState(0);
  const [hoveredHour, setHoveredHour] = useState(null);
  const beatRefs = useRef([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute("data-beat"));
            if (!Number.isNaN(idx)) setActiveBeat(idx);
          }
        });
      },
      { rootMargin: "-35% 0px -35% 0px", threshold: 0.1 }
    );

    beatRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [quakes.length]);

  const analytics = useMemo(() => {
    if (!quakes.length) return null;

    let totalEnergy = 0;
    let strongest = quakes[0];
    let deepest = quakes[0];
    let mostFelt = null;

    const severityBuckets = {
      Minor: { count: 0, energy: 0, color: "#10B981", range: "< 3.5" },
      Moderate: { count: 0, energy: 0, color: "#F59E0B", range: "3.5 – 4.9" },
      Strong: { count: 0, energy: 0, color: "#F97316", range: "5.0 – 5.9" },
      Major: { count: 0, energy: 0, color: "#EF4444", range: "6.0+" },
    };

    const depthBuckets = { shallow: 0, intermediate: 0, deep: 0 };
    const regionMap = {};
    const hourlyBuckets = Array.from({ length: 24 }, (_, hr) => ({
      hour: hr,
      count: 0,
      maxMag: 0,
      topQuake: null,
    }));

    for (const q of quakes) {
      const energy = magToTntTons(q.mag);
      totalEnergy += energy;

      if (q.mag > strongest.mag) strongest = q;
      if (q.depth > deepest.depth) deepest = q;
      if (q.felt && (!mostFelt || q.felt > mostFelt.felt)) mostFelt = q;

      const sev = getSeverity(q.mag).label;
      severityBuckets[sev].count += 1;
      severityBuckets[sev].energy += energy;

      if (q.depth < 70) depthBuckets.shallow += 1;
      else if (q.depth <= 300) depthBuckets.intermediate += 1;
      else depthBuckets.deep += 1;

      const region = extractRegion(q.place);
      if (!regionMap[region]) {
        regionMap[region] = { name: region, count: 0, maxMag: q.mag };
      }
      regionMap[region].count += 1;
      if (q.mag > regionMap[region].maxMag) regionMap[region].maxMag = q.mag;

      const hr = new Date(q.time).getHours();
      hourlyBuckets[hr].count += 1;
      if (q.mag > hourlyBuckets[hr].maxMag) {
        hourlyBuckets[hr].maxMag = q.mag;
        hourlyBuckets[hr].topQuake = q;
      }
    }

    let verdict = {
      label: "Normal Activity",
      badgeClass: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
      desc: "Global seismic energy release is within typical background levels.",
    };
    if (strongest.mag >= 6.5 || severityBuckets.Major.count >= 2) {
      verdict = {
        label: "High Activity",
        badgeClass: "bg-red-500/15 border-red-500/40 text-red-400",
        desc: "Major tectonic rupture detected with elevated global energy output.",
      };
    } else if (strongest.mag >= 5.5 || severityBuckets.Strong.count >= 4) {
      verdict = {
        label: "Elevated Activity",
        badgeClass: "bg-amber-500/15 border-amber-500/40 text-amber-400",
        desc: "Multiple strong tremors recorded across active plate boundaries.",
      };
    } else if (quakes.length < 25) {
      verdict = {
        label: "Quiet Window",
        badgeClass: "bg-sky-500/15 border-sky-500/40 text-sky-400",
        desc: "Relatively few tremors recorded during this monitoring window.",
      };
    }

    const topRegions = Object.values(regionMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const maxHourCount = Math.max(1, ...hourlyBuckets.map((h) => h.count));
    const peakHour = hourlyBuckets.reduce(
      (best, cur) => (cur.count > best.count ? cur : best),
      hourlyBuckets[0]
    );

    return {
      totalEnergy,
      strongest,
      deepest,
      mostFelt,
      severityBuckets,
      depthBuckets,
      topRegions,
      hourlyBuckets,
      maxHourCount,
      peakHour,
      verdict,
    };
  }, [quakes]);

  const cardClass = isDark
    ? "bg-[#131822] border-[#222B3A]"
    : "bg-white border-slate-200 shadow-xs";

  if (!analytics) {
    return (
      <div className={`border rounded-2xl p-12 text-center ${cardClass}`}>
        <p className="text-sm font-mono text-slate-400">
          No seismic data available for this timeframe yet.
        </p>
      </div>
    );
  }

  const {
    totalEnergy,
    strongest,
    deepest,
    mostFelt,
    severityBuckets,
    depthBuckets,
    topRegions,
    hourlyBuckets,
    maxHourCount,
    peakHour,
    verdict,
  } = analytics;

  const totalCount = quakes.length;
  const shallowPct = Math.round((depthBuckets.shallow / totalCount) * 100);
  const interPct = Math.round((depthBuckets.intermediate / totalCount) * 100);
  const deepPct = Math.max(0, 100 - shallowPct - interPct);

  const activeClockBucket =
    hoveredHour !== null ? hourlyBuckets[hoveredHour] : peakHour;

  const beats = [
    {
      step: "01 / 04",
      tag: "Activity Verdict",
      title: `${verdict.label} Across the Globe`,
      body: `Over the last ${timeframe.toLowerCase()}, ${totalCount} earthquakes released an estimated ${formatTnt(
        totalEnergy
      )} of TNT equivalent energy. ${verdict.desc}`,
    },
    {
      step: "02 / 04",
      tag: "24-Hour Rhythm",
      title: `Peak Activity at ${String(peakHour.hour).padStart(2, "0")}:00`,
      body: `Seismic activity peaked with ${peakHour.count} events in a single hour${
        peakHour.topQuake
          ? `, led by an M ${peakHour.topQuake.mag.toFixed(1)} near ${
              peakHour.topQuake.place
            }.`
          : "."
      } Hover any spoke on the clock to inspect individual hours.`,
    },
    {
      step: "03 / 04",
      tag: "Regional Hotspots",
      title: `${topRegions[0]?.name || "Global"} Leads Activity`,
      body: `${topRegions[0]?.name} accounts for ${Math.round(
        ((topRegions[0]?.count || 0) / totalCount) * 100
      )}% of all recorded tremors in this window, with a peak magnitude of M ${(
        topRegions[0]?.maxMag || 0
      ).toFixed(1)}.`,
    },
    {
      step: "04 / 04",
      tag: "Crust to Mantle",
      title: `${shallowPct}% of Quakes Are Shallow`,
      body: `Most tremors ruptured less than 70 km beneath the surface. Shallow earthquakes transfer energy directly to the ground, while deep-mantle quakes (${deepPct}%) lose intensity before reaching the surface.`,
    },
  ];

  return (
    <div className="space-y-10">
      {/* Guided Scrollytelling Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Scrolling Narrative Beats */}
        <div className="lg:col-span-5 space-y-6 lg:py-8">
          {beats.map((beat, idx) => {
            const isActive = activeBeat === idx;
            return (
              <div
                key={beat.step}
                ref={(el) => (beatRefs.current[idx] = el)}
                data-beat={idx}
                onClick={() => setActiveBeat(idx)}
                className={`lg:min-h-[52vh] flex items-center cursor-pointer transition-opacity duration-300 ${
                  isActive ? "opacity-100" : "opacity-45 hover:opacity-75"
                }`}
              >
                <div
                  className={`w-full border rounded-2xl p-6 space-y-3 transition-all duration-300 ${
                    isActive
                      ? isDark
                        ? "bg-[#131822] border-sky-500/50 shadow-lg shadow-sky-500/5"
                        : "bg-white border-sky-400 shadow-md"
                      : cardClass
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-sky-400 font-semibold">
                      {beat.step}
                    </span>
                    <span className="uppercase tracking-wider text-slate-400">
                      {beat.tag}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold tracking-tight">
                    {beat.title}
                  </h2>
                  <p
                    className={`text-sm leading-relaxed ${
                      isDark ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    {beat.body}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: Sticky Visual Stage */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div
            className={`border rounded-2xl p-6 min-h-[460px] flex flex-col justify-between relative overflow-hidden ${cardClass}`}
          >
            {/* Stage Step Indicator */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-500/15">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Briefing Stage • {beats[activeBeat].tag}
              </span>
              <div className="flex items-center gap-1.5">
                {beats.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveBeat(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      activeBeat === idx
                        ? "w-6 bg-sky-400"
                        : isDark
                        ? "w-1.5 bg-[#222B3A]"
                        : "w-1.5 bg-slate-300"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Crossfading Visual Content */}
            <div className="flex-1 flex flex-col justify-center py-6">
              {/* BEAT 0: Activity Verdict + Energy Split */}
              {activeBeat === 0 && (
                <div className="space-y-6 animate-fadeIn">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold border ${verdict.badgeClass}`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {verdict.label}
                    </span>
                    <div className="flex items-center gap-5 font-mono">
                      <div>
                        <p className="text-[10px] text-slate-400">EVENTS</p>
                        <p className="text-2xl font-bold">{totalCount}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">PEAK</p>
                        <p
                          className={`text-2xl font-bold ${
                            getSeverity(strongest.mag).textClass
                          }`}
                        >
                          M {strongest.mag.toFixed(1)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">TNT ENERGY</p>
                        <p className="text-2xl font-bold text-sky-400">
                          {formatTnt(totalEnergy)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Magnitude vs Energy Bars */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        Count vs. Energy Share
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        LEFT: COUNT • RIGHT: ENERGY
                      </span>
                    </div>
                    {Object.entries(severityBuckets).map(([label, data]) => {
                      const countPct = (data.count / totalCount) * 100;
                      const energyPct =
                        totalEnergy > 0 ? (data.energy / totalEnergy) * 100 : 0;
                      return (
                        <div key={label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: data.color }}
                              />
                              {label} ({data.range})
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {data.count} ({countPct.toFixed(0)}%) •{" "}
                              <strong className={isDark ? "text-white" : "text-slate-900"}>
                                {energyPct < 0.1 && energyPct > 0
                                  ? "<0.1%"
                                  : `${energyPct.toFixed(1)}%`}
                              </strong>
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div
                              className={`h-1.5 rounded-full overflow-hidden ${
                                isDark ? "bg-[#0B0E14]" : "bg-slate-100"
                              }`}
                            >
                              <div
                                className="h-full rounded-full opacity-55"
                                style={{
                                  width: `${countPct}%`,
                                  backgroundColor: data.color,
                                }}
                              />
                            </div>
                            <div
                              className={`h-1.5 rounded-full overflow-hidden ${
                                isDark ? "bg-[#0B0E14]" : "bg-slate-100"
                              }`}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${energyPct}%`,
                                  backgroundColor: data.color,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* BEAT 1: 24-Hour Seismic Clock */}
              {activeBeat === 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
                  <svg
                    viewBox="0 0 260 260"
                    className="w-64 h-64 shrink-0 select-none"
                  >
                    <circle
                      cx="130"
                      cy="130"
                      r="102"
                      fill="none"
                      stroke={isDark ? "#1E2635" : "#E2E8F0"}
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx="130"
                      cy="130"
                      r="52"
                      fill={isDark ? "#0B0E14" : "#F8FAFC"}
                      stroke={isDark ? "#222B3A" : "#CBD5E1"}
                      strokeWidth="1"
                    />
                    {hourlyBuckets.map((b) => {
                      const angle = (b.hour / 24) * Math.PI * 2 - Math.PI / 2;
                      const innerR = 56;
                      const barLen =
                        b.count === 0
                          ? 4
                          : 10 + (b.count / maxHourCount) * 40;
                      const outerR = innerR + barLen;
                      const x1 = 130 + Math.cos(angle) * innerR;
                      const y1 = 130 + Math.sin(angle) * innerR;
                      const x2 = 130 + Math.cos(angle) * outerR;
                      const y2 = 130 + Math.sin(angle) * outerR;
                      const isHovered = hoveredHour === b.hour;
                      const color =
                        b.count === 0
                          ? isDark
                            ? "#222B3A"
                            : "#CBD5E1"
                          : getSeverity(b.maxMag).color;
                      return (
                        <line
                          key={b.hour}
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={color}
                          strokeWidth={isHovered ? 8 : 5.5}
                          strokeLinecap="round"
                          strokeOpacity={
                            hoveredHour === null || isHovered ? 0.95 : 0.3
                          }
                          onMouseEnter={() => setHoveredHour(b.hour)}
                          onMouseLeave={() => setHoveredHour(null)}
                          className="cursor-pointer transition-all duration-150"
                        />
                      );
                    })}
                    {[
                      { label: "00h", x: 130, y: 16 },
                      { label: "06h", x: 244, y: 134 },
                      { label: "12h", x: 130, y: 252 },
                      { label: "18h", x: 16, y: 134 },
                    ].map((t) => (
                      <text
                        key={t.label}
                        x={t.x}
                        y={t.y}
                        textAnchor="middle"
                        fill="#64748B"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {t.label}
                      </text>
                    ))}
                    <text
                      x="130"
                      y="124"
                      textAnchor="middle"
                      fill={isDark ? "#F8FAFC" : "#0F172A"}
                      fontSize="22"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {activeClockBucket.count}
                    </text>
                    <text
                      x="130"
                      y="142"
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {String(activeClockBucket.hour).padStart(2, "0")}:00 HR
                    </text>
                  </svg>

                  <div className="space-y-3 flex-1 w-full">
                    <div
                      className={`p-4 rounded-xl border ${
                        isDark
                          ? "bg-[#0B0E14] border-[#222B3A]"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        {hoveredHour !== null
                          ? "Selected Hour"
                          : "Peak Activity Hour"}
                      </p>
                      <p className="text-lg font-mono font-bold mt-1">
                        {String(activeClockBucket.hour).padStart(2, "0")}:00 –{" "}
                        {String((activeClockBucket.hour + 1) % 24).padStart(
                          2,
                          "0"
                        )}
                        :00
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {activeClockBucket.count} earthquakes recorded
                      </p>
                    </div>

                    {activeClockBucket.topQuake && (
                      <button
                        onClick={() =>
                          onJumpToQuake(activeClockBucket.topQuake)
                        }
                        className={`w-full text-left p-4 rounded-xl border transition cursor-pointer ${
                          isDark
                            ? "bg-[#0B0E14] border-[#222B3A] hover:border-sky-500/50"
                            : "bg-slate-50 border-slate-200 hover:border-sky-400"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                          <span>STRONGEST IN HOUR</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-sky-400" />
                        </div>
                        <p className="text-xs font-semibold truncate">
                          M {activeClockBucket.topQuake.mag.toFixed(1)} •{" "}
                          {activeClockBucket.topQuake.place}
                        </p>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* BEAT 2: Top Active Hotspots */}
              {activeBeat === 2 && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Flame className="w-4 h-4 text-orange-500" />
                    Top 5 Active Hotspots
                  </div>
                  {topRegions.map((reg, idx) => {
                    const pct = Math.round((reg.count / totalCount) * 100);
                    const sev = getSeverity(reg.maxMag);
                    return (
                      <div key={reg.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-slate-500 w-5">
                              0{idx + 1}
                            </span>
                            <span className="font-semibold truncate">
                              {reg.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-mono shrink-0">
                            <span className={`text-[11px] ${sev.textClass}`}>
                              Max M {reg.maxMag.toFixed(1)}
                            </span>
                            <span className="text-slate-400">
                              {reg.count} ({pct}%)
                            </span>
                          </div>
                        </div>
                        <div
                          className={`h-2.5 rounded-full overflow-hidden ${
                            isDark ? "bg-[#0B0E14]" : "bg-slate-100"
                          }`}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${Math.max(4, pct)}%`,
                              backgroundColor: sev.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* BEAT 3: Depth Profile */}
              {activeBeat === 3 && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Layers className="w-4 h-4 text-sky-400" />
                    Crust-to-Mantle Depth Distribution
                  </div>

                  <div className="h-7 rounded-xl overflow-hidden flex gap-1">
                    {shallowPct > 0 && (
                      <div
                        style={{ width: `${shallowPct}%` }}
                        className="bg-amber-500 transition-all duration-700"
                      />
                    )}
                    {interPct > 0 && (
                      <div
                        style={{ width: `${interPct}%` }}
                        className="bg-sky-500 transition-all duration-700"
                      />
                    )}
                    {deepPct > 0 && (
                      <div
                        style={{ width: `${deepPct}%` }}
                        className="bg-indigo-500 transition-all duration-700"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div
                      className={`p-4 rounded-xl border ${
                        isDark
                          ? "bg-[#0B0E14] border-[#222B3A]"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-500 mb-2" />
                      <p className="font-semibold">Shallow</p>
                      <p className="text-[11px] text-slate-400">&lt; 70 km</p>
                      <p className="text-xl font-mono font-bold mt-2">
                        {shallowPct}%
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {depthBuckets.shallow} events
                      </p>
                    </div>
                    <div
                      className={`p-4 rounded-xl border ${
                        isDark
                          ? "bg-[#0B0E14] border-[#222B3A]"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <span className="inline-block w-2.5 h-2.5 rounded-sm bg-sky-500 mb-2" />
                      <p className="font-semibold">Intermediate</p>
                      <p className="text-[11px] text-slate-400">70 – 300 km</p>
                      <p className="text-xl font-mono font-bold mt-2">
                        {interPct}%
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {depthBuckets.intermediate} events
                      </p>
                    </div>
                    <div
                      className={`p-4 rounded-xl border ${
                        isDark
                          ? "bg-[#0B0E14] border-[#222B3A]"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <span className="inline-block w-2.5 h-2.5 rounded-sm bg-indigo-500 mb-2" />
                      <p className="font-semibold">Deep</p>
                      <p className="text-[11px] text-slate-400">&gt; 300 km</p>
                      <p className="text-xl font-mono font-bold mt-2">
                        {deepPct}%
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {depthBuckets.deep} events
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-500/15 flex items-center justify-between text-[11px] font-mono text-slate-500">
              <span>SCROLL LEFT PANEL TO ADVANCE</span>
              <span>WINDOW: LAST {timeframe}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Notable Events Digest (3 Spotlight Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SpotlightCard
          isDark={isDark}
          label="Strongest Event"
          icon={<Activity className="w-4 h-4 text-red-400" />}
          quake={strongest}
          highlight={`M ${strongest.mag.toFixed(1)}`}
          highlightClass={getSeverity(strongest.mag).textClass}
          onJump={onJumpToQuake}
        />
        <SpotlightCard
          isDark={isDark}
          label="Most Widely Felt"
          icon={<Users className="w-4 h-4 text-amber-400" />}
          quake={mostFelt}
          highlight={mostFelt ? `${mostFelt.felt} reports` : "No reports"}
          highlightClass="text-amber-400"
          onJump={onJumpToQuake}
        />
        <SpotlightCard
          isDark={isDark}
          label="Deepest Rupture"
          icon={<ArrowDownToLine className="w-4 h-4 text-indigo-400" />}
          quake={deepest}
          highlight={`${deepest.depth.toFixed(1)} km`}
          highlightClass="text-indigo-400"
          onJump={onJumpToQuake}
        />
      </div>
    </div>
  );
}

function SpotlightCard({
  isDark,
  label,
  icon,
  quake,
  highlight,
  highlightClass,
  onJump,
}) {
  return (
    <div
      className={`border rounded-2xl p-5 flex flex-col justify-between space-y-3 ${
        isDark
          ? "bg-[#131822] border-[#222B3A]"
          : "bg-white border-slate-200 shadow-xs"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
          {label}
        </span>
        {icon}
      </div>

      {quake ? (
        <>
          <div>
            <p className={`text-2xl font-mono font-bold ${highlightClass}`}>
              {highlight}
            </p>
            <p className="text-sm font-semibold mt-1 truncate">{quake.place}</p>
            <p className="text-xs font-mono text-slate-400 mt-0.5">
              {timeAgo(quake.time)} • M {quake.mag.toFixed(1)} •{" "}
              {quake.depth.toFixed(1)} km deep
            </p>
          </div>

          <button
            onClick={() => onJump(quake)}
            className={`mt-2 w-full flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
              isDark
                ? "bg-[#0B0E14] border-[#222B3A] text-sky-300 hover:border-sky-500/50"
                : "bg-slate-50 border-slate-200 text-sky-700 hover:border-sky-400"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            View on Live Map
          </button>
        </>
      ) : (
        <p className="text-xs text-slate-500 py-4">
          No community felt reports recorded in this window.
        </p>
      )}
    </div>
  );
}