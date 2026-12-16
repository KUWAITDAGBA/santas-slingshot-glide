import Phaser from 'phaser';
import Assets from '../../assets.json';

export function preloadGameAssets(scene: Phaser.Scene): void {
  const sprites = Assets.sprites as Record<string, { url: string }>;
  for (const [key, entry] of Object.entries(sprites)) {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, entry.url);
    }
  }

  const audio = Assets.audio as Record<string, { url: string }>;
  for (const [key, entry] of Object.entries(audio)) {
    if (!scene.cache.audio.exists(key)) {
      scene.load.audio(key, entry.url);
    }
  }
}
