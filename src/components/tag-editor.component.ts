import { Component, input, output, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Song } from './song-list.component';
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

import { ID3Writer } from 'browser-id3-writer';

@Component({
  selector: 'app-tag-editor',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="bg-[#121212] w-full h-full flex flex-col p-4 overflow-y-auto">
       <!-- Header -->
       <div class="flex justify-between items-center mb-6">
          <h2 class="text-white text-xl font-bold">Tag Editor</h2>
          <button (click)="close.emit()" class="text-gray-400 hover:text-white">
            <i class="fa-solid fa-xmark fa-xl"></i>
          </button>
       </div>

       <!-- Content -->
       <div class="flex flex-col items-center mb-6">
          <div class="w-36 h-36 mb-4 relative group cursor-pointer">
             <img [src]="formData.coverUrl" class="w-full h-full object-cover rounded shadow-lg bg-gray-800" alt="Cover">
             <div class="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded">
                <i class="fa-solid fa-pen text-white fa-lg"></i>
             </div>
          </div>
          
          <div class="w-full max-w-md mb-4 bg-[#2A2A2A] p-3 rounded-lg border border-white/10">
             <label class="text-xs text-gray-400 block mb-2 font-bold uppercase">Sistemi i Përditësimit (Metadatat)</label>
             <div class="grid grid-cols-2 lg:grid-cols-4 bg-[#121212] rounded-lg p-1 mb-3 gap-1">
                 <button (click)="aiProvider = 'gemini'" [class.bg-gradient-to-r]="aiProvider === 'gemini'" [class.from-[#9370DB]]="aiProvider === 'gemini'" [class.to-[#1E90FF]]="aiProvider === 'gemini'" [class.text-white]="aiProvider === 'gemini'" [class.text-gray-500]="aiProvider !== 'gemini'" [class.bg-[#1E1E1E]]="aiProvider !== 'gemini'" class="py-2 rounded text-xs font-bold transition-all flex flex-col items-center gap-1">
                     <i class="fa-solid fa-ear-listen fa-lg"></i>
                     Gemini
                 </button>
                 <button (click)="aiProvider = 'groq'" [class.bg-gradient-to-r]="aiProvider === 'groq'" [class.from-[#F55036]]="aiProvider === 'groq'" [class.to-[#FF8C00]]="aiProvider === 'groq'" [class.text-white]="aiProvider === 'groq'" [class.text-gray-500]="aiProvider !== 'groq'" [class.bg-[#1E1E1E]]="aiProvider !== 'groq'" class="py-2 rounded text-xs font-bold transition-all flex flex-col items-center gap-1">
                     <i class="fa-solid fa-bolt fa-lg"></i>
                     Groq
                 </button>
                 <button (click)="aiProvider = 'lastfm'" [class.bg-gradient-to-r]="aiProvider === 'lastfm'" [class.from-[#D51007]]="aiProvider === 'lastfm'" [class.to-[#FF4040]]="aiProvider === 'lastfm'" [class.text-white]="aiProvider === 'lastfm'" [class.text-gray-500]="aiProvider !== 'lastfm'" [class.bg-[#1E1E1E]]="aiProvider !== 'lastfm'" class="py-2 rounded text-xs font-bold transition-all flex flex-col items-center gap-1">
                     <i class="fa-brands fa-lastfm fa-lg"></i>
                     Last.FM
                 </button>
                 <button (click)="aiProvider = 'discogs'" [class.bg-gradient-to-r]="aiProvider === 'discogs'" [class.from-[#333333]]="aiProvider === 'discogs'" [class.to-[#555555]]="aiProvider === 'discogs'" [class.text-white]="aiProvider === 'discogs'" [class.text-gray-500]="aiProvider !== 'discogs'" [class.bg-[#1E1E1E]]="aiProvider !== 'discogs'" class="py-2 rounded text-xs font-bold transition-all flex flex-col items-center gap-1">
                     <i class="fa-solid fa-record-vinyl fa-lg"></i>
                     Discogs
                 </button>
             </div>
             
             @if (aiProvider === 'groq') {
                 <div class="mt-2 bg-[#1E1E1E] rounded p-2 border border-[#333]">
                    @if (groqApiKey && !isEditingGroqKey) {
                        <div class="flex items-center justify-between">
                            <span class="text-xs text-green-400 font-bold flex items-center gap-1">
                                <i class="fa-solid fa-circle-check"></i> API Key e ruajtur
                            </span>
                            <button (click)="isEditingGroqKey = true" class="text-[10px] text-gray-400 hover:text-white underline">Ndrysho</button>
                        </div>
                    } @else {
                        <div class="flex gap-2">
                            <input type="password" [(ngModel)]="groqApiKey" placeholder="Vendosni Groq API Key..." class="flex-1 bg-[#121212] border border-gray-600 rounded px-2 py-1 text-xs text-white outline-none focus:border-[#F55036]">
                            <button (click)="saveGroqKey()" class="bg-[#F55036] hover:bg-red-600 text-white px-2 py-1 rounded text-xs font-bold">Ruaj</button>
                        </div>
                    }
                    <p class="text-[9px] text-gray-500 mt-1">*Groq kërkon çelësin e tij personal për t'u lidhur.</p>
                 </div>
             }

             @if (aiProvider === 'lastfm') {
                 <div class="mt-2 bg-[#1E1E1E] rounded p-2 border border-[#333]">
                    @if (lastfmApiKey && !isEditingLastfmKey) {
                        <div class="flex items-center justify-between">
                            <span class="text-xs text-green-400 font-bold flex items-center gap-1">
                                <i class="fa-solid fa-circle-check"></i> API Key e ruajtur
                            </span>
                            <button (click)="isEditingLastfmKey = true" class="text-[10px] text-gray-400 hover:text-white underline">Ndrysho</button>
                        </div>
                    } @else {
                        <div class="flex gap-2">
                            <input type="password" [(ngModel)]="lastfmApiKey" placeholder="Vendosni Last.FM API Key..." class="flex-1 bg-[#121212] border border-gray-600 rounded px-2 py-1 text-xs text-white outline-none focus:border-[#FF4040]">
                            <button (click)="saveLastfmKey()" class="bg-[#D51007] hover:bg-red-600 text-white px-2 py-1 rounded text-xs font-bold">Ruaj</button>
                        </div>
                    }
                    <p class="text-[9px] text-gray-500 mt-1">*Last.FM kërkon API Key për të marrë informacione.</p>
                 </div>
             }

             @if (aiProvider === 'discogs') {
                 <div class="mt-2 bg-[#1E1E1E] rounded p-2 border border-[#333]">
                    @if (discogsToken && !isEditingDiscogsToken) {
                        <div class="flex items-center justify-between">
                            <span class="text-xs text-green-400 font-bold flex items-center gap-1">
                                <i class="fa-solid fa-circle-check"></i> Token e ruajtur
                            </span>
                            <button (click)="isEditingDiscogsToken = true" class="text-[10px] text-gray-400 hover:text-white underline">Ndrysho</button>
                        </div>
                    } @else {
                        <div class="flex gap-2">
                            <input type="password" [(ngModel)]="discogsToken" placeholder="Vendosni Discogs PAT..." class="flex-1 bg-[#121212] border border-gray-600 rounded px-2 py-1 text-xs text-white outline-none focus:border-[#555555]">
                            <button (click)="saveDiscogsToken()" class="bg-[#333333] hover:bg-gray-600 text-white px-2 py-1 rounded text-xs font-bold">Ruaj</button>
                        </div>
                    }
                    <p class="text-[9px] text-gray-500 mt-1">*Discogs kërkon Personal Access Token nga profili Developer.</p>
                 </div>
             }
          </div>

          <div class="flex gap-2 w-full max-w-md">
             <button (click)="autoTagWithAI()" [disabled]="isLoadingAI || (aiProvider === 'groq' && !groqApiKey) || (aiProvider === 'lastfm' && !lastfmApiKey) || (aiProvider === 'discogs' && !discogsToken)" class="flex-[2] hover:opacity-80 text-white py-2 rounded text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2" [class.bg-[#9370DB]]="aiProvider === 'gemini'" [class.bg-[#F55036]]="aiProvider === 'groq'" [class.bg-[#D51007]]="aiProvider === 'lastfm'" [class.bg-[#333333]]="aiProvider === 'discogs'">
                 <i class="fa-solid" [class.fa-sparkles]="!isLoadingAI" [class.fa-circle-notch]="isLoadingAI" [class.fa-spin]="isLoadingAI"></i> 
                 {{ isLoadingAI ? 'Duke procesuar...' : 'Gjej Metadatat (' + (aiProvider === 'gemini' ? 'Gemini' : aiProvider === 'groq' ? 'Groq' : aiProvider === 'lastfm' ? 'Last.FM' : 'Discogs') + ')' }}
             </button>
             <button (click)="saveChanges()" class="flex-1 bg-[#1DB954] hover:bg-green-600 text-white py-2 rounded text-sm font-medium transition-colors flex items-center justify-center gap-2" title="Ruaj ndryshimet në arkiv">
               <i class="fa-solid fa-floppy-disk"></i> Ruaj
             </button>
          </div>
          
          <!-- AI RENAME BUTTON -->
          <div class="flex gap-2 w-full max-w-md mt-2">
             <button (click)="applyAiRename()" class="w-full bg-[#FF1493] hover:bg-pink-600 text-white py-2 rounded text-sm font-medium transition-colors flex items-center justify-center gap-2" title="Riemërto këngën në formatin standard Artist - Title">
                 <i class="fa-solid fa-file-signature"></i> Apliko AI RENAME (Artist - Title)
             </button>
          </div>
       </div>

       <!-- Fields -->
       <div class="w-full max-w-md mx-auto space-y-3">
          <div class="bg-[#424242] rounded px-3 py-2 border border-transparent focus-within:border-[#1DB954] transition-colors">
             <label class="text-xs text-gray-400 block">Title</label>
             <input [(ngModel)]="formData.title" class="w-full bg-transparent text-white placeholder-gray-500 outline-none text-sm font-bold" placeholder="Song Title">
          </div>
          <div class="bg-[#424242] rounded px-3 py-2 border border-transparent focus-within:border-[#1DB954] transition-colors">
             <label class="text-xs text-gray-400 block">Artist</label>
             <input [(ngModel)]="formData.artist" class="w-full bg-transparent text-white placeholder-gray-500 outline-none text-sm" placeholder="Artist Name">
          </div>
          <div class="bg-[#424242] rounded px-3 py-2 border border-transparent focus-within:border-[#1DB954] transition-colors">
             <label class="text-xs text-gray-400 block">Album</label>
             <input [(ngModel)]="formData.album" class="w-full bg-transparent text-white placeholder-gray-500 outline-none text-sm" placeholder="Album Name">
          </div>
          
          <div class="flex gap-3">
             <div class="bg-[#424242] rounded px-3 py-2 flex-1 border border-transparent focus-within:border-[#1DB954] transition-colors">
                <label class="text-xs text-gray-400 block">Year</label>
                <input [(ngModel)]="formData.year" class="w-full bg-transparent text-white placeholder-gray-500 outline-none text-sm" placeholder="Year">
             </div>
             <div class="bg-[#424242] rounded px-3 py-2 flex-1 border border-transparent focus-within:border-[#1DB954] transition-colors">
                <label class="text-xs text-gray-400 block">Genre</label>
                <input [(ngModel)]="formData.genre" class="w-full bg-transparent text-white placeholder-gray-500 outline-none text-sm" placeholder="Genre">
             </div>
          </div>
          
          <div class="flex gap-3">
             <div class="bg-[#424242] rounded px-3 py-2 flex-1 border border-transparent focus-within:border-[#1DB954] transition-colors">
                <label class="text-xs text-gray-400 block">Bitrate (kbps)</label>
                <input type="number" [(ngModel)]="formData.bitrate" class="w-full bg-transparent text-white placeholder-gray-500 outline-none text-sm" placeholder="e.g. 320">
             </div>
             <div class="bg-[#424242] rounded px-3 py-2 flex-1 border border-transparent focus-within:border-[#1DB954] transition-colors">
                <label class="text-xs text-gray-400 block">Sample Rate (Hz)</label>
                <input type="number" [(ngModel)]="formData.sampleRate" class="w-full bg-transparent text-white placeholder-gray-500 outline-none text-sm" placeholder="e.g. 44100">
             </div>
          </div>
       </div>
       
       <!-- Online Fetch Section -->
       <div class="w-full max-w-md mx-auto mt-6">
           <div class="flex justify-between items-center mb-2">
               <h3 class="text-white font-bold text-sm">Online Search</h3>
               <button (click)="searchOnline()" [disabled]="isSearching" class="bg-[#1E90FF] hover:bg-blue-600 text-white px-3 py-1 rounded text-xs font-bold transition-colors disabled:opacity-50">
                   {{ isSearching ? 'Searching...' : 'Auto-Fetch Art' }}
               </button>
           </div>
           
           @if (searchResults.length > 0) {
               <div class="grid grid-cols-3 gap-2 bg-[#222] p-2 rounded max-h-60 overflow-y-auto custom-scrollbar">
                   @for (result of searchResults; track $index) {
                       <div (click)="selectArt(result.url)" class="cursor-pointer group relative aspect-square">
                           <img [src]="result.url" class="w-full h-full object-cover rounded border border-transparent group-hover:border-[#32CD32]">
                           <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                               <i class="fa-solid fa-check text-[#32CD32]"></i>
                           </div>
                           <div class="absolute bottom-0 right-0 bg-black/70 text-[8px] text-white px-1 rounded-tl">
                               {{ result.source }}
                           </div>
                       </div>
                   }
               </div>
               <div class="text-xs text-gray-500 mt-1 text-center">Tap an image to apply</div>
           }
           
           @if (!isSearching && searchResults.length === 0) {
               <div class="text-xs text-gray-600 text-center italic mt-2">
                   Search powered by iTunes & MusicBrainz.
               </div>
           }
       </div>

    </div>
  `
})
export class TagEditorComponent {
  song = input.required<Song>();
  autoRename = input<boolean>(false);
  close = output<void>();
  save = output<Song>();

  // Initialize with a default structure to avoid undefined errors
  formData: Song = {
    id: '', title: '', artist: '', album: '', year: '', genre: '', 
    url: '', coverUrl: '', duration: '', fileType: ''
  };

  // State
  isSearching = false;
  isLoadingAI = false;
  searchResults: { url: string, album: string, artist: string, source: 'iTunes' | 'MusicBrainz' }[] = [];
  
  aiProvider: 'gemini' | 'groq' | 'lastfm' | 'discogs' = 'gemini';
  
  groqApiKey: string = '';
  isEditingGroqKey = false;
  lastfmApiKey: string = '';
  isEditingLastfmKey = false;
  discogsToken: string = '';
  isEditingDiscogsToken = false;

  constructor() {
    effect(() => {
        const s = this.song();
        // Create a shallow copy to edit so we don't mutate the parent state directly
        this.formData = { ...s };
        this.searchResults = [];

        if (this.autoRename()) {
            this.applyAiRename();
        }
    });

    const envGroq = process.env['GROQ_API_KEY'];
    const envLastfm = process.env['LASTFM_API_KEY'];
    const envDiscogs = process.env['DISCOGS_API_TOKEN'];

    if (typeof window !== 'undefined') {
        const savedGroqKey = localStorage.getItem('GROQ_API_KEY');
        if (envGroq) {
            this.groqApiKey = envGroq;
        } else if (savedGroqKey) {
            this.groqApiKey = savedGroqKey;
        }

        const savedLastfm = localStorage.getItem('LASTFM_API_KEY');
        if (envLastfm) {
            this.lastfmApiKey = envLastfm;
        } else if (savedLastfm) {
            this.lastfmApiKey = savedLastfm;
        }

        const savedDiscogs = localStorage.getItem('DISCOGS_API_TOKEN');
        if (envDiscogs) {
            this.discogsToken = envDiscogs;
        } else if (savedDiscogs) {
            this.discogsToken = savedDiscogs;
        }
    } else {
        if (envGroq) this.groqApiKey = envGroq;
        if (envLastfm) this.lastfmApiKey = envLastfm;
        if (envDiscogs) this.discogsToken = envDiscogs;
    }
  }

  saveGroqKey() {
      if (typeof window !== 'undefined') {
          localStorage.setItem('GROQ_API_KEY', this.groqApiKey);
      }
      this.isEditingGroqKey = false;
      alert('Groq API Key u ruajt me sukses!');
  }

  saveLastfmKey() {
      if (typeof window !== 'undefined') {
          localStorage.setItem('LASTFM_API_KEY', this.lastfmApiKey);
      }
      this.isEditingLastfmKey = false;
      alert('Last.FM API Key u ruajt me sukses!');
  }

  saveDiscogsToken() {
      if (typeof window !== 'undefined') {
          localStorage.setItem('DISCOGS_API_TOKEN', this.discogsToken);
      }
      this.isEditingDiscogsToken = false;
      alert('Discogs Token u ruajt me sukses!');
  }

  applyAiRename() {
      const hasArtist = this.formData.artist && this.formData.artist.trim() !== '' && this.formData.artist.trim() !== 'Unknown Artist';
      const hasTitle = this.formData.title && this.formData.title.trim() !== '' && this.formData.title.trim() !== 'Unknown Title';
      
      if (hasTitle) {
          const artistPart = hasArtist ? this.formData.artist.trim() : 'Unknown';
          const newName = `${artistPart} - ${this.formData.title.trim()}`;
          // Only prepend if not already prepended
          if (!this.formData.title.startsWith(artistPart + ' -')) {
              this.formData.title = newName;
          }
      }
  }

  async saveChanges() {
    if (this.formData.url && this.formData.url.startsWith('blob:')) {
        try {
            // Write tags into MP3 Blob
            const response = await fetch(this.formData.url);
            const arrayBuffer = await response.arrayBuffer();

            const writer = new ID3Writer(arrayBuffer);
            if (this.formData.title) writer.setFrame('TIT2', this.formData.title);
            if (this.formData.artist) writer.setFrame('TPE1', [this.formData.artist]);
            if (this.formData.album) writer.setFrame('TALB', this.formData.album);
            if (this.formData.year) {
                const yearNum = parseInt(this.formData.year.toString(), 10);
                if (!isNaN(yearNum)) writer.setFrame('TYER', yearNum);
            }
            if (this.formData.genre) writer.setFrame('TCON', [this.formData.genre]);

            // If we have a cover image, load it as array buffer
            if (this.formData.coverUrl) {
                try {
                    const coverRes = await fetch(this.formData.coverUrl);
                    if (coverRes.ok) {
                        const coverBuf = await coverRes.arrayBuffer();
                        const coverMime = coverRes.headers.get('content-type') || 'image/jpeg';
                        let mimeId = coverMime.includes('png') ? 'image/png' : 'image/jpeg';
                        writer.setFrame('APIC', {
                            type: 3,
                            data: coverBuf,
                            description: 'Cover',
                        } as any);
                    }
                } catch (ce) {
                    console.warn("Nuk mund të ngarkonte Imazhin Cover për ta ruajtur në MP3:", ce);
                }
            }

            const taggedArrayBuffer = writer.addTag();
            const taggedBlob = new Blob([taggedArrayBuffer], { type: 'audio/mp3' });
            
            // Re-assign the new blob url!
            const newUrl = URL.createObjectURL(taggedBlob);
            this.formData.url = newUrl;
            
            // Automatically prompt the user to download the updated physical file!
            const a = document.createElement('a');
            a.href = newUrl;
            a.download = `${this.formData.artist || 'Unknown'} - ${this.formData.title || 'Unknown'}.mp3`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);

        } catch (e) {
            console.error("Failed to inject ID3 Tags", e);
            alert("Vëmendje: Ndodhi një gabim gjatë injektimit të metadtave në skedarin fizik MP3. Megjithatë ato do pasqyrohen vizualisht në aplikacion!");
        }
    }

    // Emit the modified object back to parent to update playing queue
    this.save.emit(this.formData);
  }

  async autoTagWithAI() {
      if (!this.formData.title && !this.formData.artist && !this.formData.url) return;
      
      if ((this.aiProvider === 'lastfm' || this.aiProvider === 'discogs' || this.aiProvider === 'groq') && (!this.formData.title || !this.formData.artist)) {
          alert(`Sistemi "${this.aiProvider.toUpperCase()}" kërkon që të keni të plotësuar me tekst fushën e Artistit dhe Titullit para kërkimit! Përdorni një prej shigjetave lart/poshtë ose plotësojeni manualisht përpara se të kërkoni.`);
          return;
      }
      
      this.isLoadingAI = true;
      try {
          let extractedData: any = null;

          if (this.aiProvider === 'lastfm') {
              if (!this.lastfmApiKey) { alert("Ju lutem vendosni Last.FM API Key."); this.isLoadingAI = false; return; }
              const searchRes = await fetch(`https://ws.audioscrobbler.com/2.0/?method=track.search&track=${encodeURIComponent(this.formData.title || '')}&artist=${encodeURIComponent(this.formData.artist || '')}&api_key=${this.lastfmApiKey.trim()}&format=json`);
              const searchData = await searchRes.json();
              const bestMatch = searchData?.results?.trackmatches?.track?.[0];
              
              if (bestMatch && bestMatch.name) {
                  extractedData = { title: bestMatch.name, artist: bestMatch.artist || this.formData.artist };
                  const infoRes = await fetch(`https://ws.audioscrobbler.com/2.0/?method=track.getInfo&api_key=${this.lastfmApiKey.trim()}&artist=${encodeURIComponent(bestMatch.artist || '')}&track=${encodeURIComponent(bestMatch.name || '')}&format=json`);
                  const data = await infoRes.json();
                  if (data.track) {
                      if (data.track.album?.title) extractedData.album = data.track.album.title;
                      if (data.track.toptags?.tag?.length > 0) extractedData.genre = data.track.toptags.tag[0].name;
                      if (data.track.album?.image?.length > 0) {
                          const img = data.track.album.image.find((i:any) => i.size === 'extralarge') || data.track.album.image.pop();
                          if (img && img['#text']) extractedData.coverUrl = img['#text'];
                      }
                  }
              } else {
                  alert("Kënga nuk u gjet në databazën e Last.FM.");
                  this.isLoadingAI = false; return;
              }

          } else if (this.aiProvider === 'discogs') {
              if (!this.discogsToken) { alert("Ju lutem vendosni Discogs Personal Access Token."); this.isLoadingAI = false; return; }
              if (this.discogsToken.length < 30) {
                  alert("Kujdes: Ky nuk duket si një 'Personal Access Token' i vlefshëm (është shumë i shkurtër). Ju lutem gjeneroni një PAT tek Settings > Developers.");
                  this.isLoadingAI = false; return;
              }
              const query = encodeURIComponent(`${this.formData.artist || ''} ${this.formData.title || ''}`);
              const url = `https://api.discogs.com/database/search?q=${query}&type=master&token=${this.discogsToken.trim()}`;
              const res = await fetch(url);
              
              if (!res.ok) {
                  const errorJson = await res.json().catch(()=>({}));
                  throw new Error(`Discogs API Error: ${errorJson.message || res.statusText || res.status}`);
              }
              let data = await res.json();
              
              // Fallback to release if master misses
              if (!data.results || data.results.length === 0) {
                  const fallbackRes = await fetch(`https://api.discogs.com/database/search?q=${query}&type=release&token=${this.discogsToken.trim()}`);
                  if (fallbackRes.ok) data = await fallbackRes.json();
              }
              
              if (data.results && data.results.length > 0) {
                  const r = data.results[0];
                  extractedData = { title: this.formData.title, artist: this.formData.artist };
                  const titleSplit = r.title ? r.title.split(' - ') : [];
                  if (titleSplit.length >= 2) { 
                      extractedData.artist = titleSplit[0].trim(); 
                      extractedData.album = titleSplit.slice(1).join(' - ').trim(); // Usually the album/single name
                  }
                  if (r.year) extractedData.year = r.year;
                  if (r.genre?.length > 0) extractedData.genre = r.genre.join(', ');
                  if (r.cover_image && r.cover_image.startsWith('http')) extractedData.coverUrl = r.cover_image;
              } else {
                  alert("Kënga nuk u gjet në databazën Discogs.");
                  this.isLoadingAI = false; return;
              }

          } else if (this.aiProvider === 'groq') {
              if (!this.groqApiKey) { alert("Ju lutem vendosni Groq API Key."); this.isLoadingAI = false; return; }
              
              let transcribedAudioText = "";
              if (this.formData.url) {
                  try {
                      // Groq listens to the audio live just like Gemini, using its native Whisper service!
                      const res = await fetch(this.formData.url);
                      const blob = await res.blob();
                      const MAX_AUDIO = 2.5 * 1024 * 1024;
                      const audioBlob = blob.size > MAX_AUDIO ? blob.slice(0, MAX_AUDIO, blob.type || 'audio/mp3') : blob;
                      
                      const fd = new FormData();
                      fd.append("file", new File([audioBlob], "audio.mp3", { type: blob.type || 'audio/mp3' }));
                      fd.append("model", "whisper-large-v3-turbo");
                      fd.append("response_format", "json");

                      const groqAudioRes = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
                          method: "POST",
                          headers: { 'Authorization': `Bearer ${this.groqApiKey.trim()}` },
                          body: fd
                      });
                      if (groqAudioRes.ok) {
                          const audioData = await groqAudioRes.json();
                          if (audioData.text) transcribedAudioText = audioData.text;
                      }
                  } catch (err) {
                      console.warn("Groq Audio transcription failed (live listening issues)", err);
                  }
              }

              const prompt = `Ti je një agjent kërkimor thellësisht profesional muzikor. Detyra jote: Gjej saktësisht biografinë e plotë dhe të vërtetë, pavarësisht nëse ke vetëm titullin apo vetëm artistin. Mos shpik! Gjej kur u lançua për herë të parë kënga (viti origjinal), emrin e vërtetë të albumit fillestar (jo kompilacione). Bëni përmirësim në kërkimin e këngëve duke ofruar rekomandime (Zhaner) të personalizuara inteligjente bazuar në vibe-n muzikor!
              Të dhënat aktuale nga Tag Editori:
              Titulli: ${this.formData.title}
              Artisti: ${this.formData.artist}
              ${transcribedAudioText ? `\n[SISTEMI TË KA DËGJUAR AUDIOT DHE KA NXJERRË KËTË TEKST/LYRICS NGA KËNGA LIVE:\n"${transcribedAudioText}"] - Shfrytëzoje si kontekst për të njohur saktësisht këngën!` : ""}
              Kthe VETËM një format JSON rigoroz si ky: {"title": "Titulli i saktë", "artist": "Artisti ekzakt", "album": "Albumi origjinal", "year": "Viti fillestar i lançimit", "genre": "Zhanri i personalizuar ekzakt"}`;
              const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                  method: 'POST',
                  headers: { 'Authorization': `Bearer ${this.groqApiKey.trim()}`, 'Content-Type': 'application/json' },
                  body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: [{ role: 'user', content: prompt }], temperature: 0.1, response_format: { type: "json_object" } })
              });
              
              if (!res.ok) {
                  const errJson = await res.json().catch(()=>({}));
                  throw new Error(`Groq API Error: ${errJson.error?.message || res.statusText || res.status}`);
              }
              const json = await res.json();
              const textContent = (json.choices[0].message.content || '').replace(/```json/gi, '').replace(/```/g, '').trim();
              try {
                  extractedData = JSON.parse(textContent);
              } catch (err) {
                  console.error("Groq JSON err:", textContent);
                  throw new Error("Groq API ktheu përgjigje të padijshme për t'u lexuar. Provoni përsëri.");
              }

          } else {
              // Gemini Logic
              let base64Audio = '';
              let mimeType = 'audio/mp3';
              if (this.formData.url) {
                  try {
                      const res = await fetch(this.formData.url);
                      const blob = await res.blob();
                      mimeType = blob.type || 'audio/mp3';
                      const MAX_BYTES = 1.5 * 1024 * 1024;
                      const audioBlob = blob.size > MAX_BYTES ? blob.slice(0, MAX_BYTES, mimeType) : blob;
                      const reader = new FileReader();
                      base64Audio = await new Promise((resolve) => {
                          reader.onloadend = () => { resolve((reader.result as string).split(',')[1]); };
                          reader.readAsDataURL(audioBlob);
                      });
                  } catch (e) { console.warn("Failed audio load", e); }
              }
              const ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
              const prompt = `TI JE NJË AGJENT KËRKIMI MUZIKOR THELLËSISHT RIGOROZ!
              Hapi 1: DËGJO AUDION LIVE (nëse ka) dhe mbështetu te teksti: Artisti="${this.formData.artist}", Titulli="${this.formData.title}".
              Hapi 2: Nxjerr TË DHËNAT REALE BIOGRAFIKE SAKTSISHT NGA INTERNETI. Kërko databazat: Discogs, Last.FM. 
              Hapi 3: Dua Vitin Ekzakt Kur u Lançua Për Herë të Parë, Albumin Origjinal (JO kompilacione) dhe Zhanrin thellësisht të saktë (p.sh. Deep House, Synthwave). 
              Hapi 4: Plotëso çdo gjë edhe pse mund të kesh vetëm 1 fushë në fillim.
              Kthe VETËM formatin JSON pa Markdown:
              {"title": "Titulli i vërtetë", "artist": "Artisti", "album": "Albumi fillestar", "year": "Viti origjinal", "genre": "Zhanri specifik"}`;
              const contents: any[] = [];
              if (base64Audio) contents.push({ inlineData: { data: base64Audio, mimeType: mimeType } });
              contents.push(prompt);
              const response = await ai.models.generateContent({ 
                  model: 'gemini-2.5-flash', 
                  contents: contents,
                  config: { tools: [{ googleSearch: {} }] } // Add Google Grounding for deep biographic search!
              });
              const text = (response.text || '').replace(/```json/g, '').replace(/```/g, '').trim();
              extractedData = JSON.parse(text);
          }

          // CASCADING METADATA ENHANCEMENT (Fallback mapping)
          // Appears for ALL providers, combining their initial AI/DB output dynamically with external DBs (iTunes etc)
          // This ensures that even if Discogs/LastFM miss 'Year' or 'Cover', the backup databases fill it instantly!
          if (extractedData) {
              if (extractedData.title) this.formData.title = extractedData.title;
              if (extractedData.artist) this.formData.artist = extractedData.artist;
              if (extractedData.album) this.formData.album = extractedData.album;
              if (extractedData.year) this.formData.year = extractedData.year;
              if (extractedData.genre) this.formData.genre = extractedData.genre;
              if (extractedData.coverUrl) this.formData.coverUrl = extractedData.coverUrl;

              const mergedData = { ...extractedData };
              const promises = [];
              const searchStr = `${this.formData.artist} ${this.formData.title}`;

              // 1. iTunes Fetch
              promises.push(
                  fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(searchStr)}&entity=song&limit=1`)
                  .then(res => res.json())
                  .then(data => {
                      if (data.results?.[0]) {
                          const r = data.results[0];
                          if (!mergedData.album) mergedData.album = r.collectionName;
                          if (!mergedData.genre && r.primaryGenreName) mergedData.genre = r.primaryGenreName;
                          if (!mergedData.year && r.releaseDate) mergedData.year = r.releaseDate.substring(0,4);
                          if (!mergedData.coverUrl) mergedData.coverUrl = r.artworkUrl100?.replace('100x100', '600x600');
                      }
                  }).catch(() => {})
              );

              // 2. Last.FM Fetch
              if (this.lastfmApiKey) {
                  promises.push(
                      fetch(`https://ws.audioscrobbler.com/2.0/?method=track.getInfo&api_key=${this.lastfmApiKey.trim()}&artist=${encodeURIComponent(this.formData.artist || '')}&track=${encodeURIComponent(this.formData.title || '')}&format=json`)
                      .then(res => res.json())
                      .then(data => {
                          if (data.track) {
                              if (data.track.album?.title) mergedData.album = data.track.album.title;
                              if (data.track.toptags?.tag?.[0]) mergedData.genre = data.track.toptags.tag[0].name;
                              const img = data.track.album?.image?.reverse().find((i:any) => i['#text']);
                              if (img && !mergedData.coverUrl) mergedData.coverUrl = img['#text'];
                          }
                      }).catch(() => {})
                  );
              }

              // 3. Discogs Fetch
              if (this.discogsToken && this.discogsToken.length > 30) {
                  promises.push(
                      fetch(`https://api.discogs.com/database/search?q=${encodeURIComponent(searchStr)}&type=release&token=${this.discogsToken.trim()}`)
                      .then(res => res.json())
                      .then(data => {
                          if (data.results?.[0]) {
                              const r = data.results[0];
                              if (r.year) mergedData.year = r.year;
                              if (r.genre?.[0]) mergedData.genre = r.genre.join(', ');
                              if (r.cover_image && r.cover_image.startsWith('http')) mergedData.coverUrl = r.cover_image;
                          }
                      }).catch(() => {})
                  );
              }

              await Promise.all(promises);

              // Apply the final merged metadata!
              if (mergedData.album) this.formData.album = mergedData.album;
              if (mergedData.year) this.formData.year = mergedData.year;
              if (mergedData.genre) this.formData.genre = mergedData.genre;
              if (mergedData.coverUrl) this.formData.coverUrl = mergedData.coverUrl;

              // Bring visual selections for user
              await this.searchOnline();
              
              if (this.searchResults.length > 0 && (!this.formData.coverUrl || !this.formData.coverUrl.startsWith('http'))) {
                  this.formData.coverUrl = this.searchResults[0].url;
              }
          }

      } catch (e: any) {
          console.error("AI Tagging failed", e);
          const msg = e?.message || String(e);
          
          if (msg.includes('429') || msg.includes('quota')) {
              alert("Kufiri i API u tejkalua (Quota Exceeded). Ju lutem prisni pak kohë përpara se të përdorni mjetin përsëri.");
          } else if (msg.includes('Last.FM API Error')) {
              if (msg.includes('Invalid API key')) {
                  this.isEditingLastfmKey = true;
                  alert(`Kërkimi në Last.FM dështoi ngaqë API Key është i gabuar!\nGabimi: "Invalid API key". Krijoni një kod të saktë tek llogaria juaj Last.fm dhe vendoseni sërish.`);
              } else {
                  alert(`Kërkimi në Last.FM dështoi. Kontrolloni:\n- API Key a është shkruar saktë\n- "Artist" dhe "Title" aktual janë realë.\nMesazhi origjinal: ${msg}`);
              }
          } else if (msg.includes('Groq API Error')) {
              if (msg.includes('Invalid API Key') || msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('api key')) {
                  this.isEditingGroqKey = true;
                  alert(`Kërkimi me Groq dështoi ngaqë fjalëkalimi API është gabim!\nDetaje: ${msg}\n\nJu lutem merrni një API Key të saktë nga console.groq.com dhe rupajeni përsëri.`);
              } else {
                  alert(`Kërkimi me Groq dështoi për këtë arsye:\n${msg}`);
              }
          } else if (msg.includes('Discogs API Error')) {
              if (msg.includes('Invalid consumer token')) {
                  this.isEditingDiscogsToken = true;
                  alert(`Kërkimi në Discogs dështoi ngaqë keni vendosur kodin e gabuar!\nGabimi thotë "Invalid consumer token", që do të thotë se keni marrë Consumer Key dhe jo 'Personal Access Token'. Ju lutem shkoni te Settings > Developers në Discogs dhe shtypni BUTONIN 'Generate new token' i cili ofron një kod me 40 gërma!`);
              } else {
                  alert(`Kërkimi në Discogs dështoi. Kontrolloni:\n- Personal Access Token a është shkruar saktë\nMesazhi origjinal: ${msg}`);
              }
          } else if (msg.includes('Failed to fetch')) {
              alert(`Lidhja dështoi (Failed to fetch).\nKjo ndodh zakonisht kur:\n1. API Key nuk është i vlefshëm dhe shkakton bllokim CORS\n2. Keni probleme me rrjetin\n3. Keni një bllokues reklamash / AdBlock të aktivizuar.`);
          } else if (msg.includes('Rpc failed') && msg.includes('xhr error')) {
              alert(`Ngarkimi i përmbajtjes Audio mbi server zotëroi shumë memorie ose interneti u shkëput gjatë lëshimit.\nJu lutem provojeni përsëri opsionin Gemini; masa e audios u zvogëlua automatikisht që të mos e mbingarkojë lidhjen!`);
          } else {
              alert(`Ndodhi një gabim gjatë kërkimit: ${msg}`);
          }
      } finally {
          this.isLoadingAI = false;
      }
  }

  async searchOnline() {
    if (!this.formData.artist && !this.formData.title) return;
    
    this.isSearching = true;
    this.searchResults = [];
    
    // 1. iTunes Search (Fast, Good for Pop)
    await this.searchItunes();

    // 2. MusicBrainz Search (Audiophile, Strict)
    if (this.formData.album && this.formData.artist) {
        await this.searchMusicBrainz();
    }
    
    this.isSearching = false;
  }

  async searchItunes() {
      const term = `${this.formData.artist} ${this.formData.album || this.formData.title}`;
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=album&limit=6`;

      try {
          const res = await fetch(url);
          const data = await res.json();
          if (data.results) {
              const newResults = data.results.map((r: any) => ({
                  url: r.artworkUrl100.replace('100x100', '600x600'),
                  album: r.collectionName,
                  artist: r.artistName,
                  source: 'iTunes'
              }));
              this.searchResults = [...this.searchResults, ...newResults];
          }
      } catch (err) {
          console.error('iTunes Search failed', err);
      }
  }

  async searchMusicBrainz() {
      const query = `artist:${this.formData.artist} AND release:${this.formData.album}`;
      const url = `https://musicbrainz.org/ws/2/release/?query=${encodeURIComponent(query)}&fmt=json`;
      
      try {
          const res = await fetch(url); // Browser will handle User-Agent or MB might accept default
          const data = await res.json();
          
          if (data.releases && data.releases.length > 0) {
              // Try top 3 releases
              for (const release of data.releases.slice(0, 3)) {
                  if (release.id) {
                      await this.checkCoverArtArchive(release.id, release.title, release['artist-credit']?.[0]?.name);
                  }
              }
          }
      } catch (err) {
          console.warn('MusicBrainz Search failed', err);
      }
  }

  async checkCoverArtArchive(mbid: string, album: string, artist: string) {
      const url = `https://coverartarchive.org/release/${mbid}`;
      try {
          const res = await fetch(url);
          if (res.ok) {
              const data = await res.json();
              if (data.images && data.images.length > 0) {
                  const img = data.images.find((i: any) => i.front) || data.images[0];
                  this.searchResults.push({
                      url: img.image, // Usually high res
                      album: album,
                      artist: artist,
                      source: 'MusicBrainz'
                  });
              }
          }
      } catch (e) {
          // No cover art found for this release
      }
  }

  selectArt(url: string) {
      this.formData.coverUrl = url;
      this.searchResults = []; // Clear results after selection
  }
}