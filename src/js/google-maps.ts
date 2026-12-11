type GoogleMapElement = HTMLElement & { dataset: { stops?: string; loaded?: string } };
let mapsLoader: Promise<any> | null = null;

async function loadGoogleMaps() {
  if ((window as any).google?.maps) return (window as any).google.maps;
  if (mapsLoader) return mapsLoader;
  mapsLoader = (async () => {
    const response = await fetch('/runtime-config.json', { cache: 'no-store' });
    const { googleMapsBrowserKey } = await response.json();
    if (!googleMapsBrowserKey) throw new Error('Google Maps 브라우저 키가 없습니다.');
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsBrowserKey)}&libraries=places&v=weekly`;
      script.async = true; script.onload = () => resolve(); script.onerror = () => reject(new Error('Google Maps SDK를 불러오지 못했습니다.'));
      document.head.append(script);
    });
    return (window as any).google.maps;
  })();
  return mapsLoader;
}

export async function renderGoogleMaps() {
  const containers = [...document.querySelectorAll<GoogleMapElement>('[data-google-map]')];
  if (!containers.length) return;
  try {
    const maps = await loadGoogleMaps();
    for (const container of containers) {
      if (container.dataset.loaded) continue;
      container.dataset.loaded = 'true';
      const map = new maps.Map(container, { center: { lat: 37.5665, lng: 126.978 }, zoom: 12, mapTypeControl: false, streetViewControl: false });
      const places = new maps.places.PlacesService(map), bounds = new maps.LatLngBounds();
      const stops = JSON.parse(container.dataset.stops || '[]') as string[];
      let matched = 0;
      for (const [index, stop] of stops.entries()) places.textSearch({ query: `${stop} 서울` }, (results: any[], status: string) => {
        if (status !== maps.places.PlacesServiceStatus.OK || !results?.[0]?.geometry?.location) return;
        const place = results[0]; matched += 1;
        new maps.Marker({ map, position: place.geometry.location, label: String(index + 1), title: place.name });
        bounds.extend(place.geometry.location); if (matched === stops.length) map.fitBounds(bounds, 48);
      });
    }
  } catch (error) {
    console.warn('Google Maps unavailable:', error);
    containers.forEach((container) => { container.innerHTML = '<p class="google-map-error">Google 지도 연결을 준비 중입니다. API 활성화와 키 제한을 확인하세요.</p>'; });
  }
}
