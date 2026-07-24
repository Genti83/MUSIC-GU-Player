import { Component, inject, signal, computed, effect, ViewChild, ViewChildren, QueryList, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AudioService } from './services/audio.service';
import { StorageService } from './services/storage.service';
import { VisualizerComponent } from './components/visualizer.component';
import { SongListComponent, Song } from './components/song-list.component';
import { TagEditorComponent } from './components/tag-editor.component';
import { AudioStatsComponent } from './components/audio-stats.component';
class GoogleGenAI {
  constructor(config?: { apiKey?: string }) {}

  models = {
    generateContent: async (params: {
      model: string;
      contents: any;
      config?: any;
    }): Promise<{ text: string }> => {
      const response = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(params)
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const message = errData.error?.message || `HTTP error ${response.status}`;
        const error = new Error(message) as any;
        error.status = response.status;
        throw error;
      }

      return await response.json();
    }
  };
}

import { parseBlob } from 'music-metadata-browser';

declare const jsmediatags: any; // Keep for fallback if needed, or remove if fully replaced

export interface AudioMetadata {
  bitrate: number | null; // in kbps
  sampleRate: number | null; // in Hz
  artist?: string;
  title?: string;
  album?: string;
  year?: string;
  genre?: string;
  coverUrl?: string;
  duration?: number;
}

export async function extractAudioMetadata(file: Blob, url: string): Promise<AudioMetadata> {
  const getTrueDuration = (audioUrl: string): Promise<number> => {
      return new Promise((resolve) => {
          const audio = new Audio(audioUrl);
          audio.onloadedmetadata = () => resolve(audio.duration);
          audio.onerror = () => resolve(0);
      });
  };

  const snapBitrate = (kbps: number | null) => {
      if (!kbps) return kbps;
      const standards = [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 1411];
      for (const std of standards) {
          if (Math.abs(kbps - std) <= std * 0.05) return std; // Snap if within 5%
      }
      return kbps;
  };

  const getFallbackSampleRate = async (blob: Blob): Promise<number | null> => {
      return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = function(e) {
              const buffer = new Uint8Array(e.target?.result as ArrayBuffer);
              let offset = 0;
              
              // Skip ID3v2 Tags (they can be large and contain fake FF FB patterns in images)
              if (buffer.length > 10 && buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
                  const id3Size = (buffer[6] << 21) | (buffer[7] << 14) | (buffer[8] << 7) | buffer[9];
                  offset = id3Size + 10;
              }
              
              if (offset >= buffer.length) {
                  // Buffer wasn't large enough to skip ID3, try slicing further
                  const reader2 = new FileReader();
                  reader2.onload = function(e2) {
                       const buffer2 = new Uint8Array(e2.target?.result as ArrayBuffer);
                       findMPEGFrame(buffer2, 0);
                  }
                  reader2.onerror = () => resolve(null);
                  reader2.readAsArrayBuffer(blob.slice(offset, offset + 256 * 1024));
              } else {
                  findMPEGFrame(buffer, offset);
              }

              function findMPEGFrame(buf: Uint8Array, startOffset: number) {
                  for (let i = startOffset; i < buf.length - 4; i++) {
                      if (buf[i] === 0xFF && (buf[i+1] & 0xE0) === 0xE0) {
                          const version = (buf[i+1] & 0x18) >> 3;
                          const layer = (buf[i+1] & 0x06) >> 1;
                          const srIndex = (buf[i+2] & 0x0C) >> 2;
                          
                          if (version === 1 || layer === 0 || srIndex === 3) continue;

                          const ratesMPEG1 = [44100, 48000, 32000];
                          const ratesMPEG2 = [22050, 24000, 16000];
                          const ratesMPEG25 = [11025, 12000, 8000];

                          let rate = null;
                          if (version === 3) rate = ratesMPEG1[srIndex];
                          else if (version === 2) rate = ratesMPEG2[srIndex];
                          else if (version === 0) rate = ratesMPEG25[srIndex];
                          
                          if (rate) return resolve(rate);
                      }
                  }
                  resolve(null);
              }
          };
          reader.onerror = () => resolve(null);
          reader.readAsArrayBuffer(blob.slice(0, 256 * 1024));
      });
  };

  try {
      // Enable duration calculation for better VBR accuracy
      const metadata = await parseBlob(file, { duration: true, skipCovers: false });
      const format = metadata.format;
      const common = metadata.common;

      let coverUrl: string | undefined;
      if (common.picture && common.picture.length > 0) {
          const pic = common.picture[0];
          // Efficient Blob -> Base64 conversion using FileReader (avoids stack overflow)
          const imageBlob = new Blob([pic.data], { type: pic.format });
          coverUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(imageBlob);
          });
      }

      let officialBitrate = format.bitrate ? Math.round(format.bitrate / 1000) : null;
      let sampleRate = format.sampleRate || null;
      let duration = format.duration || 0;

      // Get absolute true duration if missing
      if (!duration || duration <= 0) {
          duration = await getTrueDuration(url);
      }

      let bitrate = officialBitrate;

      // Only calculate fallback if official is missing or mathematically impossible (like < 32kbps for a music file)
      if (file.size && duration > 0) {
          const calculatedBitrate = Math.round((file.size * 8) / duration / 1000);
          
          if (!officialBitrate || officialBitrate < 32) {
              bitrate = calculatedBitrate;
          }
      }

      bitrate = snapBitrate(bitrate);

      // Sanity check for Sample Rate. 
      if (sampleRate && sampleRate < 8000) {
          sampleRate = null; // Invalid sample rate
      }
      
      if (!sampleRate) {
          sampleRate = await getFallbackSampleRate(file);
      }

      return {
          bitrate: bitrate,
          sampleRate: sampleRate,
          artist: common.artist,
          title: common.title,
          album: common.album,
          year: common.year?.toString(),
          genre: common.genre ? common.genre[0] : undefined,
          coverUrl: coverUrl,
          duration: duration
      };
  } catch (error) {
      console.warn("music-metadata-browser failed, falling back to jsmediatags", error);
      
      const duration = await getTrueDuration(url);
      
      return new Promise(async (resolve) => {
          let fallbackSampleRate = await getFallbackSampleRate(file);

          let fallbackBitrate = null;
          if (file.size && duration > 0) {
              fallbackBitrate = Math.round((file.size * 8) / duration / 1000);
              fallbackBitrate = snapBitrate(fallbackBitrate);
          }

          if (typeof jsmediatags !== 'undefined') {
              jsmediatags.read(file, {
                  onSuccess: function(tag: any) {
                      const tags = tag.tags;
                      let coverUrl: string | undefined;
                      
                      if (tags.picture) {
                          let base64String = "";
                          for (let i = 0; i < tags.picture.data.length; i++) {
                              base64String += String.fromCharCode(tags.picture.data[i]);
                          }
                          coverUrl = `data:${tags.picture.format};base64,${window.btoa(base64String)}`;
                      }
                      
                      resolve({
                          bitrate: fallbackBitrate,
                          sampleRate: fallbackSampleRate,
                          artist: tags?.artist,
                          title: tags?.title,
                          album: tags?.album,
                          year: tags?.year,
                          genre: tags?.genre,
                          coverUrl: coverUrl,
                          duration: duration
                      });
                  },
                  onError: function(error: any) {
                      console.warn("jsmediatags also failed", error);
                      resolve({ bitrate: fallbackBitrate, sampleRate: fallbackSampleRate, duration });
                  }
              });
          } else {
              resolve({ bitrate: fallbackBitrate, sampleRate: fallbackSampleRate, duration });
          }
      });
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, VisualizerComponent, SongListComponent, TagEditorComponent, AudioStatsComponent],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit {
  @ViewChildren(VisualizerComponent) visualizers!: QueryList<VisualizerComponent>;
  @ViewChild(SongListComponent) songList!: SongListComponent;

  get visualizer(): VisualizerComponent | undefined {
      return this.visualizers?.first;
  }
  
  updateAllVisualizers(fn: (v: VisualizerComponent) => void) {
      this.visualizers?.forEach(v => fn(v));
  }
  private audioService = inject(AudioService);
  private storageService = inject(StorageService);

  // Constants
  readonly DEFAULT_COVER_ART = 'assets/music-gu-cover.jpg';
  readonly MUSIC_GU_BG = 'assets/music-gu-cover.jpg';
  readonly FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1614680376593-902f74cf0d41?q=80&w=600&auto=format&fit=crop';

  // State
  showMenu = signal(false);
  isMiniView = signal(false);
  menuView = signal<'main' | 'library' | 'theme' | 'visualization' | 'ai_assistant'>('main'); // Submenu state
  showTagEditor = signal(false);
  runRenameFlag = signal(false);
  repeatMode = signal<'off' | 'all' | 'one'>('off');
  shuffleMode = signal(false);
  
  // Background State
  backgroundMode = signal<'dark' | 'light' | 'image'>('dark');
  customBackgroundImage = signal<string | null>(null);
  
  // Gemini
  geminiResponse = signal<string | null>(null);
  isLoadingGemini = signal(false);
  isScanning = signal(false);
  chatHistory = signal<{role: 'user'|'ai', text: string}[]>([]);
  chatInput = signal('');

  // Audio Data - Start EMPTY as requested
  playlist = signal<Song[]>([]);
  
  // Playlists Management
  userPlaylists = signal<any[]>([]);
  currentPlaylistId = signal<string | null>(null);

  currentSongIndex = signal(0);
  currentSong = computed(() => {
    if (this.playlist().length === 0) {
        return {
            id: '0',
            title: 'No Song Loaded',
            artist: 'Music Player',
            album: '',
            year: '',
            genre: '',
            duration: '00:00',
            url: '',
            coverUrl: this.DEFAULT_COVER_ART, 
            fileType: 'MP3'
        } as Song;
    }
    return this.playlist()[this.currentSongIndex()];
  });

  handleImageError(event: Event) {
      const img = event.target as HTMLImageElement;
      if (img && img.src !== this.FALLBACK_IMAGE) {
          img.src = this.FALLBACK_IMAGE;
      }
  }
  
  // Audio Signals
  isPlaying = this.audioService.isPlaying;
  currentTime = this.audioService.currentTime;
  duration = this.audioService.duration;
  sampleRate = this.audioService.sampleRate;
  volume = this.audioService.volume;

  constructor() {
    if (typeof window !== 'undefined') {
      // Load Preferences
      const savedBgMode = localStorage.getItem('music-gu-bg-mode');
      if (savedBgMode && ['dark', 'light', 'image'].includes(savedBgMode)) {
          this.backgroundMode.set(savedBgMode as any);
      }

      const savedBgImage = localStorage.getItem('music-gu-bg-image');
      if (savedBgImage) {
          this.customBackgroundImage.set(savedBgImage);
      }

      const savedRepeat = localStorage.getItem('music-gu-repeat-mode');
      if (savedRepeat && ['off', 'all', 'one'].includes(savedRepeat)) {
          this.repeatMode.set(savedRepeat as any);
      }
      
      const savedShuffle = localStorage.getItem('music-gu-shuffle');
      if (savedShuffle) {
          this.shuffleMode.set(savedShuffle === 'true');
      }
    }

    effect(() => {
        if (!this.isPlaying() && Math.abs(this.currentTime() - this.duration()) < 0.5 && this.duration() > 0) {
             this.handleAutoNext();
        }
    });

    // Listen to playback errors to trigger AI
    effect(() => {
        const err = this.audioService.playbackError();
        if (err) {
            this.handlePlaybackErrorWithAI(err, this.currentSong());
        }
    });

    // AUTO-ENRICH METADATA: Ensure we have REAL technical details by decoding the file
    effect(() => {
        const song = this.currentSong();
        // Run if not yet enriched (deep scanned)
        if (song && song.id !== '0' && !song.isEnriched && song.url) {
            this.enrichSongMetadata(song);
        }
    });
  }

  handleAutoNext() {
      if (this.repeatMode() === 'one') {
          this.audioService.seek(0);
          this.audioService.playUrl(this.currentSong().url);
      } else {
          this.nextSong(true);
      }
  }

  @HostListener('window:beforeunload')
  savePlaybackState() {
      if (typeof window === 'undefined') return;
      const state = {
          playlistId: this.currentPlaylistId(),
          songIndex: this.currentSongIndex(),
          currentTime: this.audioService.currentTime()
      };
      localStorage.setItem('music-gu-playback-state', JSON.stringify(state));
  }

  async ngOnInit() {
      if (typeof window === 'undefined') return;
      // Load songs from IndexedDB on startup
      try {
          const storedItems = await this.storageService.getAllSongs();
          if (storedItems && storedItems.length > 0) {
              const songs = storedItems.map(item => {
                  // Recreate URL from blob
                  const url = URL.createObjectURL(item.file);
                  return { ...item.song, url };
              });
              this.playlist.set(songs);
          }
          
          const storedPlaylists = await this.storageService.getPlaylists();
          if (storedPlaylists) {
              this.userPlaylists.set(storedPlaylists);
          }
          
          // Restore playback state
          const savedPlaybackState = localStorage.getItem('music-gu-playback-state');
          if (savedPlaybackState && this.playlist().length > 0) {
              try {
                  const state = JSON.parse(savedPlaybackState);
                  if (state.songIndex !== undefined && state.songIndex >= 0 && state.songIndex < this.playlist().length) {
                      this.currentSongIndex.set(state.songIndex);
                  }
                  
                  if (state.currentTime) {
                      this.audioService.loadUrl(this.currentSong().url, state.currentTime);
                  }
              } catch (e) {
                  console.warn("Failed to parse playback state", e);
              }
          }
          
          // Auto-save playback state every 5 seconds
          setInterval(() => {
              if (this.playlist().length > 0) {
                  this.savePlaybackState();
              }
          }, 5000);
      } catch (err) {
          console.error("Failed to load data from storage:", err);
      }
  }

  togglePlay() {
    if (this.playlist().length === 0) {
        this.showMenu.set(true); 
        return;
    }
    
    const currentUrl = this.currentSong().url;
    
    if (this.audioService.audioElement.src === currentUrl) {
        this.audioService.togglePause();
    } else {
        this.audioService.playUrl(currentUrl);
    }
  }

  playSpecificSong(song: Song) {
    const index = this.playlist().findIndex(s => s.id === song.id);
    if (index !== -1) {
        this.currentSongIndex.set(index);
        this.audioService.playUrl(song.url);
        setTimeout(() => this.closeMenu(), 200);
    }
  }

  prevSong() {
    if (this.playlist().length === 0) return;
    
    // If more than 3 seconds in, restart song
    if (this.currentTime() > 3) {
        this.audioService.seek(0);
        return;
    }

    let newIndex = this.currentSongIndex() - 1;
    if (newIndex < 0) newIndex = this.playlist().length - 1;
    this.currentSongIndex.set(newIndex);
    this.audioService.playUrl(this.currentSong().url);
  }

  nextSong(isAuto = false) {
    if (this.playlist().length === 0) return;
    
    // SHUFFLE LOGIC
    if (this.shuffleMode()) {
        let newIndex = Math.floor(Math.random() * this.playlist().length);
        // Try to avoid repeating the same song if playlist > 1
        if (this.playlist().length > 1 && newIndex === this.currentSongIndex()) {
            newIndex = (newIndex + 1) % this.playlist().length;
        }
        this.currentSongIndex.set(newIndex);
        this.audioService.playUrl(this.currentSong().url);
        return;
    }

    // NORMAL LOGIC
    let newIndex = this.currentSongIndex() + 1;
    
    // Check for end of playlist
    if (newIndex >= this.playlist().length) {
        if (this.repeatMode() === 'all' || (this.repeatMode() === 'one' && !isAuto)) {
            newIndex = 0; // Loop back
        } else {
            // Stop playback if repeat is OFF and it was auto-next
            if (isAuto) {
                this.audioService.pause();
                return;
            } else {
                newIndex = 0; // Manual next wraps around usually, or stops? Let's wrap.
            }
        }
    }
    
    this.currentSongIndex.set(newIndex);
    this.audioService.playUrl(this.currentSong().url);
  }

  toggleRepeat() {
      const modes: ('off' | 'all' | 'one')[] = ['off', 'all', 'one'];
      const current = this.repeatMode();
      const next = modes[(modes.indexOf(current) + 1) % modes.length];
      this.repeatMode.set(next);
      localStorage.setItem('music-gu-repeat-mode', next);
  }

  toggleShuffle() {
      const newVal = !this.shuffleMode();
      this.shuffleMode.set(newVal);
      localStorage.setItem('music-gu-shuffle', String(newVal));
  }

  // --- PLAYLIST METHODS ---
  openLibrary() {
      this.showMenu.set(false);
      this.isMiniView.set(true);
      setTimeout(() => {
          if (this.songList) {
              this.songList.viewMode.set('queue');
          }
      }, 50);
  }

  openPlaylists() {
      this.showMenu.set(false);
      this.isMiniView.set(true);
      setTimeout(() => {
          if (this.songList) {
              this.songList.viewMode.set('playlists');
          }
      }, 50);
  }

  aiSystemMessage = signal<string | null>(null);
  aiQuotaExceeded = false;

  async aiSmartRefresh() {
      this.isScanning.set(true);
      this.aiSystemMessage.set("Sistemi AI po ndërhyn: Po fshij plotësisht këngët e vjetra nga memoria për të shmangur konfliktet...");
      
      try {
          await this.storageService.clearLibrary();
          this.playlist.set([]);
          this.currentSongIndex.set(0);
          this.audioService.clear();
          
          // Simulate AI processing time
          await new Promise(r => setTimeout(r, 1500));
          
          this.aiSystemMessage.set("Memoria u pastrua me sukses! Të lutem zgjidh dosjen me këngët e reja për t'i ngarkuar.");
          
          // Trigger folder selection
          const folderInput = document.getElementById('hidden-folder-input') as HTMLInputElement;
          if (folderInput) folderInput.click();
          
      } catch (e) {
          this.aiSystemMessage.set("Gabim gjatë pastrimit të memories.");
      } finally {
          this.isScanning.set(false);
      }
  }

  async enrichBatch(songs: Song[]) {
      // Background process to ensure metadata is up to date
      const BATCH_SIZE = 3;
      for (let i = 0; i < songs.length; i += BATCH_SIZE) {
          const batch = songs.slice(i, i + BATCH_SIZE);
          await Promise.all(batch.map(song => {
              if (!song.isEnriched) return this.enrichSongMetadata(song);
              return Promise.resolve();
          }));
          await new Promise(resolve => setTimeout(resolve, 50)); 
      }
  }

  async clearLibrary() {
      // CLEAR LOGIC: Wipe storage completely so old songs don't come back on refresh
      if (confirm('Fshi të gjitha këngët nga libraria? (Kjo do të zbrazë memorien e aplikacionit)')) {
          try {
              // Clear IndexedDB Storage
              await this.storageService.clearLibrary();
              
              // Reset State
              this.playlist.set([]);
              this.currentSongIndex.set(0);
              
              // Reset Audio
              this.audioService.clear();
              
              // Reset UI
              this.geminiResponse.set(null);
              
          } catch (err) {
              console.error("Failed to clear library:", err);
          }
      }
  }

  closeMenu() {
      this.showMenu.set(false);
      this.menuView.set('main'); // Reset to main menu
  }

  openTagEditor() {
      this.showMenu.set(false);
      this.showTagEditor.set(true);
  }

  exitApp() {
      if (confirm('Jeni të sigurtë që doni të mbëllni aplikacionin?')) {
          this.audioService.pause();
          window.close();
          // Fallback if window.close doesn't work due to browser security policies
          document.body.innerHTML = `
              <div style="display:flex; justify-content:center; align-items:center; height:100vh; background:black; color:white; font-family:sans-serif; flex-direction:column;">
                  <h1 style="color:#F4092C; margin-bottom:10px;">APP MBYLLUR</h1>
                  <p style="color:#aaa;">Mund ta mbyllni këtë dritare të shfletuesit tani.</p>
              </div>`;
      }
  }

  closeTagEditor() {
      this.showTagEditor.set(false);
      this.runRenameFlag.set(false);
  }

  // --- VISUALIZER SETTINGS ---
  updateBarCount(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.barCount.set(val));
  }

  updateBarSpeed(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.barSpeed.set(val));
  }

  updatePeakSpeed(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.peakSpeed.set(val));
  }

  updateColorMode(event: Event) {
      const val = (event.target as HTMLSelectElement).value;
      this.updateAllVisualizers(v => v.colorMode.set(val as any));
  }

  updateCustomColor(index: number, event: Event) {
      const val = (event.target as HTMLInputElement).value;
      this.updateAllVisualizers(v => {
          const current = [...v.customColors()];
          current[index] = val;
          v.customColors.set(current);
      });
  }

  updateBarGap(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.barGapParam.set(val));
  }

  updatePeakHoldTime(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.peakHoldTimeParam.set(val));
  }

  updatePeakGravity(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.peakGravityParam.set(val));
  }

  togglePeaks() {
      this.updateAllVisualizers(v => v.showPeaks.set(!v.showPeaks()));
  }

  toggleParticles() {
      this.updateAllVisualizers(v => v.showParticles.set(!v.showParticles()));
  }

  updateFftSize(event: Event) {
      const val = Number((event.target as HTMLSelectElement).value);
      this.updateAllVisualizers(v => v.fftSizeParam.set(val));
  }

  updateMinDb(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.minDbParam.set(val));
  }

  updateMaxDb(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.maxDbParam.set(val));
  }

  updateSmoothing(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.updateAllVisualizers(v => v.smoothingTimeConstantParam.set(val));
  }

  async generateVisualizerReport() {
      if (!this.visualizer) return;
      
      const v = this.visualizer;
      const report = `MUSIC-GU Player - AI Visualization Technical Report
=========================================================
Data e Gjenerimit: ${new Date().toLocaleString()}

I. ARKITEKTURA DHE STRUKTURA E KOMPONENTËVE
---------------------------------------------------------
1. VisualizationView (VisualizerComponent):
   - Është komponenti frontend përgjegjës për vizatimin e grafikës 2D (Canvas API).
   - Menaxhon Loop-in e Animacionit (requestAnimationFrame) në sinkron të plotë me frekuencën e pajisjes (zakonisht 60 FPS).
   - Reagon në kohë reale ndaj ndryshimeve të madhësisë së dritares nëpërmjet ResizeObserver për vizatim "pixel-perfect" duke përdorur window.devicePixelRatio.

2. SettingsVisualization (UI e Konfigurimit në dritaren anësore):
   - Ofron një ndërfaqe të pasur (sliders, selects, color pickers) të lidhura reaktivisht me VisualizerComponent nëpërmjet "Angular Signals".
   - Të gjitha ndryshimet e parametrave ruhen në mënyrë persistente në "localStorage" (vazhdojnë të aplikohen edhe pas refresh-it).
   - Komunikimi realizohet nëpërmjet "Signals" asinkron nga app.component te child components.

II. IMPLEMENTIMI DHE AKSESI NDAJ EFEKTIT TË AUDIOS
---------------------------------------------------------
1. AudioService & Web Audio API:
   - Përdoret një "AudioContext" i dedikuar i cili rrethon (wraps) <audio> elementin HTML5 me një "MediaElementAudioSourceNode".
   - Një nyje analizuesi ("AnalyserNode") injektohet në zinxhirin e primitivave të audios para kalimit te "DestinationNode" (Altoparlanti).

2. Parametrat Globalë të Audio Analizës:
   - FFT Size (Fast Fourier Transform Size): ${v.fftSizeParam()} bins 
     (Përcakton saktësinë/rezolucionin e frekuencave që lexohen - vlera më e lartë jep detaje, por është më e ngadaltë).
   - Sensitiviteti (Min/Max dB): Nga ${v.minDbParam()} dB deri në ${v.maxDbParam()} dB
     (Filtri për zhurmat statike në nivelin e ulët të zërit dhe pjekurinë e limiteve).
   - Audio Smoothing: ${v.smoothingTimeConstantParam()}
     (Zbut transicionet e shfaqjes së valëve për të shmangur flikerimin e tepruar (jitter)).

III. SISTEMI I FIZIKËS DHE PARAMETRAT VIZUALË:
---------------------------------------------------------
1. Bar Configuration (Rrjeta e Valëve/Frequencies)
   - Numri i shiritave (Bar Count): ${v.barCount()} shirita ekualizimi (merren si samples të kampionuara nga bufferi linear/logaritmik i frekuencave).
   - Shpejtësia e rënies (Bar Smoothing): ${v.barSpeed()}% 
   - Hapësira mes shiritave (Bar Gap/Space): ${v.barGapParam()} piksela (shton dimension vizual thellësie).

2. Kërcimet dhe Fizika (Peak & Gravity)
   - Aktivizuar: ${v.showPeaks() ? 'Po' : 'Jo'}
   - Koha e pezullimit ngrirës në momentin e goditjes Audio-Beat (Peak Hold Time): ${v.peakHoldTimeParam()} korniza (frames).
   - Forca e gravitetit (Shpejtësia e rënies së majave / Gravity Force): ${v.peakGravityParam()}%
   - Shkëndijat vizuale të Beats (Particles): ${v.showParticles() ? 'Po' : 'Jo'}

3. Algoritmet e Ngjyrave (Color Scheme Engine): '${v.colorMode().toUpperCase()}'
   - Engine i vizualizimit përpunon thellësinë e ngjyrës në bazë të lartësisë apo intensitetit (relative me maksimumin).
   - Ngjyrat e zgjedhura për vizualizimin Custom Tiers:
     Lvl 1: ${v.customColors()[0] || '#N/A'}
     Lvl 2: ${v.customColors()[1] || '#N/A'}
     Lvl 3: ${v.customColors()[2] || '#N/A'}
     Lvl 4: ${v.customColors()[3] || '#N/A'}
     Lvl 5: ${v.customColors()[4] || '#N/A'}
   - Ne Mode Default përdoret CanvasGradient global. Në Mode 'Custom' llogaritet gjendja e ndarjeve p.sh. për 5 nivele (Level 1 deri ne Level 5).

IV. PERFORMANCE DHE OPTIMIZIMI
---------------------------------------------------------
- Logjika e leximit të audios përdor 'Uint8Array' për performancë të lartë në kornizë (per-frame).
- 'requestAnimationFrame' thirret për të ndjekur shkallën e rifreskimit të ekranit të pajisjes (browser optimization).
- Visualizer pastron ngjarjet (cleanup events) kur mbyllet faqja ose komponenti.

FUNDI I RAPORTIT - MUSIC-GU AI ENGINE.`;

      // Krijo dhe shkarko report.txt
      const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'MUSIC_GU_Visualizer_Architecture_Report.txt';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
  }

  updateVolume(event: Event) {
      const val = Number((event.target as HTMLInputElement).value);
      this.audioService.setVolume(val);
  }

  // --- BACKGROUND HANDLING ---
  setTheme(mode: 'dark' | 'light') {
      this.backgroundMode.set(mode);
      this.customBackgroundImage.set(null);
      localStorage.setItem('music-gu-bg-mode', mode);
      localStorage.removeItem('music-gu-bg-image');
  }

  setMusicGuTheme() {
      this.customBackgroundImage.set(this.MUSIC_GU_BG);
      this.backgroundMode.set('image');
      localStorage.setItem('music-gu-bg-mode', 'image');
      localStorage.setItem('music-gu-bg-image', this.MUSIC_GU_BG);
  }

  onBackgroundImageSelected(event: Event) {
      const input = event.target as HTMLInputElement;
      if (input.files && input.files[0]) {
          const file = input.files[0];
          const reader = new FileReader();
          reader.onload = (e) => {
              const result = e.target?.result as string;
              this.customBackgroundImage.set(result);
              this.backgroundMode.set('image');
              
              localStorage.setItem('music-gu-bg-mode', 'image');
              try {
                  localStorage.setItem('music-gu-bg-image', result);
              } catch (err) {
                  console.warn("Image too large to save to localStorage");
              }
          };
          reader.readAsDataURL(file);
      }
  }

  // --- FILE HANDLING WITH METADATA ---
  loadPlaylist(songs: Song[]) {
      this.playlist.set(songs);
      if (songs.length > 0) {
          this.currentSongIndex.set(0);
          this.audioService.playUrl(this.currentSong().url);
          this.closeMenu();
      }
  }

  async handleFilesAdded(fileList: FileList) {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      this.aiSystemMessage.set("🤖 AI: Po fshij këngët e vjetra dhe po përgatis " + files.length + " këngë të reja...");
      
      try {
          await this.storageService.clearLibrary();
          this.playlist.set([]);
          this.audioService.clear();
      } catch (e) {
          console.error("Failed to clear library before adding new files", e);
      }

      const newSongs: Song[] = [];
      const startId = Date.now();
      
      // 1. IMMEDIATE LOAD: Create basic song objects first
      files.forEach((file, index) => {
          // FILTER: Only allow audio files
          if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|wav|ogg|m4a|flac|aac|amr|wma|mid|midi|aiff|alac)$/i)) {
              return;
          }

          // FOLDER LOGIC: Get immediate parent folder
          let folder = 'Root';
          const path = (file as any).webkitRelativePath || '';
          if (path) {
              const parts = path.split('/');
              if (parts.length > 1) {
                  folder = parts[parts.length - 2]; // Parent folder
              }
          }

          let title = file.name.substring(0, file.name.lastIndexOf('.'));

          let artist = "Unknown Artist";
          const extension = file.name.split('.').pop()?.toUpperCase() || 'MP3';
          
          if (title.includes('-')) {
              const parts = title.split('-');
              if (parts.length >= 2) {
                  artist = parts[0].trim();
                  title = parts.slice(1).join('-').trim();
              }
          }

          const songObj: Song = {
              id: (startId + index).toString(),
              title: title,
              artist: artist,
              album: "Unknown Album",
              year: "",
              genre: "",
              duration: "--:--",
              url: URL.createObjectURL(file),
              coverUrl: this.DEFAULT_COVER_ART,
              fileType: extension,
              folder: folder,
              fullPath: path, // Store full path for categorization
              fileSize: file.size,
              sampleRate: 0,
              bitrate: 0,
              isEnriched: false
          };
          
          newSongs.push(songObj);

          // 2. PERSIST: Save to IndexedDB immediately
          this.storageService.saveSong(songObj, file).catch(err => console.error("Save failed", err));
      });

      if (newSongs.length === 0) return;

      // Update UI immediately with basic info
      this.playlist.update(current => [...current, ...newSongs]);
      
      // If playlist was empty before, start playing the first new song
      if (this.playlist().length === newSongs.length) {
          this.currentSongIndex.set(0);
          this.audioService.playUrl(this.currentSong().url); 
      }

      // 3. BACKGROUND SCAN: Process metadata in PARALLEL batches
      const BATCH_SIZE = 3; // Increased to 3 for faster loading
      for (let i = 0; i < newSongs.length; i += BATCH_SIZE) {
          const batch = newSongs.slice(i, i + BATCH_SIZE);
          await Promise.all(batch.map(song => this.processSongMetadata(song, files)));
          // Small yield to keep UI responsive
          await new Promise(resolve => setTimeout(resolve, 20)); 
      }
      
      this.aiSystemMessage.set("🤖 AI: Këngët e reja u ngarkuan me sukses dhe u skanuan!");
      setTimeout(() => this.aiSystemMessage.set(null), 5000);
  }



  private processSongMetadata(song: Song, allFiles: File[]): Promise<void> {
      return new Promise(async (resolve) => {
          const originalFile = allFiles.find(f => f.name.includes(song.title) || f.size === song.fileSize);
          
          if (!originalFile) {
              resolve();
              return;
          }

          try {
              const metadata = await extractAudioMetadata(originalFile, song.url);
              
              this.playlist.update(current => {
                  const idx = current.findIndex(s => s.id === song.id);
                  if (idx !== -1) {
                      const updatedList = [...current];
                      const existing = updatedList[idx];
                      updatedList[idx] = { 
                          ...existing,
                          bitrate: metadata.bitrate || existing.bitrate,
                          sampleRate: metadata.sampleRate || existing.sampleRate,
                          artist: metadata.artist || existing.artist,
                          title: metadata.title || existing.title,
                          album: metadata.album || existing.album,
                          year: metadata.year || existing.year,
                          genre: metadata.genre || existing.genre,
                          coverUrl: metadata.coverUrl || existing.coverUrl,
                          duration: (metadata.duration && existing.duration === '--:--') ? this.formatTime(metadata.duration) : existing.duration,
                          isEnriched: true
                      };
                      return updatedList;
                  }
                  return current;
              });

              const updatedSong = this.playlist().find(s => s.id === song.id);
              if (updatedSong) {
                  this.storageService.saveSong(updatedSong, originalFile).catch(e => console.error(e));
              }
          } catch (e) {
              console.warn("Metadata process failed", e);
          } finally {
              resolve();
          }
      });
  }

  getNextSongName(): string {
    if (this.playlist().length === 0) return "Add songs...";
    let nextIndex = this.currentSongIndex() + 1;
    if (nextIndex >= this.playlist().length) nextIndex = 0;
    const next = this.playlist()[nextIndex];
    return `${next.artist} - ${next.title}`.toLowerCase();
  }

  getMarqueeText(): string {
    if (this.playlist().length === 0) return "Music Player . Ready";
    
    // Display filename/title as requested
    const s = this.currentSong();
    return `${s.title} . NEXT . ${this.getNextSongName()}`;
  }

  getTrackIndex(): number {
    return this.playlist().length > 0 ? this.currentSongIndex() + 1 : 0;
  }



  async fetchMetadataWithAI(file: Blob, fileName: string): Promise<Partial<Song>> {
      if (this.aiQuotaExceeded) return {};
      
      try {
          const ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
          const mimeType = file.type || 'audio/mp3';
          const slice = file.size > 2 * 1024 * 1024 ? file.slice(0, 2 * 1024 * 1024, mimeType) : file;
          const reader = new FileReader();
          const base64Audio = await new Promise<string>((resolve) => {
              reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
              reader.readAsDataURL(slice);
          });

          const prompt = `
          Ti je një ekspert muzike dhe arkivist i nivelit të lartë. Analizo këtë audio (emri i skedarit: ${fileName}).
          PËRDOR KËRKIMIN ONLINE (Google Search) thellësisht në portalet Last.fm dhe Discogs për të gjetur metadatat e sakta.
          1. Dëgjo audion për të kuptuar nëse është versioni Origjinal, Remix, apo Live.
          2. Gjej vitin e saktë të publikimit (të këtij versioni specifik).
          3. Përcakto nëse është Single apo Album.
          
          Kthe VETËM një JSON:
          {
              "title": "Titulli (përfshi info nëse është Remix/Live)",
              "artist": "Artisti",
              "album": "Albumi ose Single",
              "year": "Viti",
              "genre": "Zhanri"
          }`;

          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: [
                  { inlineData: { data: base64Audio, mimeType } },
                  prompt
              ],
              config: {
                  tools: [{ googleSearch: {} }]
              }
          });

          let text = response.text || '';
          text = text.replace(/```json/g, '').replace(/```/g, '').trim();
          return JSON.parse(text);
      } catch (e: any) {
          if (e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('quota')) {
              this.aiQuotaExceeded = true;
              this.aiSystemMessage.set("🤖 AI: Kufiri i kërkesave u tejkalua (Quota Exceeded). Ju lutem prisni pak kohë përpara se të përdorni AI përsëri.");
              console.warn("AI Metadata fallback skipped due to Quota Exceeded (429).");
          } else {
              console.warn("AI Metadata fallback failed:", e?.message || "Unknown error");
          }
          return {};
      }
  }

  async enrichSongMetadata(song: Song) {
      if (!song.url) return;
      try {
          // Fetch the full file to ensure accurate decoding
          const response = await fetch(song.url);
          const blob = await response.blob();
          
          // Use music-metadata-browser for accurate technical data
          const metadata = await extractAudioMetadata(blob, song.url);
          
          // AI Fallback if essential data is missing
          if (!metadata.artist || metadata.artist === 'Unknown Artist' || !metadata.title || !metadata.year || !metadata.genre) {
              this.aiSystemMessage.set(`🤖 AI: Po analizoj thellësisht audion për "${song.title}"...`);
              const aiData = await this.fetchMetadataWithAI(blob, song.title);
              if (aiData.title) metadata.title = aiData.title;
              if (aiData.artist) metadata.artist = aiData.artist;
              if (aiData.album) metadata.album = aiData.album;
              if (aiData.year) metadata.year = aiData.year;
              if (aiData.genre) metadata.genre = aiData.genre;
              
              // Also try to fetch cover art if we have artist and album now
              if (!metadata.coverUrl && metadata.artist && metadata.title) {
                  // We can reuse the iTunes search logic here or just leave it for the Tag Editor
                  // For now, we'll let the Tag Editor handle cover art if it's completely missing
              }
              this.aiSystemMessage.set(null);
          }
          
          // Update Playlist State
          this.playlist.update(current => {
              const idx = current.findIndex(s => s.id === song.id);
              if (idx !== -1) {
                  const updated = [...current];
                  updated[idx] = { 
                      ...updated[idx], 
                      sampleRate: metadata.sampleRate || updated[idx].sampleRate, 
                      bitrate: metadata.bitrate || updated[idx].bitrate,
                      artist: metadata.artist || updated[idx].artist,
                      title: metadata.title || updated[idx].title,
                      album: metadata.album || updated[idx].album,
                      year: metadata.year || updated[idx].year,
                      genre: metadata.genre || updated[idx].genre,
                      coverUrl: metadata.coverUrl || updated[idx].coverUrl,
                      // Only update duration if it was missing or generic
                      duration: (metadata.duration && updated[idx].duration === '--:--') ? this.formatTime(metadata.duration) : updated[idx].duration,
                      isEnriched: true
                  };
                  return updated;
              }
              return current;
          });
          
          // Update Storage
          this.storageService.saveSong({ 
              ...song, 
              sampleRate: metadata.sampleRate || song.sampleRate, 
              bitrate: metadata.bitrate || song.bitrate,
              artist: metadata.artist || song.artist,
              title: metadata.title || song.title,
              album: metadata.album || song.album,
              year: metadata.year || song.year,
              genre: metadata.genre || song.genre,
              coverUrl: metadata.coverUrl || song.coverUrl,
              duration: (metadata.duration && song.duration === '--:--') ? this.formatTime(metadata.duration) : song.duration,
              isEnriched: true
          }, blob);
          
      } catch (e) {
          console.warn("Deep analysis failed", e);
      }
  }

  getSampleRate(): string {
      const s = this.currentSong();
      
      // STRICT: Only show parsed sample rate. 
      // Do NOT fallback to AudioContext output rate (which is usually 48000 or 44100 regardless of file).
      
      if (!s.isEnriched && s.id !== '0' && s.url) {
          return '...';
      }

      if (s.sampleRate && s.sampleRate > 0) {
          // Format: 44100 -> 44.1, 48000 -> 48
          return Number((s.sampleRate / 1000).toFixed(1)).toString();
      }
      
      return 'N/A';
  }

  getBitrate(): string {
    const s = this.currentSong();
    
    if (!s.isEnriched && s.id !== '0' && s.url) {
        return '...';
    }

    // 1. Prefer Real Parsed Bitrate
    if (s.bitrate) return s.bitrate.toString();

    // 2. Avoid manual calculation as it's often inaccurate ("fake")
    // We rely solely on the enriched metadata now.
    
    return 'N/A'; 
  }

  onSeek(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.audioService.seek(Number(val));
  }

  formatTime(seconds: number): string {
    if (!seconds || isNaN(seconds)) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  updateSongDetails(updatedSong: Song) {
      this.playlist.update(currentSongs => {
        const index = currentSongs.findIndex(s => s.id === updatedSong.id);
        if (index === -1) return currentSongs;

        const newSongs = [...currentSongs];
        newSongs[index] = { 
            ...newSongs[index], 
            ...updatedSong,
            url: newSongs[index].url,
            duration: newSongs[index].duration,
            fileType: newSongs[index].fileType
        };
        return newSongs;
      });
      
      const songToSave = this.playlist().find(s => s.id === updatedSong.id);
      if (songToSave) {
          // Update the metadata directly in IndexedDB and get the new Blob back
          this.storageService.updateSongMetadata(songToSave)
            .then(newBlob => {
                const newUrl = URL.createObjectURL(newBlob);
                
                // Update the memory map to use the new blob URL
                this.playlist.update(songs => {
                     const idx = songs.findIndex(s => s.id === updatedSong.id);
                     if (idx !== -1) {
                         const copy = [...songs];
                         copy[idx] = { ...copy[idx], url: newUrl };
                         // Play new URL if we're playing this song currently? Optional, but good for persistence testing
                         return copy;
                     }
                     return songs;
                });
            })
            .catch(e => console.error("Failed to save updated tags", e));
      }

      this.showTagEditor.set(false);
  }

  async handlePlaybackErrorWithAI(errorMsg: string, song: Song) {
      this.aiSystemMessage.set(`🤖 AI: Po analizoj problemin me këngën "${song.title}"...`);
      try {
          const ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
          const prompt = `
          Ti je Asistenti AI i MUSIC-GU Player. Kënga me format "${song.fileType}" dështoi të luhet në shfletues me gabimin: "${errorMsg}".
          Shpjego shkurt në shqip pse ndodh kjo. Përmend që HTML5 Audio nuk mbështet natyralisht formate si WMA, MIDI, AMR, ALAC, ose AIFF në të gjithë shfletuesit.
          Jepi përdoruesit një këshillë të shkurtër (psh. ta konvertojë në MP3).
          `;
          const response = await ai.models.generateContent({ model: 'gemini-2.5-flash', contents: prompt });
          this.aiSystemMessage.set(`🤖 AI: ${response.text}`);
      } catch (e: any) {
          if (e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('quota')) {
              this.aiSystemMessage.set(`🤖 AI: Kufiri i kërkesave u tejkalua (Quota Exceeded).`);
              console.warn("Playback error AI explanation failed due to Quota Exceeded (429).");
          } else {
              console.error("Failed to get AI explanation for playback error", e);
              this.aiSystemMessage.set(`🤖 AI: Kënga nuk mund të luhet. Formati ${song.fileType} mund të mos mbështetet nga shfletuesi juaj.`);
          }
      }
  }

  async getSongInsights() {
      const song = this.currentSong();
      if (!song || song.id === '0' || !song.url) return;

      this.isLoadingGemini.set(true);
      
      try {
          const ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
          
          // Fetch the audio file to send to Gemini
          const response = await fetch(song.url);
          const blob = await response.blob();
          const mimeType = blob.type || 'audio/mp3';
          
          // Limit size to 2MB for analysis to prevent 500 XHR errors
          const slice = blob.size > 2 * 1024 * 1024 ? blob.slice(0, 2 * 1024 * 1024, mimeType) : blob;
          
          const reader = new FileReader();
          const base64Audio = await new Promise<string>((resolve) => {
              reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
              reader.readAsDataURL(slice);
          });

          const prompt = `
          Ti je një ekspert muzike dhe analist audio. Analizo këtë këngë ("${song.title}" nga "${song.artist}").
          Të lutem ofro një analizë të thellë duke përfshirë:
          1. Strukturën muzikore (ritmi, instrumentet kryesore)
          2. Ndjesinë (Mood) dhe atmosferën
          3. Ndikimet e mundshme (Influences) dhe zhanrin e detajuar
          
          Përgjigju VETËM në gjuhën Shqipe, duke përdorur pika (bullet points) dhe tekst të qartë për ta bërë të lexueshme.
          `;

          const aiResponse = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: [
                  { inlineData: { data: base64Audio, mimeType } },
                  prompt
              ],
              config: {
                  tools: [{ googleSearch: {} }]
              }
          });

          this.geminiResponse.set(aiResponse.text || "Nuk munda të nxjerr informacione për këtë këngë.");
      } catch (e: any) {
          if (e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('quota')) {
              this.geminiResponse.set("Kufiri i kërkesave u tejkalua (Quota Exceeded). Ju lutem prisni pak kohë përpara se të përdorni AI përsëri.");
              console.warn("Insights failed due to Quota Exceeded (429).");
          } else {
              console.error("Insights failed", e);
              this.geminiResponse.set("Ndodhi një gabim gjatë analizimit të këngës. Ndoshta formati nuk mbështetet nga AI.");
          }
      } finally {
          this.isLoadingGemini.set(false);
      }
  }

  updateChatInput(e: Event) {
      this.chatInput.set((e.target as HTMLInputElement).value);
  }

  async onChatFileSelected(event: Event) {
      const input = event.target as HTMLInputElement;
      if (!input.files || input.files.length === 0) return;
      const file = input.files[0];
      
      this.chatHistory.update(h => [...h, { role: 'user', text: `[Skedar i ngarkuar: ${file.name}]` }]);
      this.isLoadingGemini.set(true);
      
      try {
          const mimeType = file.type || 'audio/mp3';
          const slice = file.size > 2 * 1024 * 1024 ? file.slice(0, 2 * 1024 * 1024, mimeType) : file;
          
          const reader = new FileReader();
          reader.readAsDataURL(slice);
          reader.onload = async () => {
              const base64Data = (reader.result as string).split(',')[1];
              
              const ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
              const response = await ai.models.generateContent({
                  model: 'gemini-2.5-flash',
                  contents: [
                      {
                          inlineData: {
                              data: base64Data,
                              mimeType: mimeType
                          }
                      },
                      "Dëgjo këtë këngë dhe më trego gjithçka që di për të: zhanrin, instrumentet, ndjesinë (vibe), dhe nëse e njeh, cilën këngë është. Përgjigju VETËM në Shqip."
                  ],
                  config: {
                      tools: [{ googleSearch: {} }]
                  }
              });
              
              this.chatHistory.update(h => [...h, { role: 'ai', text: response.text || "Nuk munda ta analizoj këtë audio." }]);
              this.isLoadingGemini.set(false);
          };
      } catch (e: any) {
          if (e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('quota')) {
              this.chatHistory.update(h => [...h, { role: 'ai', text: "Kufiri i kërkesave u tejkalua (Quota Exceeded). Ju lutem prisni pak kohë." }]);
              console.warn("Chat file analysis failed due to Quota Exceeded (429).");
          } else if (e?.message?.includes('500') || e?.status === 500 || e?.message?.includes('xhr')) {
              this.chatHistory.update(h => [...h, { role: 'ai', text: "Gabim në serverin e AI (Kodi 500). Kënga mund të jetë shumë e madhe ose ka një problem rrjeti." }]);
              console.error("Chat file analysis failed with 500", e);
          } else {
              console.error(e);
              this.chatHistory.update(h => [...h, { role: 'ai', text: "Gabim gjatë ngarkimit ose analizimit të skedarit." }]);
          }
          this.isLoadingGemini.set(false);
      }
  }

  async discoverMusic() {
      this.isLoadingGemini.set(true);
      this.chatHistory.update(h => [...h, { role: 'user', text: "Më sugjero këngë të reja bazuar në shijet e mia." }]);

      try {
          const artists = [...new Set(this.playlist().map(s => s.artist).filter(a => a && a !== 'Unknown Artist'))].slice(0, 10);
          const genres = [...new Set(this.playlist().map(s => s.genre).filter(g => g && g !== 'Unknown Genre'))].slice(0, 5);
          const existingTitles = this.playlist().map(s => s.title).filter(t => t).slice(0, 20);

          const prompt = `Ti je një kurator muzike ekspert. Përdoruesi dëgjon këta artistë: ${artists.join(', ')} dhe zhanre: ${genres.join(', ')}.
          Sugjero 4 këngë të shkëlqyera që përdoruesi mund t'i pëlqejnë.
          TË LUTEM MOS sugjero këto këngë që përdoruesi i ka tashmë: ${existingTitles.join(', ')}.
          Kthe VETËM një JSON array me këtë format:
          [
              {"title": "Emri i Këngës", "artist": "Emri i Artistit", "reason": "Pse e sugjeron (1 fjali e shkurtër në Shqip)"}
          ]`;

          const ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: prompt
          });

          let text = response.text || '';
          text = text.replace(/```json/g, '').replace(/```/g, '').trim();
          const recommendations = JSON.parse(text);

          let replyText = "Këtu janë disa sugjerime për ty bazuar në historikun tënd:\n\n";
          for (const rec of recommendations) {
              // Check if already in library
              const alreadyExists = this.playlist().some(s => {
                  if (!s.title || !s.artist) return false;
                  const matchTitle = s.title.toLowerCase().includes(rec.title.toLowerCase()) || rec.title.toLowerCase().includes(s.title.toLowerCase());
                  const matchArtist = s.artist.toLowerCase().includes(rec.artist.toLowerCase()) || rec.artist.toLowerCase().includes(s.artist.toLowerCase());
                  return matchTitle && matchArtist;
              });

              if (alreadyExists) {
                  replyText += `🎵 **${rec.artist} - ${rec.title}** (E Keni në Librari ✅)\n💡 ${rec.reason}\n\n`;
              } else {
                  replyText += `🎵 **${rec.artist} - ${rec.title}**\n💡 ${rec.reason}\n\n`;
              }
          }

          this.chatHistory.update(h => [...h, { role: 'ai', text: replyText.trim() }]);

      } catch (e) {
          console.error(e);
          this.chatHistory.update(h => [...h, { role: 'ai', text: "Ndodhi një gabim gjatë kërkimit të sugjerimeve. Ndoshta lista jote e këngëve është bosh?" }]);
      } finally {
          this.isLoadingGemini.set(false);
      }
  }

  async sendChatMessage(quickPrompt?: string, displayPrompt?: string) {
      const text = quickPrompt || this.chatInput().trim();
      if (!text && !quickPrompt) return;
      
      if (!quickPrompt) {
          this.chatInput.set('');
      }

      this.chatHistory.update(h => [...h, { role: 'user', text: displayPrompt || text }]);
      this.isLoadingGemini.set(true);

      const s = this.currentSong();
      const sysState = `
      [KONTEKSTI I SISTEMIT - MUSIC-GU PLAYER]
      Kënga Aktuale: "${s.title}" nga "${s.artist}"
      Teknikat Audio: Bitrate ${this.getBitrate()} kbps, Sample Rate ${this.getSampleRate()} kHz, Formati ${s.fileType}
      1. MUSICSCAN: ${this.playlist().length} këngë, Filtri aktiv: ${this.songList ? this.songList.queueFilter() : 'N/A'}
      2. PLAYLIST: Index ${this.currentSongIndex()}, Shuffle: ${this.shuffleMode()}, Repeat: ${this.repeatMode()}
      3. BACKGROUND: Tema ${this.backgroundMode()}
      4. TAGEDITOR: ${this.showTagEditor() ? 'Hapur' : 'Mbyllur'}
      5. VISUALIZATION: ${this.visualizer ? this.visualizer.barCount() : 0} bare, Ngjyrat: ${this.visualizer ? this.visualizer.colorMode() : 'N/A'}
      
      [SHËNIME TEKNIKE PËR DIAGNOSTIKIMIN]
      - FOLDER, PHONE, SDCARD: Ky është një aplikacion Web (PWA). Për arsye sigurie të shfletuesit (Browser Security Sandbox), aplikacioni nuk mund të skanojë automatikisht memorien e brendshme të telefonit ose kartën SD pa ndërveprimin e përdoruesit (psh. duke përdorur butonin "Shto Këngë" për të zgjedhur skedarët). Butonat FOLDER/PHONE/SDCARD në UI funksionojnë vetëm si *filtra* për këngët që janë ngarkuar tashmë manualisht.
      - KBPS / KHZ: Aplikacioni përdor librarinë 'music-metadata-browser' për të lexuar header-at e skedarëve. Nëse header-i është i dëmtuar, ai llogarit bitrate-in mesatar matematikisht: (Madhësia * 8) / Kohëzgjatja. Nëse përdoruesi ende raporton probleme, mund të jetë sepse skedari ka VBR (Variable Bitrate) shumë të luhatshëm, ose shfletuesi po kufizon leximin e saktë të kohëzgjatjes (duration).
      `;

      const fullPrompt = `
      Ti je Asistenti AI i MUSIC-GU Player. Përgjigju VETËM në gjuhën Shqipe.
      Përdoruesi po komunikon me ty. Këtu është gjendja live e 5 sistemeve të aplikacionit dhe këngës aktuale:
      ${sysState}
      
      Nëse përdoruesi raporton një problem ose kërkon diagnostikim, analizo të dhënat e mësipërme. Nëse diçka duket gabim ose përdoruesi ankohet për një problem, shpjegoja problemin teknikisht bazuar në [SHËNIME TEKNIKE PËR DIAGNOSTIKIMIN] dhe thuaji përdoruesit të kopjojë këtë mesazh dhe t'ia raportojë inxhinierit në Gemini Studio.
      
      Mesazhi i përdoruesit: ${text}
      `;

      try {
          const ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: fullPrompt,
              config: {
                  tools: [{ googleSearch: {} }]
              }
          });
          this.chatHistory.update(h => [...h, { role: 'ai', text: response.text || "Nuk munda të gjeneroj përgjigje." }]);
      } catch (e: any) {
          if (e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('quota')) {
              this.chatHistory.update(h => [...h, { role: 'ai', text: "Kufiri i kërkesave u tejkalua (Quota Exceeded). Ju lutem prisni pak kohë." }]);
              console.warn("Gemini chat failed due to Quota Exceeded (429).");
          } else {
              console.error("Gemini Error:", e);
              this.chatHistory.update(h => [...h, { role: 'ai', text: "Gabim në lidhjen me AI. Kontrollo API Key." }]);
          }
      } finally {
          this.isLoadingGemini.set(false);
      }
  }

  async runAiDiagnostics(mode: 'song' | 'audio' | 'system' | 'metadata' | 'deep_diagnostic') {
    if (this.isLoadingGemini()) return;
    
    let prompt = '';
    let display = '';

    if (mode === 'song') {
        prompt = 'Jep 3 fakte interesante dhe të shkurtra për këngën aktuale.';
        display = 'Analizo këngën aktuale';
    } else if (mode === 'metadata') {
        prompt = 'Analizo zhanrin, epokën dhe ndikimet muzikore të këngës aktuale bazuar në metadata.';
        display = 'Analizo zhanrin & ndikimet';
    } else if (mode === 'audio') {
        prompt = 'Analizo cilësinë e audios (Bitrate dhe kHz) të këngës aktuale. Nëse vlerat janë të ulëta, N/A, ose të pasakta, shpjego teknikisht pse ndodh kjo (psh. Variable Bitrate, mungesë e metadatave në header të skedarit, kufizime të shfletuesit për të lexuar formatin). Trego si ndikon kjo në dëgjim.';
        display = 'Analizo cilësinë e audios (KBPS/kHz)';
    } else if (mode === 'system') {
        prompt = 'Bëj një diagnostikim të plotë të 5 sistemeve (MUSICSCAN, PLAYLIST, BACKGROUND, TAGEDITOR, VISUALIZATION) dhe raporto nëse gjithçka funksionon mirë apo ka nevojë për përditësim.';
        display = 'Diagnostiko sistemin';
    } else if (mode === 'deep_diagnostic') {
        prompt = 'Përdoruesi raporton se opsionet MUSICSCAN, PLAYLIST, RESCAN, FOLDER, PHONE, SDCARD dhe teknikat kbps/khz nuk po funksionojnë mirë. Bëj një analizë të thellë duke u bazuar te [SHËNIME TEKNIKE PËR DIAGNOSTIKIMIN] dhe shpjego pse ndodhin këto kufizime në një Web App dhe si mund të zgjidhen ose raportohen te inxhinieri.';
        display = 'Diagnostiko Problemet (Skanim i Thellë)';
    }

    this.sendChatMessage(prompt, display);
  }
}