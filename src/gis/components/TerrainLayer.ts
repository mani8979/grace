import { EllipsoidTerrainProvider, Viewer, createWorldTerrainAsync } from 'cesium';
import { TILE_PROVIDERS } from '../mapConfig';

export async function applyCesiumTerrain(
  viewer: Viewer,
  onTerrainStatus?: (status: string) => void
) {
  if (!viewer || viewer.isDestroyed()) return;

  if (TILE_PROVIDERS.cesiumIonToken) {
    try {
      const worldTerrain = await createWorldTerrainAsync({
        requestWaterMask: true,
        requestVertexNormals: true,
      });
      if (!viewer.isDestroyed()) {
        viewer.terrainProvider = worldTerrain;
        onTerrainStatus?.('3D World Terrain Active');
      }
      return;
    } catch {
      // Fallback to ellipsoid
    }
  }

  if (!viewer.isDestroyed()) {
    viewer.terrainProvider = new EllipsoidTerrainProvider();
    onTerrainStatus?.('WGS84 Ellipsoid Terrain');
  }
}
