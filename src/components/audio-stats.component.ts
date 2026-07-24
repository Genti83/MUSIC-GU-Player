import { Component, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface AudioStatsData {
  bitrate: number | null;
  sampleRate: number | null;
  isAnalyzing: boolean;
}

@Component({
  selector: 'app-audio-stats',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="grid grid-cols-5 gap-1 text-center items-center">
        <!-- Bitrate -->
        <div class="text-xs font-mono" [class.animate-pulse]="isAnalyzing()" [class.text-white]="!isLightMode()" [class.text-black]="isLightMode()">
            {{ formattedBitrate() }}
        </div>

        <!-- Content Projection for Middle Columns (Type, Mode, Track) -->
        <ng-content></ng-content>

        <!-- Sample Rate -->
        <div class="text-xs font-mono" [class.text-white]="!isLightMode()" [class.text-black]="isLightMode()">
            {{ formattedSampleRate() }}
        </div>
    </div>
  `
})
export class AudioStatsComponent {
  bitrate = input<number | null>(null);
  sampleRate = input<number | null>(null);
  isAnalyzing = input<boolean>(false);
  isLightMode = input<boolean>(false);

  formattedBitrate = computed(() => {
      if (this.isAnalyzing()) return '...';
      const val = this.bitrate();
      return (val && val > 0) ? val.toString() : 'N/A';
  });

  formattedSampleRate = computed(() => {
      if (this.isAnalyzing()) return '...';
      const val = this.sampleRate();
      if (!val || val <= 0) return 'N/A';
      const khz = val / 1000;
      return khz % 1 === 0 ? khz.toString() : khz.toFixed(1);
  });
}
