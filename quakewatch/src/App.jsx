import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Activity,
  Globe,
  Layers,
  ArrowDownToLine,
  RefreshCw,
  LayoutGrid,
  List,
  Crosshair,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sun,
  Moon,
  BarChart3,
  Map as MapIcon,
  ShieldCheck,
  Maximize2,
  BookOpen,
} from "lucide-react";
import SeismicMap from "./components/SeismicMap";
import SeismicSummary from "./components/SeismicSummary";
import LoadingScreen from "./components/LoadingScreen";
import SafetyCards from "./components/SafetyCards";
import ZenMonitor from "./components/ZenMonitor";
import QuakeStory from "./components/QuakeStory";
import { getSeverity, timeAgo } from "./utils/seismic";

const FEEDS = {
  "1H": {
    label: "LAST 1 HOUR",
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson",
  },
  "24H": {
    label: "LAST 24 HOURS",
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",
  },
  "7D": {
    label: "LAST 7 DAYS",
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson",
  },
};

const MAG_FILTERS = [
  { label: "All", value: 0 },
  { label: "2.5+", value: 2.5 },
  { label: "4.5+", value: 4.5 },
  { label: "6.0+", value: 6.0 },
];

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState("map"); // "map" | "summary" | "story" | "safety"
  const [zenMode, setZenMode] = useState(false);
  const [timeframe, setTimeframe] = useState("24H");
  const [quakes, setQuakes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState("just now");

  const [minMag, setMinMag] = useState(2.5);
  const [sortBy, setSortBy] = useState("newest");
  const [viewMode, setViewMode] = useState("cards");
  const [selectedId, setSelectedId] = useState(null);

  // Map Zoom & Pan State
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const handleJumpToQuake = (quake) => {
    if (quake.mag < minMag) setMinMag(0);
    setSelectedId(quake.id);
    setActiveTab("map");
  };

  const handleZoomIn = () => setZoom((z) => Math.min(6, +(z + 0.5).toFixed(1)));
  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, +(z - 0.5).toFixed(1));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const fetchQuakes = useCallback(async (tf) => {
    setLoading(true);
    try {
      const res = await fetch(FEEDS[tf].url);
      const data = await res.json();
      const parsed = (data.features || [])
        .filter((f) => f.properties?.mag !== null && f.geometry?.coordinates)
        .map((f) => ({
          id: f.id,
          mag: Number(f.properties.mag),
          place: f.properties.place || "Unknown location",
          time: f.properties.time,
          felt: f.properties.felt,
          tsunami: f.properties.tsunami,
          url: f.properties.url,
          lon: f.geometry.coordinates[0],
          lat: f.geometry.coordinates[1],
          depth: Number(f.geometry.coordinates[2] || 0),
        }));
      setQuakes(parsed);
      setLastUpdated("just now");
    } catch (err) {
      console.error("Failed to fetch USGS data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQuakes(timeframe);
  }, [timeframe, fetchQuakes]);

  const stats = useMemo(() => {
    if (!quakes.length) {
      return { total: 0, strongest: null, significant: 0, avgDepth: 0 };
    }
    const strongest = quakes.reduce((a, b) => (b.mag > a.mag ? b : a), quakes[0]);
    const significant = quakes.filter((q) => q.mag >= 5.0).length;
    const avgDepth =
      quakes.reduce((sum, q) => sum + q.depth, 0) / quakes.length;
    return { total: quakes.length, strongest, significant, avgDepth };
  }, [quakes]);

  const filteredQuakes = useMemo(() => {
    return quakes
      .filter((item) => item.mag >= minMag)
      .sort((a, b) => {
        if (sortBy === "magnitude") return b.mag - a.mag;
        if (sortBy === "depth") return a.depth - b.depth;
        return b.time - a.time;
      });
  }, [quakes, minMag, sortBy]);

  const selectedIndex = useMemo(() => {
    const idx = filteredQuakes.findIndex((q) => q.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [filteredQuakes, selectedId]);

  const selectedQuake = filteredQuakes[selectedIndex] || null;

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        isDark ? "bg-[#0B0E14] text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      {showSplash && (
        <LoadingScreen
          isDataReady={!loading}
          onComplete={() => setShowSplash(false)}
        />
      )}
      {zenMode && (
        <ZenMonitor
          quakes={quakes}
          timeframe={timeframe}
          lastUpdated={lastUpdated}
          onExit={() => setZenMode(false)}
        />
      )}

      {/* Top Navigation Bar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
          isDark
            ? "border-[#1E2635] bg-[#0B0E14]/90"
            : "border-slate-200 bg-white/90"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo + Page Tab Switcher */}
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                  isDark
                    ? "bg-[#131C2B] border-sky-500/30"
                    : "bg-sky-50 border-sky-200"
                }`}
              >
                <Activity className="w-4 h-4 text-sky-500" />
              </div>
              <span className="text-base font-bold tracking-tight">
                QuakeWatch
              </span>
            </div>

            <div
              className={`flex items-center border p-1 rounded-lg text-xs font-medium ${
                isDark
                  ? "bg-[#131822] border-[#222B3A]"
                  : "bg-slate-100 border-slate-200"
              }`}
            >
              <button
                onClick={() => setActiveTab("map")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition cursor-pointer ${
                  activeTab === "map"
                    ? isDark
                      ? "bg-[#1E2E42] text-sky-300 font-semibold border border-sky-500/30"
                      : "bg-white text-sky-600 font-semibold shadow-xs"
                    : isDark
                    ? "text-slate-400 hover:text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Live Map
              </button>
              <button
                onClick={() => setActiveTab("summary")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition cursor-pointer ${
                  activeTab === "summary"
                    ? isDark
                      ? "bg-[#1E2E42] text-sky-300 font-semibold border border-sky-500/30"
                      : "bg-white text-sky-600 font-semibold shadow-xs"
                    : isDark
                    ? "text-slate-400 hover:text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Summary
              </button>
              <button
                onClick={() => setActiveTab("story")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition cursor-pointer ${
                  activeTab === "story"
                    ? isDark
                      ? "bg-[#1E2E42] text-sky-300 font-semibold border border-sky-500/30"
                      : "bg-white text-sky-600 font-semibold shadow-xs"
                    : isDark
                    ? "text-slate-400 hover:text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Story
              </button>
              <button
                onClick={() => setActiveTab("safety")}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition cursor-pointer ${
                  activeTab === "safety"
                    ? isDark
                      ? "bg-[#1E2E42] text-sky-300 font-semibold border border-sky-500/30"
                      : "bg-white text-sky-600 font-semibold shadow-xs"
                    : isDark
                    ? "text-slate-400 hover:text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Safety
              </button>
              <button
                onClick={() => setZenMode(true)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition cursor-pointer ${
                  isDark
                    ? "text-slate-400 hover:text-sky-300"
                    : "text-slate-600 hover:text-sky-600"
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Zen Mode
              </button>
            </div>
          </div>

          {/* Center Live Status */}
          <div className="hidden lg:flex items-center gap-3 text-xs font-mono">
            <span className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live USGS Feed
            </span>
            <span className={isDark ? "text-slate-400" : "text-slate-500"}>
              Updated {lastUpdated}
            </span>
          </div>

          {/* Right Controls: Timeframe + Theme Toggle + Refresh */}
          <div className="flex items-center gap-2.5">
            <div
              className={`flex items-center border p-1 rounded-lg font-mono text-xs ${
                isDark
                  ? "bg-[#131822] border-[#222B3A]"
                  : "bg-slate-100 border-slate-200"
              }`}
            >
              {Object.keys(FEEDS).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  className={`px-3 py-1 rounded-md transition cursor-pointer ${
                    timeframe === tf
                      ? isDark
                        ? "bg-[#1E2E42] text-sky-300 font-semibold border border-sky-500/30"
                        : "bg-white text-sky-600 font-semibold shadow-xs"
                      : isDark
                      ? "text-slate-400 hover:text-white"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            {/* Dark / Light Mode Toggle */}
            <button
              onClick={() => setIsDark((d) => !d)}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                isDark
                  ? "bg-[#131822] border-[#222B3A] hover:border-slate-500 text-amber-300"
                  : "bg-white border-slate-200 hover:border-slate-400 text-slate-700"
              }`}
            >
              {isDark ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={() => fetchQuakes(timeframe)}
              title="Refresh USGS feed"
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                isDark
                  ? "bg-[#131822] border-[#222B3A] hover:border-slate-500 text-slate-300"
                  : "bg-white border-slate-200 hover:border-slate-400 text-slate-700"
              }`}
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin text-sky-500" : ""}`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-7 space-y-5">
        {/* Title Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {activeTab === "summary"
                ? "Global Seismic Summary"
                : activeTab === "story"
                ? "Today's Strongest Quake"
                : activeTab === "safety"
                ? "Earthquake Preparedness"
                : "Global Earthquake Visualizer"}
            </h1>
            <p
              className={`text-sm mt-1 ${
                isDark ? "text-slate-400" : "text-slate-600"
              }`}
            >
              {activeTab === "summary"
                ? "Scroll through a guided briefing of live USGS analytics and energy release."
                : activeTab === "story"
                ? "A scroll-driven 3D story of the most powerful earthquake in the current window."
                : activeTab === "safety"
                ? "Essential before, during, and after safety steps to stay ready."
                : "Monitor seismic activity worldwide with data from the U.S. Geological Survey."}
            </p>
          </div>
          <div
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-mono ${
              isDark
                ? "bg-[#131822] border-[#222B3A] text-slate-300"
                : "bg-white border-slate-200 text-slate-700 shadow-xs"
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-sky-500" />
            GLOBAL <span className="text-slate-400">/</span>{" "}
            {FEEDS[timeframe].label}
          </div>
        </div>

        {activeTab === "summary" ? (
          <SeismicSummary
            quakes={quakes}
            timeframe={timeframe}
            isDark={isDark}
            onJumpToQuake={handleJumpToQuake}
          />
        ) : activeTab === "story" ? (
          <QuakeStory
            quakes={quakes}
            timeframe={timeframe}
            isDark={isDark}
            onJumpToQuake={handleJumpToQuake}
          />
        ) : activeTab === "safety" ? (
          <SafetyCards isDark={isDark} />
        ) : (
          <>
            {/* 4 KPI Telemetry Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                isDark={isDark}
                ready={!showSplash && !loading}
                delay={0}
                title={`Total Quakes (${timeframe.toLowerCase()})`}
                value={loading ? "—" : String(stats.total)}
                subtext="Worldwide events"
                icon={<Globe className="w-4 h-4 text-slate-400" />}
              />
              <StatCard
                isDark={isDark}
                ready={!showSplash && !loading}
                delay={550}
                title="Strongest Event"
                value={
                  loading || !stats.strongest
                    ? "—"
                    : `M ${stats.strongest.mag.toFixed(1)}`
                }
                valueClass={
                  stats.strongest
                    ? getSeverity(stats.strongest.mag).textClass
                    : undefined
                }
                subtext={stats.strongest?.place || "No events"}
                icon={<Activity className="w-4 h-4 text-slate-400" />}
              />
              <StatCard
                isDark={isDark}
                ready={!showSplash && !loading}
                delay={1250}
                title="Significant (5.0+)"
                value={loading ? "—" : String(stats.significant)}
                subtext="Magnitude 5.0 or greater"
                icon={<Layers className="w-4 h-4 text-slate-400" />}
              />
              <StatCard
                isDark={isDark}
                ready={!showSplash && !loading}
                delay={1850}
                title="Avg. Depth"
                value={loading ? "—" : `${stats.avgDepth.toFixed(1)}`}
                unit="km"
                subtext="Below the surface"
                icon={<ArrowDownToLine className="w-4 h-4 text-slate-400" />}
              />
            </div>

            {/* Control Bar: Map Zoom Controls + Magnitude Filter + Sort + View Toggle */}
            <div
              className={`border rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 ${
                isDark
                  ? "bg-[#131822] border-[#222B3A]"
                  : "bg-white border-slate-200 shadow-xs"
              }`}
            >
              <div className="flex flex-wrap items-center gap-4">
                {/* Map Zoom Controls */}
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-medium ${
                      isDark ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    Map Zoom
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleZoomOut}
                      disabled={zoom <= 1}
                      title="Zoom Out"
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isDark
                          ? "bg-[#0B0E14] border-[#222B3A] text-slate-200 hover:border-slate-500"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400"
                      }`}
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                      Zoom Out
                    </button>

                    <span
                      className={`px-2 py-1 text-xs font-mono min-w-[44px] text-center ${
                        isDark ? "text-sky-300" : "text-sky-600 font-semibold"
                      }`}
                    >
                      {zoom.toFixed(1)}x
                    </span>

                    <button
                      onClick={handleZoomIn}
                      disabled={zoom >= 6}
                      title="Zoom In"
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isDark
                          ? "bg-[#0B0E14] border-[#222B3A] text-slate-200 hover:border-slate-500"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400"
                      }`}
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      Zoom In
                    </button>

                    {zoom > 1 && (
                      <button
                        onClick={handleResetZoom}
                        title="Reset Zoom"
                        className={`p-1.5 rounded-lg border transition cursor-pointer ${
                          isDark
                            ? "bg-[#0B0E14] border-[#222B3A] text-slate-400 hover:text-white"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900"
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Magnitude Filter Pills */}
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-medium ${
                      isDark ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    Magnitude
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-xs">
                    {MAG_FILTERS.map((f) => (
                      <button
                        key={f.label}
                        onClick={() => setMinMag(f.value)}
                        className={`px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                          minMag === f.value
                            ? isDark
                              ? "bg-[#1E2E42] border-sky-500/50 text-sky-300 font-semibold"
                              : "bg-sky-50 border-sky-300 text-sky-700 font-semibold"
                            : isDark
                            ? "bg-[#0B0E14] border-[#222B3A] text-slate-400 hover:text-white"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sort + View Toggle */}
              <div className="flex items-center gap-2.5">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className={`border rounded-lg px-3 py-2 text-xs outline-none cursor-pointer ${
                    isDark
                      ? "bg-[#0B0E14] border-[#222B3A] text-slate-200"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <option value="newest">Newest First</option>
                  <option value="magnitude">Highest Magnitude</option>
                  <option value="depth">Shallowest Depth</option>
                </select>

                <div
                  className={`flex items-center border p-0.5 rounded-lg text-xs ${
                    isDark
                      ? "bg-[#0B0E14] border-[#222B3A]"
                      : "bg-slate-100 border-slate-200"
                  }`}
                >
                  <button
                    onClick={() => setViewMode("cards")}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition cursor-pointer ${
                      viewMode === "cards"
                        ? isDark
                          ? "bg-[#1E2E42] text-sky-300 font-medium"
                          : "bg-white text-sky-600 font-medium shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" /> Cards
                  </button>
                  <button
                    onClick={() => setViewMode("list")}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition cursor-pointer ${
                      viewMode === "list"
                        ? isDark
                          ? "bg-[#1E2E42] text-sky-300 font-medium"
                          : "bg-white text-sky-600 font-medium shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    <List className="w-3.5 h-3.5" /> List
                  </button>
                </div>
              </div>
            </div>

            {/* 2-Column Main Dashboard */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Global Seismic Map */}
              <div className="lg:col-span-7">
                <SeismicMap
                  quakes={filteredQuakes}
                  selectedQuake={selectedQuake}
                  selectedIndex={selectedIndex}
                  onSelectQuake={(q) => setSelectedId(q.id)}
                  zoom={zoom}
                  onZoomChange={setZoom}
                  pan={pan}
                  onPanChange={setPan}
                  isDark={isDark}
                />
              </div>

              {/* Right: Live Earthquake Feed */}
              <div
                className={`lg:col-span-5 border rounded-2xl overflow-hidden flex flex-col ${
                  isDark
                    ? "bg-[#131822] border-[#222B3A]"
                    : "bg-white border-slate-200 shadow-sm"
                }`}
              >
                <div
                  className={`px-5 py-3.5 border-b flex items-center justify-between ${
                    isDark ? "border-[#222B3A]" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Activity className="w-4 h-4 text-sky-500" />
                    Recent Seismic Activity
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-xs ${
                        isDark
                          ? "bg-[#1E2E42] text-sky-300"
                          : "bg-sky-50 text-sky-700"
                      }`}
                    >
                      {String(filteredQuakes.length).padStart(2, "0")}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    LAST {timeframe}
                  </span>
                </div>

                {/* Feed Items */}
                <div className="p-4 max-h-[460px] overflow-y-auto">
                  {loading ? (
                    <p className="text-sm text-slate-400 text-center py-12 font-mono">
                      Loading live USGS seismic feed...
                    </p>
                  ) : filteredQuakes.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-12">
                      No earthquakes match your current filter.
                    </p>
                  ) : viewMode === "cards" ? (
                    /* 2-Column Card Grid View */
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {filteredQuakes.slice(0, 50).map((q) => {
                        const sev = getSeverity(q.mag);
                        const isSelected = selectedQuake?.id === q.id;

                        return (
                          <div
                            key={q.id}
                            onClick={() => setSelectedId(q.id)}
                            className={`relative rounded-xl border p-3.5 pt-4 transition cursor-pointer overflow-hidden flex flex-col justify-between gap-3 ${
                              isSelected
                                ? `${
                                    isDark ? "bg-[#181F2D]" : "bg-sky-50/60"
                                  } ${sev.borderClass} shadow-md`
                                : isDark
                                ? "bg-[#0F141D] border-[#222B3A] hover:border-slate-600"
                                : "bg-slate-50/70 border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            {/* Top Severity Accent Bar */}
                            <div
                              className={`absolute top-0 left-0 right-0 h-1 ${sev.accentBg}`}
                            />

                            {/* Card Header: Magnitude + Severity */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded-md border font-mono font-bold text-sm ${sev.badgeBg}`}
                                >
                                  M {q.mag.toFixed(1)}
                                </span>
                                <span
                                  className={`text-[10px] font-mono uppercase tracking-wider font-semibold ${sev.textClass}`}
                                >
                                  {sev.label}
                                </span>
                              </div>
                              {isSelected && (
                                <Crosshair className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                              )}
                            </div>

                            {/* Location Title */}
                            <h3
                              className={`text-xs font-semibold leading-snug line-clamp-2 ${
                                isDark ? "text-slate-100" : "text-slate-900"
                              }`}
                            >
                              {q.place}
                            </h3>

                            {/* Card Footer: Depth + Time */}
                            <div
                              className={`pt-2 border-t flex items-center justify-between text-[11px] font-mono ${
                                isDark
                                  ? "border-[#222B3A] text-slate-400"
                                  : "border-slate-200 text-slate-500"
                              }`}
                            >
                              <span>{q.depth.toFixed(1)} km</span>
                              <span>{timeAgo(q.time)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* Compact Single-Row List View */
                    <div className="space-y-1.5">
                      {filteredQuakes.slice(0, 50).map((q) => {
                        const sev = getSeverity(q.mag);
                        const isSelected = selectedQuake?.id === q.id;

                        return (
                          <div
                            key={q.id}
                            onClick={() => setSelectedId(q.id)}
                            className={`relative rounded-lg border px-3 py-2 transition cursor-pointer overflow-hidden flex items-center justify-between gap-3 ${
                              isSelected
                                ? `${
                                    isDark ? "bg-[#181F2D]" : "bg-sky-50/50"
                                  } ${sev.borderClass}`
                                : isDark
                                ? "bg-[#0F141D] border-[#222B3A] hover:border-slate-600"
                                : "bg-slate-50/70 border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            {/* Left Severity Accent Bar */}
                            <div
                              className={`absolute left-0 top-0 bottom-0 w-1 ${sev.accentBg}`}
                            />

                            <div className="flex items-center gap-3 min-w-0 pl-1">
                              <span
                                className={`shrink-0 w-10 py-0.5 rounded border font-mono font-bold text-xs text-center ${sev.badgeBg}`}
                              >
                                {q.mag.toFixed(1)}
                              </span>

                              <div className="min-w-0">
                                <h3
                                  className={`text-xs font-semibold truncate ${
                                    isDark ? "text-slate-100" : "text-slate-900"
                                  }`}
                                >
                                  {q.place}
                                </h3>
                                <p
                                  className={`text-[11px] font-mono truncate ${
                                    isDark ? "text-slate-400" : "text-slate-500"
                                  }`}
                                >
                                  {timeAgo(q.time)} • {q.depth.toFixed(1)} km
                                  {q.felt ? ` • Felt by ${q.felt}` : ""}
                                </p>
                              </div>
                            </div>

                            <div className="shrink-0 text-slate-400">
                              {isSelected ? (
                                <Crosshair className="w-3.5 h-3.5 text-sky-500" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Feed Footer */}
                <div
                  className={`px-5 py-3 border-t flex items-center justify-between text-xs font-mono ${
                    isDark
                      ? "border-[#222B3A] text-slate-400"
                      : "border-slate-200 text-slate-500"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Showing {Math.min(filteredQuakes.length, 50)} of{" "}
                    {filteredQuakes.length} events
                  </span>
                  <span>M ≥ {minMag}</span>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer
        className={`border-t py-4 px-6 mt-6 ${
          isDark ? "border-[#1E2635]" : "border-slate-200"
        }`}
      >
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Data source:{" "}
            <strong
              className={`font-medium ${
                isDark ? "text-slate-300" : "text-slate-700"
              }`}
            >
              USGS Earthquake Hazards Program
            </strong>
          </span>
          <span>Times are relative to the latest update.</span>
        </div>
      </footer>
    </div>
  );
}

function TypewriterText({ text, delay = 0, speed = 35, start = true }) {
  const str = String(text ?? "");
  const [displayed, setDisplayed] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (!start) {
      setDisplayed("");
      setIsTyping(false);
      return;
    }

    setDisplayed("");
    let intervalId;

    const timeoutId = setTimeout(() => {
      setIsTyping(true);
      let i = 0;
      intervalId = setInterval(() => {
        i += 1;
        setDisplayed(str.slice(0, i));
        if (i >= str.length) {
          clearInterval(intervalId);
          setIsTyping(false);
        }
      }, speed);
    }, delay);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [str, delay, speed, start]);

  return (
    <>
      {displayed}
      {isTyping && (
        <span className="inline-block w-[2px] h-[0.9em] bg-sky-400 ml-0.5 align-middle animate-pulse" />
      )}
    </>
  );
}

function StatCard({
  isDark,
  ready = true,
  delay = 0,
  title,
  value,
  unit,
  subtext,
  icon,
  valueClass,
}) {
  const valStr = String(value ?? "");
  const subDelay = delay + valStr.length * 45 + 120;

  return (
    <div
      className={`border rounded-xl p-4 flex flex-col justify-between space-y-2 ${
        isDark
          ? "bg-[#131822] border-[#222B3A]"
          : "bg-white border-slate-200 shadow-xs"
      }`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-medium ${
            isDark ? "text-slate-400" : "text-slate-500"
          }`}
        >
          {title}
        </span>
        <div
          className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
            isDark
              ? "bg-[#0B0E14] border-[#222B3A]"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          {icon}
        </div>
      </div>

      <div className="flex items-baseline gap-1.5 min-h-[32px]">
        <span
          className={`text-2xl font-mono font-bold ${
            valueClass || (isDark ? "text-white" : "text-slate-900")
          }`}
        >
          <TypewriterText text={valStr} delay={delay} speed={45} start={ready} />
        </span>
        {unit && (
          <span className="text-xs font-mono text-slate-400">
            <TypewriterText
              text={unit}
              delay={delay + valStr.length * 45}
              speed={45}
              start={ready}
            />
          </span>
        )}
      </div>

      <p className="text-xs text-slate-500 truncate min-h-[16px]">
        <TypewriterText text={subtext} delay={subDelay} speed={22} start={ready} />
      </p>
    </div>
  );
}