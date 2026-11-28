import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, qs } from '@medicitas/shared/api.js';
import { formatDate, formatTime, formatDistance, initials } from '@medicitas/shared/ui.js';
import { Icon } from '@medicitas/shared/icons.jsx';
import DoctorMap from '../components/DoctorMap.jsx';

const LOCATION_KEY = 'pediatrilink:search-location';

function savedLocation() {
  try {
    const raw = localStorage.getItem(LOCATION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return Number.isFinite(value.lat) && Number.isFinite(value.lng) ? value : null;
  } catch {
    return null;
  }
}

export default function Search() {
  const [specialties, setSpecialties] = useState([]);
  const [locations, setLocations] = useState([]);
  const [filters, setFilters] = useState({
    specialty: '',
    q: '',
    sort: 'distance',
    radius: '',
    minRating: '',
    onlyAvailable: false,
  });
  const [location, setLocation] = useState(savedLocation);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [centersLoading, setCentersLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [showMap, setShowMap] = useState(true);
  const [mapDoctorsVisible, setMapDoctorsVisible] = useState(true);
  const [mapCentersVisible, setMapCentersVisible] = useState(true);

  const setFilter = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const rememberLocation = (next) => {
    setLocation(next);
    setLocationError('');
    try {
      localStorage.setItem(LOCATION_KEY, JSON.stringify(next));
    } catch {
      /* almacenamiento no disponible: la busqueda sigue funcionando */
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Este navegador no permite acceder a tu ubicación. Elige una ciudad manualmente.');
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        rememberLocation({
          lat: Number(coords.latitude.toFixed(5)),
          lng: Number(coords.longitude.toFixed(5)),
          label: 'Mi ubicación',
          source: 'gps',
        });
        setLocating(false);
      },
      (error) => {
        const reason =
          error.code === 1
            ? 'Permiso denegado. Puedes elegir una ciudad manualmente.'
            : 'No pudimos obtener tu ubicación. Inténtalo de nuevo o elige una ciudad.';
        setLocationError(reason);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const useCity = (city) => {
    if (!city) {
      setLocation(null);
      try {
        localStorage.removeItem(LOCATION_KEY);
      } catch {
        /* ignorar */
      }
      return;
    }
    const found = locations.find((item) => item.city === city);
    if (found) rememberLocation({ lat: found.lat, lng: found.lng, label: found.city, source: 'city' });
  };

  useEffect(() => {
    api
      .get('/doctors/specialties')
      .then((d) => setSpecialties(d.specialties || []))
      .catch(() => {});
    api
      .get('/doctors/locations')
      .then((d) => setLocations(d.locations || []))
      .catch(() => {});
  }, []);

  const query = useMemo(() => {
    const params = {
      specialty: filters.specialty,
      q: filters.q,
      sort: filters.sort,
      minRating: filters.minRating,
      onlyAvailable: filters.onlyAvailable ? '1' : '',
    };
    if (location) {
      params.lat = location.lat;
      params.lng = location.lng;
      params.radius = filters.radius;
    }
    return qs(params);
  }, [filters, location]);

  // Los centros de salud no filtran por especialidad, valoracion ni disponibilidad.
  const centerQuery = useMemo(() => {
    const params = { q: filters.q };
    if (location) {
      params.lat = location.lat;
      params.lng = location.lng;
      params.radius = filters.radius;
    }
    return qs(params);
  }, [filters.q, filters.radius, location]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setActiveId(null);
    api
      .get(`/doctors${query}`)
      .then((d) => {
        if (alive) setDoctors(d.doctors || []);
      })
      .catch(() => {
        if (alive) setDoctors([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [query]);

  useEffect(() => {
    let alive = true;
    setCentersLoading(true);
    api
      .get(`/centers${centerQuery}`)
      .then((d) => {
        if (alive) setCenters(d.centers || []);
      })
      .catch(() => {
        if (alive) setCenters([]);
      })
      .finally(() => {
        if (alive) setCentersLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [centerQuery]);

  const mapDoctors = useMemo(
    () => doctors.map((d) => ({ ...d, distanceLabel: formatDistance(d.distanceKm) })),
    [doctors],
  );

  const mapCenters = useMemo(
    () => centers.map((c) => ({ ...c, distanceLabel: formatDistance(c.distanceKm) })),
    [centers],
  );

  const focusDoctor = (id) => {
    setShowMap(true);
    setActiveId(id);
    document.getElementById(`doctor-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="stack search-page">
      <div className="page-head">
        <div>
          <h1>Buscar pediatra</h1>
          <p>Encuentra pediatras, hospitales y clínicas cerca de ti, consulta valoraciones y reserva en un clic.</p>
        </div>
        <button className="btn ghost sm" onClick={() => setShowMap((v) => !v)}>
          <Icon name={showMap ? 'close' : 'mapPin'} /> {showMap ? 'Ocultar mapa' : 'Ver mapa'}
        </button>
      </div>

      <div className="card search-panel">
        <div className="field-row">
          <div className="field">
            <label htmlFor="sp">Especialidad</label>
            <select id="sp" value={filters.specialty} onChange={setFilter('specialty')}>
              <option value="">Todas las especialidades</option>
              {specialties.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="q">Nombre, clínica o ciudad</label>
            <input
              id="q"
              value={filters.q}
              placeholder="Ej. Elena, Alameda, Caracas..."
              onChange={setFilter('q')}
            />
          </div>
          <div className="field">
            <label htmlFor="sort">Ordenar por</label>
            <select id="sort" value={filters.sort} onChange={setFilter('sort')}>
              <option value="distance">Cercanía y valoración</option>
              <option value="rating">Mejor valorados</option>
            </select>
          </div>
        </div>

        <div className="search-toolbar">
          <button className="btn primary sm" onClick={useMyLocation} disabled={locating}>
            <Icon name="mapPin" /> {locating ? 'Localizando...' : 'Usar mi ubicación'}
          </button>
          <div className="field compact-field">
            <label htmlFor="city">O elige una ciudad</label>
            <select
              id="city"
              value={location?.source === 'city' ? location.label : ''}
              onChange={(e) => useCity(e.target.value)}
            >
              <option value="">Sin ubicación</option>
              {locations.map((l) => (
                <option key={l.city} value={l.city}>
                  {l.city} ({l.count})
                </option>
              ))}
            </select>
          </div>
          <div className="field compact-field">
            <label htmlFor="radius">Radio de búsqueda</label>
            <select
              id="radius"
              value={filters.radius}
              onChange={setFilter('radius')}
              disabled={!location}
            >
              <option value="">Todo el país</option>
              <option value="10">Hasta 10 km</option>
              <option value="25">Hasta 25 km</option>
              <option value="50">Hasta 50 km</option>
              <option value="100">Hasta 100 km</option>
            </select>
          </div>
          <div className="field compact-field">
            <label htmlFor="rating">Valoración mínima</label>
            <select id="rating" value={filters.minRating} onChange={setFilter('minRating')}>
              <option value="">Cualquiera</option>
              <option value="4">4 ★ o más</option>
              <option value="4.5">4,5 ★ o más</option>
            </select>
          </div>
          <label className="check-inline">
            <input type="checkbox" checked={filters.onlyAvailable} onChange={setFilter('onlyAvailable')} />
            Con hueco libre
          </label>
        </div>

        {location && (
          <div className="location-chip">
            <Icon name="mapPin" />
            <span>
              Buscando cerca de <strong>{location.label}</strong>
              {location.source === 'gps' ? ' · GPS' : ' · centro de ciudad'}
            </span>
            <button
              className="linklike"
              onClick={() => {
                setLocation(null);
                try {
                  localStorage.removeItem(LOCATION_KEY);
                } catch {
                  /* ignorar */
                }
              }}
            >
              Quitar
            </button>
          </div>
        )}
        {locationError && <div className="alert warn">{locationError}</div>}
      </div>

      <div className={`search-results${showMap ? ' with-map' : ''}`}>
        <div className="doctor-results">
          {loading ? (
            <div className="stack">
              {[0, 1, 2].map((i) => (
                <div className="card skeleton-card" key={i}>
                  <div className="skeleton-line wide" />
                  <div className="skeleton-line" />
                  <div className="skeleton-line short" />
                </div>
              ))}
            </div>
          ) : doctors.length === 0 ? (
            <div className="empty">
              <strong>Sin resultados con estos filtros</strong>
              <p>Prueba a ampliar el radio, quitar la valoración mínima o buscar otra especialidad.</p>
            </div>
          ) : (
            <div className="stack">
              {mapDoctors.map((d) => (
                <div
                  className={`card doctor-card search-card${activeId === d.id ? ' highlighted' : ''}`}
                  id={`doctor-${d.id}`}
                  key={d.id}
                >
                  <div className="doctor-head">
                    <span className="avatar lg">{initials(d.fullName)}</span>
                    <div className="doctor-main">
                      <div className="inline">
                        <h3>{d.fullName}</h3>
                        {d.plan === 'completo' && <span className="badge ok">Verificado</span>}
                      </div>
                      <div className="muted small">{d.specialty}</div>
                      <div className="muted small">
                        {d.yearsExperience ? `${d.yearsExperience} años de experiencia` : 'Pediatra'}
                        {d.clinicName ? ` · ${d.clinicName}` : ''}
                      </div>
                    </div>
                    <div className="right score-column">
                      <div className="score">
                        <span className="star">★</span>
                        {d.rating ? Number(d.rating).toFixed(1) : '—'}
                      </div>
                      <div className="muted small">{d.reviewCount} reseñas</div>
                    </div>
                  </div>

                  <div className="inline card-meta">
                    {d.distanceKm !== null && (
                      <span className="badge info">
                        <Icon name="mapPin" /> {d.distanceLabel}
                      </span>
                    )}
                    {d.city && <span className="badge muted">{d.city}</span>}
                    {d.nextSlot ? (
                      <span className="badge ok">
                        Próximo hueco: {formatDate(d.nextSlot.date)} · {formatTime(d.nextSlot.time)}
                      </span>
                    ) : (
                      <span className="badge muted">Sin huecos en tu ventana de reserva</span>
                    )}
                    {d.videoCall && <span className="badge info">Videoconsulta</span>}
                    {d.consultationPrice > 0 && <span className="badge muted">{d.consultationPrice} €</span>}
                  </div>

                  {d.bio && <p className="muted small card-bio">{d.bio}</p>}

                  <div className="btn-row">
                    <button className="btn ghost sm" onClick={() => focusDoctor(d.id)}>
                      <Icon name="mapPin" /> Ver en el mapa
                    </button>
                    <Link className="btn primary sm" to={`/doctor/${d.id}`}>
                      Ver perfil y reservar
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          <section className="center-section">
            <div className="card-title center-title">
              <h3>Hospitales y clínicas</h3>
              <span className="badge muted">{centers.length} centros</span>
            </div>
            {centersLoading ? (
              <div className="card skeleton-card">
                <div className="skeleton-line wide" />
                <div className="skeleton-line" />
              </div>
            ) : centers.length === 0 ? (
              <div className="empty">
                <strong>No hay centros con estos filtros</strong>
                <p>Prueba a ampliar el radio o quitar la búsqueda por nombre.</p>
              </div>
            ) : (
              <div className="stack">
                {centers.map((c) => (
                  <div className="card center-card" key={`center-${c.id}`}>
                    <div className="center-head">
                      <span className="avatar lg" aria-hidden="true">H</span>
                      <div className="center-main">
                        <div className="inline">
                          <h3>{c.name}</h3>
                          <span className={`badge ${c.type === 'hospital' ? 'info' : 'ok'}`}>
                            {c.type === 'hospital' ? 'Hospital' : 'Clínica'}
                          </span>
                        </div>
                        {c.services && <p className="muted small">{c.services}</p>}
                        <p className="muted small">
                          {c.address}
                          {c.city ? ` · ${c.city}` : ''}
                        </p>
                      </div>
                      {c.distanceKm !== null && (
                        <div className="right score-column">
                          <span className="badge info">
                            <Icon name="mapPin" /> {c.distanceLabel}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="btn-row">
                      <a
                        className="btn ghost sm"
                        href={`https://www.google.com/maps/search/?api=1&query=${c.latitude},${c.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Icon name="mapPin" /> Cómo llegar
                      </a>
                      {c.phone && <span className="muted small">{c.phone}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {showMap && !loading && (
          <div className="map-column">
            <div className="card map-card">
              <div className="card-title">
                <h3>Mapa de consultorios y centros</h3>
                <span className="badge muted">
                  {(mapDoctorsVisible ? doctors.length : 0) +
                    (mapCentersVisible ? centers.length : 0)}{' '}
                  lugares
                </span>
              </div>
              <div className="map-layers">
                <label className="check-inline">
                  <input
                    type="checkbox"
                    checked={mapDoctorsVisible}
                    onChange={(e) => setMapDoctorsVisible(e.target.checked)}
                  />
                  Pediatras
                </label>
                <label className="check-inline">
                  <input
                    type="checkbox"
                    checked={mapCentersVisible}
                    onChange={(e) => setMapCentersVisible(e.target.checked)}
                  />
                  Hospitales y clínicas
                </label>
              </div>
              <DoctorMap
                doctors={mapDoctorsVisible ? mapDoctors : []}
                centers={mapCentersVisible ? mapCenters : []}
                center={location ? [location.lat, location.lng] : null}
                radiusKm={location && filters.radius ? Number(filters.radius) : null}
                activeId={activeId}
                onSelect={setActiveId}
                height={420}
              />
              <p className="muted small map-hint">
                Toca un marcador para ver su ficha. El círculo muestra el radio de búsqueda.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
