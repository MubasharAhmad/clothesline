export const SceneKey = {
  Boot: 'Boot',
  Preload: 'Preload',
  Home: 'Home',
} as const;

export type SceneKey = (typeof SceneKey)[keyof typeof SceneKey];
