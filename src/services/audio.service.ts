import { Injectable, signal, WritableSignal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AudioService {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  public audioElement!: HTMLAudioElement;
  
  // Audio Data Signals
  public isPlaying = signal(false);
  public currentTime = signal(0);
  public duration = signal(0);
  public sampleRate = signal(44100); 
  public volume = signal(1); // 0 to 1
  public playbackError = signal<string | null>(null);
  public frequencyData: Uint8Array = new Uint8Array(0);
  
  constructor() {
    if (typeof window !== 'undefined') {
      this.audioElement = new Audio();
      this.audioElement.crossOrigin = "anonymous";
      
      // Load Volume from LocalStorage
      const savedVol = localStorage.getItem('music-gu-volume');
      if (savedVol) {
          const v = parseFloat(savedVol);
          if (!isNaN(v) && v >= 0 && v <= 1) {
              this.volume.set(v);
              this.audioElement.volume = v;
          }
      }

      // Listeners
      this.audioElement.ontimeupdate = () => {
        this.currentTime.set(this.audioElement.currentTime);
      };
      
      this.audioElement.onloadedmetadata = () => {
        this.duration.set(this.audioElement.duration);
      };

      this.audioElement.onended = () => {
        this.isPlaying.set(false);
      };
      
      this.audioElement.onplay = () => this.isPlaying.set(true);
      this.audioElement.onpause = () => this.isPlaying.set(false);
      
      // Error Handling
      this.audioElement.onerror = (e) => {
          const err = this.audioElement.error;
          console.error("Audio Element Error:", err);
          this.isPlaying.set(false);
          if (err) {
              this.playbackError.set(`Gabim në lexues: ${err.message || 'Formati nuk mbështetet'}`);
          }
      };
    } else {
      // safe fallback for server-side evaluation/compilation
      this.audioElement = {
        volume: 1,
        currentTime: 0,
        duration: 0,
        play: () => Promise.resolve(),
        pause: () => {},
        load: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      } as any;
    }
  }

  initAudioContext() {
    try {
        if (!this.audioContext) {
          this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
    
        // Always try to resume context on interaction
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    
        if (!this.analyser) {
          this.analyser = this.audioContext.createAnalyser();
          
          // Sensitivity Tuning:
          this.analyser.minDecibels = -90; 
          this.analyser.maxDecibels = -10; 
          
          // LOOSE/FAST SMOOTHING: 0.8
          // Allows the bars to dance freely and responsively
          this.analyser.smoothingTimeConstant = 0.8; 
          
          this.analyser.fftSize = 2048; 
          this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
        }
    
        // Connect source ONLY ONCE
        if (!this.source) {
          // Wrap in try-catch as createMediaElementSource can fail if already connected
          try {
              this.source = this.audioContext.createMediaElementSource(this.audioElement);
              this.source.connect(this.analyser);
              this.analyser.connect(this.audioContext.destination);
          } catch (err) {
              console.warn("Source already connected or context error:", err);
          }
        }
    
        if (this.audioContext.sampleRate) {
            this.sampleRate.set(this.audioContext.sampleRate);
        }
    } catch (e) {
        console.error("Audio Context Init Failed:", e);
    }
  }

  playUrl(url: string) {
    if (!url) return; // Prevent playing empty URLs
    
    this.initAudioContext();
    
    // Normalize URLs for comparison
    const currentSrc = this.audioElement.src;
    const isBlob = url.startsWith('blob:');
    
    // Check if we are already playing this URL
    // If it's a blob, we check exact match.
    // If it's a relative path, currentSrc will be absolute, so we check if it ends with the url.
    const isSameUrl = currentSrc === url || (!isBlob && currentSrc.endsWith(url));

    if (!isSameUrl) {
        this.audioElement.src = url;
        this.audioElement.load();
        
        const playPromise = this.audioElement.play();
        if (playPromise !== undefined) {
            playPromise.catch(e => {
                if (e.name === 'AbortError') return;
                if (e.name === 'NotSupportedError') {
                    console.warn("Playback not supported:", e.name, e.message);
                } else {
                    console.error("Playback failed:", e.name, e.message);
                }
                this.isPlaying.set(false);
                this.playbackError.set(e.message || e.name);
            });
        }
    } else {
        // Already loaded, just resume if paused
        if (this.audioElement.paused) {
            const playPromise = this.audioElement.play();
            if (playPromise !== undefined) {
                playPromise.catch(e => {
                    if (e.name === 'AbortError') return;
                    if (e.name === 'NotSupportedError') {
                        console.warn("Resume not supported:", e);
                    } else {
                        console.error("Resume failed:", e);
                    }
                    this.isPlaying.set(false);
                    this.playbackError.set(e.message || e.name);
                });
            }
        }
    }
  }

  loadUrl(url: string, time: number = 0) {
    if (!url) return;
    
    const currentSrc = this.audioElement.src;
    const isBlob = url.startsWith('blob:');
    const isSameUrl = currentSrc === url || (!isBlob && currentSrc.endsWith(url));

    if (!isSameUrl) {
        this.audioElement.src = url;
        this.audioElement.load();
    }
    
    if (time > 0) {
        const handleCanPlay = () => {
            this.audioElement.currentTime = time;
            this.audioElement.removeEventListener('canplay', handleCanPlay);
        };
        this.audioElement.addEventListener('canplay', handleCanPlay);
    }
  }

  togglePause() {
    this.initAudioContext();
    if (this.audioElement.paused) {
      const playPromise = this.audioElement.play();
      if (playPromise !== undefined) {
          playPromise.catch(e => {
              if (e.name === 'AbortError') return;
              if (e.name === 'NotSupportedError') {
                  console.warn("Play not supported:", e);
              } else {
                  console.error("Play failed", e);
              }
              this.playbackError.set(e.message || e.name);
          });
      }
    } else {
      this.audioElement.pause();
    }
  }

  play() {
      this.initAudioContext();
      const playPromise = this.audioElement.play();
      if (playPromise !== undefined) {
          playPromise.catch(e => {
              if (e.name === 'AbortError') return;
              if (e.name === 'NotSupportedError') {
                  console.warn("Play not supported:", e);
              } else {
                  console.error("Play failed", e);
              }
              this.playbackError.set(e.message || e.name);
          });
      }
  }

  pause() {
      this.audioElement.pause();
  }

  clear() {
      this.pause();
      this.audioElement.removeAttribute('src');
      this.isPlaying.set(false);
      this.currentTime.set(0);
      this.duration.set(0);
  }

  seek(time: number) {
    this.audioElement.currentTime = time;
  }

  setVolume(value: number) {
      if (value < 0) value = 0;
      if (value > 1) value = 1;
      this.volume.set(value);
      this.audioElement.volume = value;
      if (typeof window !== 'undefined') {
          localStorage.setItem('music-gu-volume', value.toString());
      }
  }

  setAnalyserConfig(config: { fftSize?: number, minDecibels?: number, maxDecibels?: number, smoothingTimeConstant?: number }) {
    if (!this.analyser) {
        // Just store them for when it's initialized if needed, but usually we just ignore or init.
        this.initAudioContext();
    }
    if (this.analyser) {
        if (config.fftSize !== undefined) {
            this.analyser.fftSize = config.fftSize;
            this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
        }
        if (config.minDecibels !== undefined) {
            this.analyser.minDecibels = config.minDecibels;
        }
        if (config.maxDecibels !== undefined) {
            this.analyser.maxDecibels = config.maxDecibels;
        }
        if (config.smoothingTimeConstant !== undefined) {
            this.analyser.smoothingTimeConstant = config.smoothingTimeConstant;
        }
    }
  }

  getFrequencyData(): Uint8Array {
    if (this.analyser) {
      this.analyser.getByteFrequencyData(this.frequencyData);
    }
    return this.frequencyData;
  }
}