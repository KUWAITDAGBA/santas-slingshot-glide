import Phaser from 'phaser';
import { loadRecords, saveRecords } from './storage';

class AudioManager {
  private bgm: Phaser.Sound.BaseSound | null = null;
  private muted: boolean = loadRecords().muted;

  public isMuted(): boolean {
    return this.muted;
  }

  public syncMute(scene: Phaser.Scene): void {
    scene.sound.mute = this.muted;
  }

  public toggleMute(scene: Phaser.Scene): boolean {
    this.muted = !this.muted;
    scene.sound.mute = this.muted;
    const records = loadRecords();
    saveRecords({ ...records, muted: this.muted });
    return this.muted;
  }

  public ensureBgm(scene: Phaser.Scene): void {
    this.syncMute(scene);
    if (!scene.cache.audio.exists('bgm_winter')) return;

    if (this.bgm && this.bgm.isPlaying) {
      return;
    }

    const startBgm = () => {
      if (this.bgm && this.bgm.isPlaying) return;
      if (!scene.cache.audio.exists('bgm_winter')) return;
      if (this.bgm) {
        this.bgm.destroy();
      }
      this.bgm = scene.sound.add('bgm_winter', { loop: true, volume: 0.35 });
      this.bgm.play();
    };

    if (scene.sound.locked) {
      scene.sound.once(Phaser.Sound.Events.UNLOCKED, startBgm);
    } else {
      startBgm();
    }
  }

  public playSfx(scene: Phaser.Scene, key: string, volume = 0.65, rate = 1): void {
    if (this.muted) return;
    if (!scene.cache.audio.exists(key)) return;
    scene.sound.play(key, { volume, rate });
  }
}

export const gameAudio = new AudioManager();
