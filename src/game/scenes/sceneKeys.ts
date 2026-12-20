export const SceneKey = {
  Boot: 'Boot',
  Preload: 'Preload',
  Home: 'Home',
  Level: 'Level',
  Settings: 'Settings',
  UiGallery: 'UiGallery',
  GridTest: 'GridTest',
  LayoutDemo: 'LayoutDemo',
  LayoutOverlay: 'LayoutOverlay',
  ArtGallery: 'ArtGallery',
} as const;

export type SceneKey = (typeof SceneKey)[keyof typeof SceneKey];

/** Demo scenes that `?demo=<name>` can open instead of Home (browser tests use them). */
export const demoScenes: Readonly<Record<string, SceneKey>> = {
  grid: SceneKey.GridTest,
  layout: SceneKey.LayoutDemo,
  art: SceneKey.ArtGallery,
  ui: SceneKey.UiGallery,
};
