import { Component, ElementRef, ViewChild, AfterViewInit, inject, OnDestroy, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AudioService } from '../services/audio.service';

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    alpha: number;
}

@Component({
  selector: 'app-visualizer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <canvas #canvas class="w-full h-full bg-[#050505] rounded shadow-inner block"></canvas>
  `,
  styles: [`
    :host {
        display: block;
        width: 100%;
        height: 100%;
        min-height: 50px; 
    }
  `]
})
export class VisualizerComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  
  private audioService = inject(AudioService);
  private animationFrameId: number | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  
  // Configuration Signals (Controlled by Settings)
  public barCount = signal(64); // 32 - 128
  public barSpeed = signal(50); // 1 - 100 (Slow - Fast)
  public peakSpeed = signal(50); // 1 - 100 (Slow - Fast)
  
  public showParticles = signal(true);
  public showPeaks = signal(true);
  public peakHoldTimeParam = signal(30); // 0 - 100
  public peakGravityParam = signal(50); // 1 - 100
  public barGapParam = signal(1); // 0 - 10

  // Audio Processing Parameters
  public fftSizeParam = signal<number>(2048); // 128, 256, 512, 1024, 2048, 4096, 8192
  public minDbParam = signal<number>(-90); // -120 to -60
  public maxDbParam = signal<number>(-10); // -40 to 0
  public smoothingTimeConstantParam = signal<number>(0.8); // 0.0 to 0.99

  // Color Configuration
  public colorMode = signal<'default' | 'magma' | 'ocean' | 'matrix' | 'custom'>('default');
  public customColors = signal<string[]>(['#0000FF', '#00FF00', '#FFFF00', '#FFA500', '#FF0000']); // Level 1 to 5

  // Physics State

  private barHeights: number[] = []; 
  private peaks: number[] = [];       
  private peakHoldTimes: number[] = []; 
  private peakVelocity: number[] = [];
  
  private particles: Particle[] = [];

  constructor() {
      if (typeof window !== 'undefined') {
          // Load Settings
          const savedCount = localStorage.getItem('music-gu-vis-bar-count');
          if (savedCount) this.barCount.set(Number(savedCount));

          const savedBarSpeed = localStorage.getItem('music-gu-vis-bar-speed');
          if (savedBarSpeed) this.barSpeed.set(Number(savedBarSpeed));

          const savedPeakSpeed = localStorage.getItem('music-gu-vis-peak-speed');
          if (savedPeakSpeed) this.peakSpeed.set(Number(savedPeakSpeed));
          
          const savedColorMode = localStorage.getItem('music-gu-vis-color-mode');
          if (savedColorMode) this.colorMode.set(savedColorMode as any);
          
          const savedCustomColors = localStorage.getItem('music-gu-vis-custom-colors');
          if (savedCustomColors) {
              try {
                  const loaded = JSON.parse(savedCustomColors);
                  if (Array.isArray(loaded)) {
                      // Ensure we have at least 5 elements by concatenating default colors
                      const currentColors = [...loaded];
                      while (currentColors.length < 5) {
                          currentColors.push(this.customColors()[currentColors.length] || '#FFFFFF');
                      }
                      this.customColors.set(currentColors);
                  }
              } catch (e) { console.error("Failed to load custom colors", e); }
          }

          const savedShowParticles = localStorage.getItem('music-gu-vis-show-particles');
          if (savedShowParticles !== null) this.showParticles.set(savedShowParticles === 'true');

          const savedShowPeaks = localStorage.getItem('music-gu-vis-show-peaks');
          if (savedShowPeaks !== null) this.showPeaks.set(savedShowPeaks === 'true');

          const savedPeakHold = localStorage.getItem('music-gu-vis-peak-hold');
          if (savedPeakHold) this.peakHoldTimeParam.set(Number(savedPeakHold));

          const savedPeakGravity = localStorage.getItem('music-gu-vis-peak-gravity');
          if (savedPeakGravity) this.peakGravityParam.set(Number(savedPeakGravity));

          const savedBarGap = localStorage.getItem('music-gu-vis-bar-gap');
          if (savedBarGap) this.barGapParam.set(Number(savedBarGap));

          // Audio Params
          const savedFftSize = localStorage.getItem('music-gu-vis-fft');
          if (savedFftSize) this.fftSizeParam.set(Number(savedFftSize));
          
          const savedMinDb = localStorage.getItem('music-gu-vis-min-db');
          if (savedMinDb) this.minDbParam.set(Number(savedMinDb));
          
          const savedMaxDb = localStorage.getItem('music-gu-vis-max-db');
          if (savedMaxDb) this.maxDbParam.set(Number(savedMaxDb));
          
          const savedSmoothing = localStorage.getItem('music-gu-vis-smooth');
          if (savedSmoothing) this.smoothingTimeConstantParam.set(Number(savedSmoothing));

          // Save Settings Effects
          effect(() => localStorage.setItem('music-gu-vis-bar-count', this.barCount().toString()));
          effect(() => localStorage.setItem('music-gu-vis-bar-speed', this.barSpeed().toString()));
          effect(() => localStorage.setItem('music-gu-vis-peak-speed', this.peakSpeed().toString()));
          effect(() => localStorage.setItem('music-gu-vis-color-mode', this.colorMode()));
          effect(() => localStorage.setItem('music-gu-vis-custom-colors', JSON.stringify(this.customColors())));
          effect(() => localStorage.setItem('music-gu-vis-show-particles', this.showParticles().toString()));
          effect(() => localStorage.setItem('music-gu-vis-show-peaks', this.showPeaks().toString()));
          effect(() => localStorage.setItem('music-gu-vis-peak-hold', this.peakHoldTimeParam().toString()));
          effect(() => localStorage.setItem('music-gu-vis-peak-gravity', this.peakGravityParam().toString()));
          effect(() => localStorage.setItem('music-gu-vis-bar-gap', this.barGapParam().toString()));
          
          effect(() => localStorage.setItem('music-gu-vis-fft', this.fftSizeParam().toString()));
          effect(() => localStorage.setItem('music-gu-vis-min-db', this.minDbParam().toString()));
          effect(() => localStorage.setItem('music-gu-vis-max-db', this.maxDbParam().toString()));
          effect(() => localStorage.setItem('music-gu-vis-smooth', this.smoothingTimeConstantParam().toString()));

          // Send to AudioService
          effect(() => {
              this.audioService.setAnalyserConfig({
                  fftSize: this.fftSizeParam(),
                  minDecibels: this.minDbParam(),
                  maxDecibels: this.maxDbParam(),
                  smoothingTimeConstant: this.smoothingTimeConstantParam()
              });
          });

          effect(() => {
              this.initCanvas();
          });
      }
  }

  ngAfterViewInit() {
    if (typeof window === 'undefined') return;
    if (this.canvasRef?.nativeElement) {
        this.initCanvas();
        
        this.resizeObserver = new ResizeObserver(() => {
            this.initCanvas();
        });
        this.resizeObserver.observe(this.canvasRef.nativeElement);

        this.animate();
    }
  }

  ngOnDestroy() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    if (this.resizeObserver) {
        this.resizeObserver.disconnect();
    }
  }

  private initCanvas() {
    if (typeof window === 'undefined') return;
    if (!this.canvasRef || !this.canvasRef.nativeElement) return;

    const canvas = this.canvasRef.nativeElement;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    
    if (rect.width === 0 || rect.height === 0) return;

    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    
    this.ctx = canvas.getContext('2d', { alpha: false }); 
    
    if (this.ctx) {
        this.ctx.imageSmoothingEnabled = false; 
    }
    
    if (this.barHeights.length !== this.barCount()) {
        this.barHeights = new Array(this.barCount()).fill(0);
        this.peaks = new Array(this.barCount()).fill(0);
        this.peakHoldTimes = new Array(this.barCount()).fill(0);
        this.peakVelocity = new Array(this.barCount()).fill(0);
    }
  }

  private animate() {
    if (!this.ctx || !this.canvasRef) {
        this.animationFrameId = requestAnimationFrame(() => this.animate());
        return;
    }
    
    const canvas = this.canvasRef.nativeElement;
    const w = canvas.width;
    const h = canvas.height;

    if (w === 0 || h === 0) {
        this.animationFrameId = requestAnimationFrame(() => this.animate());
        return;
    }

    // 1. Clear Screen
    this.ctx.fillStyle = '#050505'; 
    this.ctx.fillRect(0, 0, w, h);
    
    // 2. Get Audio Data
    const data = this.audioService.getFrequencyData();
    const isPlaying = this.audioService.isPlaying(); 
    
    const numCols = this.barCount();
    const paddingX = w * 0.01;
    const drawWidth = w - (paddingX * 2);
    const colWidth = drawWidth / numCols;
    const barGap = this.barGapParam(); 
    const barW = Math.max(1, colWidth - barGap);

    const useParticles = this.showParticles();
    const usePeaks = this.showPeaks();
    const holdTime = this.peakHoldTimeParam();
    const gravityPower = this.peakGravityParam() / 100; // 0.01 - 1.0

    // Speed Factors
    // barSpeed: 1 (Slow) -> 0.9 smoothing, 100 (Fast) -> 0.3 smoothing
    const smoothingFactor = 0.9 - (this.barSpeed() / 100) * 0.6;

    // 3. Render Loop
    if (this.barHeights.length !== numCols) {
         this.animationFrameId = requestAnimationFrame(() => this.animate());
         return;
    }

    // Grouping: 512 bins -> numCols
    // We only care about the first ~half of the bins usually (0-255) for music
    const binsPerCol = Math.floor(255 / numCols) || 1;

    for (let i = 0; i < numCols; i++) {
        let sum = 0;
        for (let j = 0; j < binsPerCol; j++) {
            sum += data[i * binsPerCol + j] || 0;
        }
        let rawValue = sum / binsPerCol;
        
        let targetHeight = 0;

        if (isPlaying) {
            let normalized = rawValue / 255;
            targetHeight = normalized * h;
        } 

        // --- SMOOTHING (Zbutja) ---
        this.barHeights[i] = this.barHeights[i] * smoothingFactor + targetHeight * (1 - smoothingFactor);
        
        if (this.barHeights[i] < 0) this.barHeights[i] = 0;
        if (this.barHeights[i] > h) this.barHeights[i] = h;

        const x = paddingX + (i * colWidth);

        // --- PARTICLES (Pikat e bardha) ---
        // Spawn when bar reaches peak (> 0.85)
        if (useParticles && this.barHeights[i] > this.peaks[i] && this.barHeights[i] > h * 0.85) {
            const count = Math.floor(Math.random() * 2) + 2; // 2-3 particles
            for (let p = 0; p < count; p++) {
                this.particles.push({
                    x: x + barW / 2,
                    y: h - this.barHeights[i],
                    vx: (Math.random() * 2) - 1, // random(-1, +1)
                    vy: -5,
                    alpha: 1.0
                });
            }
        }

        // --- PEAKS (Kërcimet) ---
        if (this.barHeights[i] >= this.peaks[i]) {
            this.peaks[i] = this.barHeights[i];
            this.peakHoldTimes[i] = holdTime; // use setting
            this.peakVelocity[i] = 0;
        } else {
            this.peakHoldTimes[i]--;
            if (this.peakHoldTimes[i] <= 0) {
                this.peakVelocity[i] += gravityPower; // use gravity setting
                this.peaks[i] -= this.peakVelocity[i]; // fall
            }
        }
        if (this.peaks[i] < 0) this.peaks[i] = 0;

        // --- DRAWING BARS ---
        const barH = this.barHeights[i];
        
        if (barH > 1) { 
            const y = h - barH;
            const intensity = barH / h;
            
            this.ctx.fillStyle = this.getInstrumentColor(intensity, h);
            this.ctx.fillRect(x, y, barW, barH);
        }

        // --- DRAWING PEAKS ---
        if (usePeaks && this.peaks[i] > 0) {
             const peakY = h - this.peaks[i];
             this.ctx.fillStyle = '#FFFFFF';
             this.ctx.fillRect(x, peakY, barW, 2); 
        }
    }
    
    // --- DRAWING PARTICLES ---
    if (useParticles) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            let p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.2; // gravity
            p.alpha -= 0.03; // fade out
            
            if (p.alpha <= 0) {
                this.particles.splice(i, 1);
            } else {
                this.ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
                this.ctx.fillRect(p.x, p.y, 2, 2);
            }
        }
    } else {
        this.particles = [];
    }

    this.animationFrameId = requestAnimationFrame(() => this.animate());
  }

  private getInstrumentColor(intensity: number, h: number = 0): string | CanvasGradient {
    const mode = this.colorMode();

    if (mode === 'default') {
        // Shfaq vetëm një ngjyrë sipas nivelit të lartësisë
        if (intensity < 0.25) return '#0000FF'; // E KALTËR / BLU
        if (intensity < 0.50) return '#00FF00'; // E GJELBËR
        if (intensity < 0.70) return '#FFFF00'; // E VERDHË
        if (intensity < 0.85) return '#FFA500'; // PORTOKALLI
        return '#FF0000';                       // E KUQE
    }

    if (mode === 'magma') {
        if (intensity < 0.2) return '#500000'; 
        if (intensity < 0.5) return '#FF0000'; 
        if (intensity < 0.8) return '#FF8C00'; 
        return '#FFFF00'; 
    }

    if (mode === 'ocean') {
        if (intensity < 0.2) return '#000080'; 
        if (intensity < 0.5) return '#0000FF'; 
        if (intensity < 0.8) return '#00FFFF'; 
        return '#E0FFFF'; 
    }

    if (mode === 'matrix') {
        if (intensity < 0.2) return '#003300'; 
        if (intensity < 0.5) return '#008000'; 
        if (intensity < 0.8) return '#00FF00'; 
        return '#FFFFFF'; 
    }

    if (mode === 'custom') {
        const colors = this.customColors();
        if (!colors || colors.length === 0) return '#FFFFFF';
        if (colors.length === 1) return colors[0];

        // Mënyrë dinamike për N ngjyra me radhitje lartësie.
        const segment = 1 / colors.length;
        for (let i = 0; i < colors.length; i++) {
            if (intensity < (i + 1) * segment) {
                return colors[i];
            }
        }
        return colors[colors.length - 1];
    }

    return '#FFFFFF';
  }
}