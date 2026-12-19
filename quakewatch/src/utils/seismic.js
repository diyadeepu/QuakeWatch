export function getSeverity(mag) {
  if (mag >= 6.0) {
    return {
      label: "Major",
      color: "#EF4444",
      textClass: "text-red-500",
      borderClass: "border-red-500/60",
      badgeBg: "bg-red-500/15 border-red-500/40 text-red-400",
      accentBg: "bg-red-500",
    };
  }
  if (mag >= 5.0) {
    return {
      label: "Strong",
      color: "#F97316",
      textClass: "text-orange-500",
      borderClass: "border-orange-500/60",
      badgeBg: "bg-orange-500/15 border-orange-500/40 text-orange-400",
      accentBg: "bg-orange-500",
    };
  }
  if (mag >= 3.5) {
    return {
      label: "Moderate",
      color: "#F59E0B",
      textClass: "text-amber-400",
      borderClass: "border-amber-500/60",
      badgeBg: "bg-amber-500/15 border-amber-500/40 text-amber-400",
      accentBg: "bg-amber-500",
    };
  }
  return {
    label: "Minor",
    color: "#10B981",
    textClass: "text-emerald-400",
    borderClass: "border-emerald-500/60",
    badgeBg: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
    accentBg: "bg-emerald-500",
  };
}

export function timeAgo(timestamp) {
  const diffSec = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function formatCoords(lat, lon) {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`;
  return `${latStr}, ${lonStr}`;
}

export function matchesRegion(place, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (place || "").toLowerCase().includes(q);
}

export async function fetchRegionBounds(query) {
  const q = query.trim();
  if (q.length < 2) return null;

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`
    );
    const data = await res.json();
    if (!data?.[0]?.boundingbox) return null;

    let [south, north, west, east] = data[0].boundingbox.map(Number);

    if (north - south < 1.5) {
      south -= 0.75;
      north += 0.75;
    }
    if (Math.abs(east - west) < 1.5) {
      west -= 0.75;
      east += 0.75;
    }

    return { south, north, west, east, name: data[0].display_name };
  } catch {
    return null;
  }
}

export function isWithinBounds(lat, lon, bbox) {
  if (!bbox) return false;
  const inLat = lat >= bbox.south && lat <= bbox.north;
  const inLon =
    bbox.west <= bbox.east
      ? lon >= bbox.west && lon <= bbox.east
      : lon >= bbox.west || lon <= bbox.east;
  return inLat && inLon;
}