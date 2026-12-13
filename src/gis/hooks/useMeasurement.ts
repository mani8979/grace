import { useState, useCallback, useMemo } from 'react';
import { computeMeasurePathMeters, computeMeasurePolygonSqMeters } from '../utils/geoUtils';

export function useMeasurement() {
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [geoPoints, setGeoPoints] = useState<[number, number][]>([]);

  const toggleMeasuring = useCallback(() => {
    setIsMeasuring((prev) => {
      if (prev) setGeoPoints([]);
      return !prev;
    });
  }, []);

  const stopMeasuring = useCallback(() => {
    setIsMeasuring(false);
    setGeoPoints([]);
  }, []);

  const addGeoPoint = useCallback((lngLat: [number, number]) => {
    setGeoPoints((prev) => [...prev, lngLat]);
  }, []);

  const undoPoint = useCallback(() => {
    setGeoPoints((prev) => prev.slice(0, -1));
  }, []);

  const clearPoints = useCallback(() => {
    setGeoPoints([]);
  }, []);

  const geoDistanceMeters = useMemo(() => computeMeasurePathMeters(geoPoints), [geoPoints]);
  const geoAreaSqMeters = useMemo(() => computeMeasurePolygonSqMeters(geoPoints), [geoPoints]);

  return {
    isMeasuring,
    geoPoints,
    geoDistanceMeters,
    geoAreaSqMeters,
    toggleMeasuring,
    stopMeasuring,
    addGeoPoint,
    undoPoint,
    clearPoints,
  };
}
