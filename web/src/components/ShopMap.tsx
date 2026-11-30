import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { NearbyBranch } from '../types/api';

interface ShopMapProps {
  center: { lat: number; lng: number };
  branches: NearbyBranch[];
  onSelectBranch: (slug: string) => void;
}

const pinIcon = L.divIcon({
  className: '',
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#1A73E8;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;">●</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const userIcon = L.divIcon({
  className: '',
  html: `<div style="width:16px;height:16px;border-radius:9999px;background:#0284c7;border:3px solid #fff;box-shadow:0 0 0 4px rgba(2,132,199,.25);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

export function ShopMap({ center, branches, onSelectBranch }: ShopMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const initialCenterRef = useRef(center);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;
    const { lat, lng } = initialCenterRef.current;
    const map = L.map(el, { zoomControl: true }).setView([lat, lng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      observer.observe(el);
    }

    return () => {
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;

    map.setView([center.lat, center.lng], map.getZoom());
    layer.clearLayers();

    L.marker([center.lat, center.lng], { icon: userIcon }).addTo(layer).bindTooltip('Search center');

    for (const b of branches) {
      const marker = L.marker([b.latitude, b.longitude], { icon: pinIcon }).addTo(layer);
      const safeName = b.name.replace(/[<>&"]/g, '');
      const safeAddr = b.addressLine.replace(/[<>&"]/g, '');
      const status = b.isOpenNow ? 'Open now' : 'Closed';
      marker.bindPopup(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:160px">
          <div style="font-weight:600;font-size:13px">${safeName}</div>
          <div style="font-size:12px;opacity:0.75;margin-top:2px">${safeAddr}</div>
          <div style="font-size:12px;color:${b.isOpenNow ? '#4c8df6' : 'inherit'};opacity:${b.isOpenNow ? 1 : 0.65};margin-top:4px;font-weight:500">${status}</div>
          <button data-slug="${b.slug}" style="margin-top:8px;width:100%;padding:7px 10px;border:none;border-radius:9999px;background:#1A73E8;color:#fff;font-size:12px;font-weight:500;cursor:pointer">View shop</button>
        </div>`,
      );
      marker.on('popupopen', (ev) => {
        const el = ev.popup.getElement()?.querySelector<HTMLButtonElement>('button[data-slug]');
        if (el) el.onclick = () => onSelectBranch(b.slug);
      });
    }
  }, [center, branches, onSelectBranch]);

  return (
    <div
      ref={containerRef}
      className="relative z-0 h-[360px] w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] sm:h-[460px] lg:h-[calc(100vh-13.5rem)] lg:min-h-[480px]"
    />
  );
}
