export type LngLat = [number, number];
export type PolygonCoords = LngLat[][];

export type RegionGeometry =
  | { type: 'Polygon'; coordinates: PolygonCoords }
  | { type: 'MultiPolygon'; coordinates: PolygonCoords[] };

export type RegionInfo = {
  id: string;
  province: string;
  name: string;
};

export type PassportRegion = RegionInfo & { geometry: RegionGeometry };

export type Coords = { lat: number; lng: number; accuracy: number };
