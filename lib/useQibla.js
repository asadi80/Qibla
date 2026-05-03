'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { calcQibla, calcDistance, formatDistance, formatCoords } from '@/lib/qibla';

export function useQibla() {
  const [state, setState] = useState({
    status: 'idle',
    errorMessage: null,
    bearing: null,
    visualAngle: null,
    distance: null,
    coords: null,
    userLat: null,
    userLng: null,
    deviceHeading: null,
    hasDeviceOrientation: false,
  });

  const bearingRef = useRef(null);

  const handleOrientation = useCallback((e) => {
    if (bearingRef.current === null) return;

    let heading = null;
    if (typeof e.webkitCompassHeading === 'number') {
      heading = e.webkitCompassHeading;
    } else if (e.absolute && e.alpha !== null) {
      heading = (360 - e.alpha) % 360;
    } else if (e.alpha !== null) {
      heading = (360 - e.alpha) % 360;
    }

    if (heading === null) return;

    const visualAngle = (bearingRef.current - heading + 360) % 360;
    setState((prev) => ({
      ...prev,
      deviceHeading: Math.round(heading),
      visualAngle,
      hasDeviceOrientation: true,
    }));
  }, []);

  const startDeviceOrientation = useCallback(() => {
    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      DeviceOrientationEvent.requestPermission()
        .then((result) => {
          if (result === 'granted') {
            window.addEventListener('deviceorientationabsolute', handleOrientation, true);
            window.addEventListener('deviceorientation', handleOrientation, true);
          }
        })
        .catch(() => {});
    } else if (typeof window !== 'undefined' && window.DeviceOrientationEvent) {
      window.addEventListener('deviceorientationabsolute', handleOrientation, true);
      window.addEventListener('deviceorientation', handleOrientation, true);
    }
  }, [handleOrientation]);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setState((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: 'Geolocation is not supported by your browser.',
      }));
      return;
    }

    setState((prev) => ({ ...prev, status: 'loading', errorMessage: null }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        const bearing = calcQibla(lat, lng);
        const dist = calcDistance(lat, lng);

        bearingRef.current = bearing;

        setState((prev) => ({
          ...prev,
          status: 'success',
          bearing,
          visualAngle: bearing,
          distance: formatDistance(dist),
          coords: formatCoords(lat, lng),
          userLat: lat,
          userLng: lng,
        }));

        startDeviceOrientation();
      },
      (err) => {
        let msg = 'Could not get your location.';
        if (err.code === 1) msg = 'Location access denied. Please allow location access in your browser settings.';
        else if (err.code === 2) msg = 'Position unavailable. Please try again.';
        else if (err.code === 3) msg = 'Location request timed out. Please try again.';
        setState((prev) => ({ ...prev, status: 'error', errorMessage: msg }));
      },
      { timeout: 12000, enableHighAccuracy: true }
    );
  }, [startDeviceOrientation]);

  useEffect(() => {
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [handleOrientation]);

  return { state, requestLocation };
}
