import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./discover-map.css";

export type MapMember = { id: string; name: string; avatarUrl: string | null; latitude: number; longitude: number };
type Coordinates = { latitude: number; longitude: number };

/** MapTiler key, restricted to strimmer.blackorganization.org. Rotate it in MapTiler if it is ever exposed. */
const MAPTILER_KEY = "lrrSCoge6WfcHImVnjaL";
const MAPTILER_ATTRIBUTION = '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
/** VITE_MAP_TILE_URL overrides the styled map if set at build time. */
const OVERRIDE_TILES = import.meta.env.VITE_MAP_TILE_URL as string | undefined;

function tileSource(dark: boolean): { url: string; attribution: string } {
  if (OVERRIDE_TILES) return { url: OVERRIDE_TILES, attribution: MAPTILER_ATTRIBUTION };
  const style = dark ? "streets-v2-dark" : "streets-v2-light";
  return { url: `https://api.maptiler.com/maps/${style}/256/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`, attribution: MAPTILER_ATTRIBUTION };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[char]);
}

/** Full-screen street map. Each nearby member is a photo pin; tapping a pin opens their profile. */
export function DiscoverMap({ center, members, dark, onSelect }: { center: Coordinates | null; members: MapMember[]; dark: boolean; onSelect: (id: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  const pins = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!container.current || map.current) return;
    const start = center ?? { latitude: 6.5244, longitude: 3.3792 };
    map.current = L.map(container.current, { zoomControl: false, attributionControl: true }).setView([start.latitude, start.longitude], 14);
    map.current.attributionControl?.setPrefix(false);
    pins.current = L.layerGroup().addTo(map.current);
    const resize = () => map.current?.invalidateSize();
    const timers = [0, 200, 800].map((ms) => window.setTimeout(resize, ms));
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(container.current);
    return () => { timers.forEach(window.clearTimeout); observer?.disconnect(); map.current?.remove(); map.current = null; };
    // The map is created once; later changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!map.current) return;
    tiles.current?.remove();
    const source = tileSource(dark);
    tiles.current = L.tileLayer(source.url, { maxZoom: 19, attribution: source.attribution }).addTo(map.current);
  }, [dark]);

  useEffect(() => {
    if (!map.current || !center) return;
    map.current.setView([center.latitude, center.longitude], 15);
  }, [center?.latitude, center?.longitude]);

  useEffect(() => {
    if (!pins.current) return;
    pins.current.clearLayers();
    if (center) {
      L.circleMarker([center.latitude, center.longitude], { radius: 8, color: "#ffffff", weight: 3, fillColor: "#f7cf57", fillOpacity: 1 }).addTo(pins.current);
    }
    members.forEach((member) => {
      const face = `<span class="dm-pin-letter">${escapeHtml(member.name.slice(0, 1).toUpperCase())}</span>${member.avatarUrl ? `<img src="${escapeHtml(member.avatarUrl)}" alt="" onerror="this.remove()">` : ""}`;
      const icon = L.divIcon({ className: "dm-pin", html: `<span class="dm-pin-face">${face}</span>`, iconSize: [52, 60], iconAnchor: [26, 56] });
      L.marker([member.latitude, member.longitude], { icon, title: member.name, keyboard: true })
        .on("click", () => onSelectRef.current(member.id))
        .addTo(pins.current!);
    });
  }, [members, center?.latitude, center?.longitude]);

  return <div ref={container} className={"dm-map" + (dark ? " is-dark" : "")} role="application" aria-label="Map of nearby members" />;
}
