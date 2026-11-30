import { useState, useEffect, useCallback, useRef } from 'react';

export interface UserLocationState {
  coords: { lat: number; lng: number } | null;
  accuracyMeters: number | null;
  address: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  status: 'idle' | 'prompt' | 'requesting' | 'granted' | 'denied' | 'unavailable' | 'timeout';
  errorMessage: string | null;
}

export function useLiveLocation(onLocationChanged?: (coords: { lat: number; lng: number }, address: string) => void) {
  const [locationState, setLocationState] = useState<UserLocationState>({
    coords: null,
    accuracyMeters: null,
    address: null,
    city: null,
    district: null,
    state: null,
    status: 'idle',
    errorMessage: null,
  });

  const watchIdRef = useRef<number | null>(null);

  // Reverse geocodes the coordinates to real street, town, and district
  const resolveAddress = async (lat: number, lng: number) => {
    try {
      const res = await fetch(`/api/geo/reverse?lat=${lat}&lng=${lng}`);
      if (res.ok) {
        const data = await res.json();
        return {
          formattedLocation: data.formattedLocation || `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`,
          city: data.city || null,
          district: data.district || null,
          state: data.state || null,
        };
      }
    } catch {
      // fallback
    }
    return {
      formattedLocation: `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`,
      city: null,
      district: null,
      state: null,
    };
  };

  const requestPosition = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocationState((prev) => ({
        ...prev,
        status: 'unavailable',
        errorMessage: 'Geolocation is not supported by your browser or device.',
      }));
      return;
    }

    setLocationState((prev) => ({
      ...prev,
      status: 'requesting',
      errorMessage: null,
    }));

    const handleSuccess = async (pos: GeolocationPosition) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const accuracy = Math.round(pos.coords.accuracy);

      const addrData = await resolveAddress(lat, lng);

      setLocationState({
        coords: { lat, lng },
        accuracyMeters: accuracy,
        address: addrData.formattedLocation,
        city: addrData.city,
        district: addrData.district,
        state: addrData.state,
        status: 'granted',
        errorMessage: null,
      });

      onLocationChanged?.({ lat, lng }, addrData.formattedLocation);
    };

    const handleError = (err: GeolocationPositionError) => {
      let msg = 'Failed to retrieve GPS location.';
      let status: UserLocationState['status'] = 'denied';

      switch (err.code) {
        case err.PERMISSION_DENIED:
          status = 'denied';
          msg = 'Location permission was denied. Please turn on location in your browser settings to find real nearby hospitals and doctors.';
          break;
        case err.POSITION_UNAVAILABLE:
          status = 'unavailable';
          msg = 'Location information is currently unavailable from your device GPS.';
          break;
        case err.TIMEOUT:
          status = 'timeout';
          msg = 'Location request timed out. Please check your GPS signal and click Retry.';
          break;
      }

      setLocationState((prev) => ({
        ...prev,
        status,
        errorMessage: msg,
      }));
    };

    const geoOptions: PositionOptions = {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15000,
    };

    // 1. Get initial quick high-accuracy position
    navigator.geolocation.getCurrentPosition(handleSuccess, handleError, geoOptions);

    // 2. Watch for position movements (e.g., patient traveling to new town or hospital)
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        // Continuous updates if distance shifted meaningfully
        void handleSuccess(pos);
      },
      () => {},
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 20000,
      }
    );
  }, [onLocationChanged]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return {
    ...locationState,
    requestPosition,
  };
}
