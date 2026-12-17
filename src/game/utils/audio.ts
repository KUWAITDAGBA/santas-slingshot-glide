import Phaser from 'phaser';
import { loadRecords, saveRecords } from './storage';

class AudioManager {
  private bgm: Phaser.Sound.BaseSound | null = null;
  private muted: boolean = loadRecords().muted;
  private sfxVolume: number = loadRecords().settings.sfxVolume;
  private musicVolume: number = loadRecords().settings.musicVolume;

  public isMuted(): boolean {
    return this.muted;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    const records = loadRecords();
    saveRecords({
      ...records,
      settings: { ...records.settings, sfxVolume: this.sfxVolume },
    });
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.bgm && 'setVolume' in this.bgm) {
      (this.bgm as Phaser.Sound.WebAudioSound).setVolume(this.musicVolume);
    }
    const records = loadRecords();
    saveRecords({
      ...records,
      settings: { ...records.settings, musicVolume: this.musicVolume },
    });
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
    const records = loadRecords();
    this.muted = records.muted;
    this.sfxVolume = records.settings.sfxVolume;
    this.musicVolume = records.settings.musicVolume;
    this.syncMute(scene);
    if (!scene.cache.audio.exists('bgm_winter')) return;

    if (this.bgm && this.bgm.isPlaying) {
      if ('setVolume' in this.bgm) {
        (this.bgm as Phaser.Sound.WebAudioSound).setVolume(this.musicVolume);
      }
      return;
    }

    const startBgm = () => {
      if (this.bgm && this.bgm.isPlaying) return;
      if (!scene.cache.audio.exists('bgm_winter')) return;
      if (this.bgm) {
        this.bgm.destroy();
      }
      this.bgm = scene.sound.add('bgm_winter', { loop: true, volume: this.musicVolume });
      this.bgm.play();
    };

    if (scene.sound.locked) {
      scene.sound.once(Phaser.Sound.Events.UNLOCKED, startBgm);
    } else {
      startBgm();
    }
  }

  public playSfx(scene: Phaser.Scene, key: string, volume = 0.65, rate = 1): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    if (!scene.cache.audio.exists(key)) return;
    scene.sound.play(key, { volume: volume * this.sfxVolume, rate });
  }
}

export const gameAudio = new AudioManager();
