import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import type { RankedPharmacyResult } from '../types';
import { DemoDataBadge } from './DemoDataBadge';
import { Card } from './ui';

interface Props {
  center: { lat: number; lng: number };
  results: RankedPharmacyResult[];
  selectedPharmacyId: string | null;
  onSelectPharmacy: (id: string) => void;
  visible?: boolean;
}

function getPinColor(item: RankedPharmacyResult): string {
  if (item.confirmed_count > 0) return '#15803D';
  if (item.likely_count > 0) return '#1D4ED8';
  if (item.match_tier === 'out_of_stock') return '#B91C1C';
  return '#64748B';
}

export function PharmacyMap({
  center,
  results,
  selectedPharmacyId,
  onSelectPharmacy,
  visible = true,
}: Props) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (visible && mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 120);
    }
  }, [visible]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const userIcon = L.divIcon({
      className: 'medfind-user-pin',
      html: `<div style="width:16px;height:16px;border-radius:9999px;background:#00E5FF;border:3px solid #ffffff;box-shadow:0 0 12px rgba(0,229,255,0.9);"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    L.marker([center.lat, center.lng], {
      icon: userIcon,
      title: 'Search location',
      alt: 'Your search location pin',
    })
      .bindPopup('<strong>Search center</strong><br/>Hyderabad')
      .addTo(group);

    const bounds = L.latLngBounds([[center.lat, center.lng]]);

    results.forEach((item, index) => {
      const color = getPinColor(item);
      const isSelected = item.pharmacy.id === selectedPharmacyId;
      const size = isSelected ? 34 : 28;
      const border = isSelected ? '3px solid #00E5FF' : '2px solid #FFFFFF';

      const icon = L.divIcon({
        className: 'medfind-pharmacy-pin',
        html: `<button type="button" aria-label="${item.pharmacy.name} (${item.distance_km} km, Demo data)" style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};color:#ffffff;border:${border};font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(15,23,42,0.45);cursor:pointer;">${
          index + 1
        }</button>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const statusLabel =
        item.confirmed_count > 0
          ? `${item.confirmed_count}/${item.total_requested} ${t('statusConfirmed')}`
          : item.likely_count > 0
          ? t('statusLikely')
          : item.match_tier === 'out_of_stock'
          ? t('statusOutOfStock')
          : t('statusUnverified');

      const popupHtml = `
        <div style="min-width:190px;font-family:Inter,sans-serif;">
          <div style="display:inline-block;background:#FFFBEB;color:#92400E;border:1px solid #FCD34D;border-radius:4px;padding:1px 6px;font-size:11px;font-weight:600;margin-bottom:4px;">${t(
            'demoDataBadge'
          )}</div>
          <div style="font-weight:600;color:#0F172A;font-size:14px;">${item.pharmacy.name}</div>
          <div style="color:#475569;font-size:12px;margin-top:2px;">${item.distance_km} km · ${
        item.is_open ? t('openNow') : t('closedNow')
      }${item.pharmacy.is_24x7 ? ' · 24/7' : ''}</div>
          <div style="margin-top:4px;font-weight:600;font-size:12px;color:${color};">${statusLabel}</div>
        </div>
      `;

      const marker = L.marker([item.pharmacy.lat, item.pharmacy.lng], {
        icon,
        title: `${item.pharmacy.name} (${t('demoDataBadge')})`,
        alt: `${item.pharmacy.name} map marker`,
      })
        .bindPopup(popupHtml)
        .on('click', () => {
          onSelectPharmacy(item.pharmacy.id);
        });

      marker.addTo(group);
      if (isSelected) {
        marker.openPopup();
      }
      bounds.extend([item.pharmacy.lat, item.pharmacy.lng]);
    });

    if (results.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    } else {
      map.setView([center.lat, center.lng], 12);
    }
  }, [center, results, selectedPharmacyId, t, onSelectPharmacy]);

  return (
    <Card padding="none" className="overflow-hidden p-2">
      <div className="mb-2 flex items-center justify-between px-2 pt-1 text-xs">
        <span className="font-semibold text-white">OpenStreetMap · {results.length} pins</span>
        <DemoDataBadge />
      </div>
      <div
        ref={containerRef}
        aria-label="Interactive map of nearby pharmacies"
        className="h-[58vh] min-h-[360px] w-full lg:h-[calc(100vh-280px)] lg:min-h-[460px] lg:max-h-[640px]"
      />
    </Card>
  );
}
