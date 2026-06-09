export class SoundManager {
  private sounds: Record<string, HTMLAudioElement> = {};

  constructor(soundConfig: Record<string, string>) {
    Object.entries(soundConfig).forEach(([name, path]) => {
      const audio = new Audio(path);
      audio.preload = 'auto';
      this.sounds[name] = audio;
    });
  }

  play(name: string) {
    if (!this.sounds[name]) return;
    this.sounds[name].currentTime = 0;
    return this.sounds[name].play().catch(console.error);
  }
}
