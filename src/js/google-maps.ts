type GoogleMapElement = HTMLElement & { dataset: { stops?: string; route?: string; mode?: string; pharmacies?: string; loaded?: string } };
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
      (window as any).gm_authFailure = () => reject(new Error('Google Maps 인증에 실패했습니다. API 키의 리퍼러 제한을 확인하세요.'));
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsBrowserKey)}&libraries=places&v=weekly`;
      script.async = true; script.onload = () => resolve(); script.onerror = () => reject(new Error('Google Maps SDK를 불러오지 못했습니다.'));
      document.head.append(script);
    });
    return (window as any).google.maps;
  })();
  return mapsLoader;
}

export async function renderGoogleMaps() {
  const containers = [...document.querySelectorAll<GoogleMapElement>('[data-google-map],[data-pharmacy-map]')];
  if (!containers.length) return;
  try {
    const maps = await loadGoogleMaps();
    for (const container of containers) {
      if (container.dataset.loaded) continue;
      container.dataset.loaded = 'true';
      const map = new maps.Map(container, { center: { lat: 37.5665, lng: 126.978 }, zoom: 12, mapTypeControl: false, streetViewControl: false });
      const pharmacies = JSON.parse(container.dataset.pharmacies || '[]') as Array<{lat:number;lng:number;name?:string;address?:string}>;
      if (pharmacies.length) {
        const bounds = new maps.LatLngBounds();
        pharmacies.forEach((pharmacy) => {
          const position={lat:Number(pharmacy.lat),lng:Number(pharmacy.lng)};
          new maps.Marker({map,position,title:pharmacy.name || '약국'});
          bounds.extend(position);
        });
        map.fitBounds(bounds, 48);
        continue;
      }
      const { Place } = await maps.importLibrary('places');
      const bounds = new maps.LatLngBounds();
      const route = JSON.parse(container.dataset.route || '[]') as Array<{lat:number;lng:number}>;
      if (route.length > 1) {
        const mode = container.dataset.mode === 'transit' ? 'TRANSIT' : container.dataset.mode === 'bike' ? 'BICYCLING' : container.dataset.mode === 'running' ? 'WALKING' : 'DRIVING';
        const directions = new maps.DirectionsService();
        const renderer = new maps.DirectionsRenderer({ map, suppressMarkers: false, preserveViewport: false, polylineOptions: { strokeColor: '#1a3c2e', strokeWeight: 6 } });
        try {
          const result = await directions.route({ origin: route[0], destination: route.at(-1), waypoints: route.slice(1,-1).map(location=>({location,stopover:true})), travelMode: maps.TravelMode[mode] });
          renderer.setDirections(result);
          continue;
        } catch (error) { console.warn('Directions unavailable; displaying public-data route points.', error); }
        route.forEach((location,index)=>{new maps.Marker({map,position:location,label:String(index+1)});bounds.extend(location);});
        new maps.Polyline({map,path:route,strokeColor:'#1a3c2e',strokeWeight:5}); map.fitBounds(bounds,48); continue;
      }
      const stops = JSON.parse(container.dataset.stops || '[]') as string[];
      let matched = 0;
      await Promise.all(stops.map(async (stop, index) => {
        const { places } = await Place.searchByText({ textQuery: `${stop} 서울`, fields: ['displayName', 'location'], language: 'ko', region: 'KR', maxResultCount: 1 });
        const place = places[0];
        if (!place?.location) return;
        matched += 1;
        new maps.Marker({ map, position: place.location, label: String(index + 1), title: place.displayName });
        bounds.extend(place.location);
      }));
      if (matched) map.fitBounds(bounds, 48);
    }
  } catch (error) {
    console.warn('Google Maps unavailable:', error);
    const detail = error instanceof Error ? error.message : '알 수 없는 오류';
    containers.forEach((container) => { container.innerHTML = `<p class="google-map-error"><strong>Google 지도 연결 실패</strong><br>${detail}</p>`; });
  }
}
