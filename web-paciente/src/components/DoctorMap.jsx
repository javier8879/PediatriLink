import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'leaflet/dist/leaflet.css';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(workerUrl);

const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const FALLBACK_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · ' +
  '<a href="https://www.openmaptiles.org/">OpenMapTiles</a> · ' +
  '<a href="https://openfreemap.org/">OpenFreeMap</a>';
const DEFAULT_CENTER = [10.4806, -66.9036];

function pin(kind, active = false) {
  const glyph = kind === 'user' ? '◉' : kind === 'center' ? 'H' : '✚';
  return L.divIcon({
    className: 'pl-pin-wrap',
    html: `<div class="pl-pin ${kind}${active ? ' active' : ''}">
             <span class="pl-pin-icon">${glyph}</span>
           </div>`,
    iconSize: [32, 40],
    iconAnchor: [16, 38],
    popupAnchor: [0, -34],
  });
}

function popupContent(doctor, distanceLabel) {
  const box = document.createElement('div');
  box.className = 'pl-popup';

  const title = document.createElement('strong');
  title.textContent = doctor.fullName;
  box.appendChild(title);

  const specialty = document.createElement('span');
  specialty.textContent = doctor.specialty || 'Pediatría';
  box.appendChild(specialty);

  if (doctor.clinicName) {
    const clinic = document.createElement('span');
    clinic.textContent = doctor.clinicName;
    box.appendChild(clinic);
  }

  const meta = document.createElement('span');
  meta.className = 'pl-popup-meta';
  const rating = doctor.rating ? `${Number(doctor.rating).toFixed(1)} ★` : 'Sin reseñas';
  meta.textContent = `${rating} · ${distanceLabel}`;
  box.appendChild(meta);

  return box;
}

function centerPopupContent(center, distanceLabel) {
  const box = document.createElement('div');
  box.className = 'pl-popup';

  const title = document.createElement('strong');
  title.textContent = center.name;
  box.appendChild(title);

  const type = document.createElement('span');
  type.textContent = center.type === 'hospital' ? 'Hospital' : 'Clínica';
  box.appendChild(type);

  if (center.services) {
    const services = document.createElement('span');
    services.textContent = center.services;
    box.appendChild(services);
  }

  if (center.address) {
    const address = document.createElement('span');
    address.textContent = center.address;
    box.appendChild(address);
  }

  const meta = document.createElement('span');
  meta.className = 'pl-popup-meta';
  meta.textContent = distanceLabel || center.city;
  box.appendChild(meta);

  return box;
}

/**
 * Mapa de consultorios y centros de salud sin API key: OpenFreeMap sobre Leaflet mediante el
 * adaptador de MapLibre. Si el WebView no soporta WebGL, se usa raster OSM.
 * Marcadores, radio y rejilla de respaldo funcionan sin depender del estilo.
 */
export default function DoctorMap({
  doctors = [],
  centers = [],
  center = null,
  radiusKm = null,
  activeId = null,
  onSelect = null,
  height = 360,
  compact = false,
}) {
  const node = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const markers = useRef(new Map());
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

  useEffect(() => {
    if (!node.current || map.current) return undefined;
    map.current = L.map(node.current, {
      zoomControl: !compact,
      scrollWheelZoom: false,
      attributionControl: true,
      worldCopyJump: true,
      minZoom: 1,
      maxBounds: [
        [180, -Infinity],
        [-180, Infinity],
      ],
      maxBoundsViscosity: 1,
    }).setView(center || DEFAULT_CENTER, compact ? 14 : 6);

    map.current.attributionControl.addAttribution(ATTRIBUTION);

    try {
      maplibreGL({ style: STYLE }).addTo(map.current);
    } catch {
      L.tileLayer(FALLBACK_TILES, { maxZoom: 19 }).addTo(map.current);
    }

    layer.current = L.layerGroup().addTo(map.current);

    return () => {
      map.current?.remove();
      map.current = null;
      layer.current = null;
      markers.current.clear();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const instance = map.current;
    const group = layer.current;
    if (!instance || !group) return;
    group.clearLayers();
    markers.current.clear();

    const points = [];

    if (center) {
      points.push(center);
      if (radiusKm) {
        L.circle(center, {
          radius: radiusKm * 1000,
          color: '#4f8cff',
          weight: 1.5,
          dashArray: '5 6',
          fillColor: '#4f8cff',
          fillOpacity: 0.07,
        }).addTo(group);
      }
      L.marker(center, { icon: pin('user'), zIndexOffset: 500 })
        .bindPopup('Tu ubicación')
        .addTo(group);
    }

    for (const doctor of doctors) {
      if (doctor.latitude === null || doctor.longitude === null || doctor.latitude === undefined) continue;
      const position = [doctor.latitude, doctor.longitude];
      points.push(position);
      const isActive = doctor.id === activeId;
      const marker = L.marker(position, {
        icon: pin('doctor', isActive),
        title: doctor.fullName,
        riseOnHover: true,
      })
        .bindPopup(popupContent(doctor, doctor.distanceLabel || ''))
        .addTo(group);
      marker.on('click', () => selectRef.current?.(doctor.id));
      markers.current.set(doctor.id, marker);
    }

    for (const healthCenter of centers) {
      if (
        healthCenter.latitude === null ||
        healthCenter.longitude === null ||
        healthCenter.latitude === undefined
      ) {
        continue;
      }
      const position = [healthCenter.latitude, healthCenter.longitude];
      points.push(position);
      L.marker(position, {
        icon: pin('center'),
        title: healthCenter.name,
        riseOnHover: true,
      })
        .bindPopup(
          centerPopupContent(healthCenter, healthCenter.distanceLabel || healthCenter.city),
        )
        .addTo(group);
    }

    if (points.length === 1) {
      instance.setView(points[0], compact ? 14 : 11, { animate: false });
    } else if (points.length > 1) {
      instance.fitBounds(L.latLngBounds(points).pad(0.2), {
        maxZoom: compact ? 14 : 12,
        animate: false,
      });
    } else {
      instance.setView(center || DEFAULT_CENTER, compact ? 14 : 6, { animate: false });
    }

    // Leaflet calcula el tamaño correcto cuando el panel cambia de visibilidad.
    requestAnimationFrame(() => instance.invalidateSize());
  }, [doctors, centers, center, radiusKm, activeId, compact]);

  useEffect(() => {
    if (!activeId || !map.current) return;
    const marker = markers.current.get(activeId);
    if (marker) {
      map.current.panTo(marker.getLatLng(), { animate: true });
      marker.openPopup();
    }
  }, [activeId]);

  return (
    <div
      ref={node}
      className={`pl-map${compact ? ' compact' : ''}`}
      style={{ height }}
      role="application"
      aria-label="Mapa de consultorios y centros de salud"
    />
  );
}
