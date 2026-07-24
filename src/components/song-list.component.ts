import { Component, input, output, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlaylistService, Playlist } from '../services/playlist.service';

export interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  url: string;
  coverUrl: string;
  duration: string;
  fileType?: string; // mp3, wav, etc
  folder?: string;
  fullPath?: string; // Full relative path for categorization
  fileSize?: number; // in bytes
  sampleRate?: number; // Real file sample rate in Hz
  bitrate?: number; // Real file bitrate in kbps
  isEnriched?: boolean; // Flag to indicate if deep scan has run
  trackNumber?: number; // Track number from ID3 tags
}

@Component({
  selector: 'app-song-list',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="bg-black/90 backdrop-blur-xl w-full h-full flex flex-col p-4 border-l border-white/10 relative">
      
      <!-- Main Header with Tabs -->
      <div class="flex justify-between items-center mb-2 border-b border-gray-700 pb-2">
        <div class="flex space-x-4">
            <button 
                (click)="viewMode.set('queue')" 
                class="text-sm font-bold uppercase tracking-wider pb-1 border-b-2 transition-colors"
                [class.text-[#32CD32]]="viewMode() === 'queue'"
                [class.border-[#32CD32]]="viewMode() === 'queue'"
                [class.text-gray-400]="viewMode() !== 'queue'"
                [class.border-transparent]="viewMode() !== 'queue'">
                Queue
            </button>
            <button 
                (click)="viewMode.set('playlists')" 
                class="text-sm font-bold uppercase tracking-wider pb-1 border-b-2 transition-colors"
                [class.text-[#32CD32]]="viewMode() === 'playlists' || viewMode() === 'detail'"
                [class.border-[#32CD32]]="viewMode() === 'playlists' || viewMode() === 'detail'"
                [class.text-gray-400]="viewMode() !== 'playlists' && viewMode() !== 'detail'"
                [class.border-transparent]="viewMode() !== 'playlists' && viewMode() !== 'detail'">
                Playlists
            </button>
        </div>
        <button (click)="close.emit()" class="text-gray-400 hover:text-white">
          <i class="fa-solid fa-xmark fa-lg"></i>
        </button>
      </div>

      <!-- QUEUE / LIBRARY BROWSER VIEW -->
      @if (viewMode() === 'queue') {
          
    <!-- Library Category List (Horizontal Recycler Style) -->
          <div class="flex overflow-x-auto whitespace-nowrap gap-3 mb-4 pb-2 custom-scrollbar">
            <!-- ALL SONGS -->
            <button (click)="setQueueFilter('SONGALL')" 
                class="flex-shrink-0 w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 transition-all border border-white/5 snap-start"
                [class.bg-[#32CD32]]="queueFilter() === 'SONGALL'"
                [class.text-black]="queueFilter() === 'SONGALL'"
                [class.bg-white/5]="queueFilter() !== 'SONGALL'"
                [class.text-gray-400]="queueFilter() !== 'SONGALL'"
                [class.hover:bg-white/10]="queueFilter() !== 'SONGALL'">
                <i class="fa-solid fa-music text-2xl mb-1"></i>
                <span class="text-[9px] font-bold tracking-wider">ALL SONGS</span>
            </button>

            <!-- FOLDER -->
            <button (click)="setQueueFilter('FOLDER')" 
                class="flex-shrink-0 w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 transition-all border border-white/5 snap-start"
                [class.bg-[#32CD32]]="queueFilter() === 'FOLDER'"
                [class.text-black]="queueFilter() === 'FOLDER'"
                [class.bg-white/5]="queueFilter() !== 'FOLDER'"
                [class.text-gray-400]="queueFilter() !== 'FOLDER'"
                [class.hover:bg-white/10]="queueFilter() !== 'FOLDER'">
                <i class="fa-solid fa-folder text-2xl mb-1"></i>
                <span class="text-[9px] font-bold tracking-wider">FOLDER</span>
            </button>

            <!-- TITLE -->
            <button (click)="setQueueFilter('TITLE')" 
                class="flex-shrink-0 w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 transition-all border border-white/5 snap-start"
                [class.bg-[#32CD32]]="queueFilter() === 'TITLE'"
                [class.text-black]="queueFilter() === 'TITLE'"
                [class.bg-white/5]="queueFilter() !== 'TITLE'"
                [class.text-gray-400]="queueFilter() !== 'TITLE'"
                [class.hover:bg-white/10]="queueFilter() !== 'TITLE'">
                <i class="fa-solid fa-font text-2xl mb-1"></i>
                <span class="text-[9px] font-bold tracking-wider">TITLE</span>
            </button>

            <!-- ARTIST -->
            <button (click)="setQueueFilter('ARTIST')" 
                class="flex-shrink-0 w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 transition-all border border-white/5 snap-start"
                [class.bg-[#32CD32]]="queueFilter() === 'ARTIST'"
                [class.text-black]="queueFilter() === 'ARTIST'"
                [class.bg-white/5]="queueFilter() !== 'ARTIST'"
                [class.text-gray-400]="queueFilter() !== 'ARTIST'"
                [class.hover:bg-white/10]="queueFilter() !== 'ARTIST'">
                <i class="fa-solid fa-microphone text-2xl mb-1"></i>
                <span class="text-[9px] font-bold tracking-wider">ARTIST</span>
            </button>

            <!-- ALBUM -->
            <button (click)="setQueueFilter('ALBUM')" 
                class="flex-shrink-0 w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 transition-all border border-white/5 snap-start"
                [class.bg-[#32CD32]]="queueFilter() === 'ALBUM'"
                [class.text-black]="queueFilter() === 'ALBUM'"
                [class.bg-white/5]="queueFilter() !== 'ALBUM'"
                [class.text-gray-400]="queueFilter() !== 'ALBUM'"
                [class.hover:bg-white/10]="queueFilter() !== 'ALBUM'">
                <i class="fa-solid fa-compact-disc text-2xl mb-1"></i>
                <span class="text-[9px] font-bold tracking-wider">ALBUM</span>
            </button>

            <!-- GENRE -->
            <button (click)="setQueueFilter('GENRE')" 
                class="flex-shrink-0 w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 transition-all border border-white/5 snap-start"
                [class.bg-[#32CD32]]="queueFilter() === 'GENRE'"
                [class.text-black]="queueFilter() === 'GENRE'"
                [class.bg-white/5]="queueFilter() !== 'GENRE'"
                [class.text-gray-400]="queueFilter() !== 'GENRE'"
                [class.hover:bg-white/10]="queueFilter() !== 'GENRE'">
                <i class="fa-solid fa-guitar text-2xl mb-1"></i>
                <span class="text-[9px] font-bold tracking-wider">GENRE</span>
            </button>

            <!-- DATE ADDED -->
            <button (click)="setQueueFilter('DATE_ADDED')" 
                class="flex-shrink-0 w-20 h-20 rounded-xl flex flex-col items-center justify-center gap-1 transition-all border border-white/5 snap-start"
                [class.bg-[#32CD32]]="queueFilter() === 'DATE_ADDED'"
                [class.text-black]="queueFilter() === 'DATE_ADDED'"
                [class.bg-white/5]="queueFilter() !== 'DATE_ADDED'"
                [class.text-gray-400]="queueFilter() !== 'DATE_ADDED'"
                [class.hover:bg-white/10]="queueFilter() !== 'DATE_ADDED'">
                <i class="fa-solid fa-calendar-plus text-2xl mb-1"></i>
                <span class="text-[9px] font-bold tracking-wider">NEWEST</span>
            </button>
          </div>

          <!-- BROWSER CONTENT AREA -->
          <div class="flex-1 overflow-y-auto pr-2 custom-scrollbar bg-[#1a1a1a] rounded-lg border border-white/5 p-2">
            
            <!-- BACK BUTTON (If drilled down) -->
            @if (activeGroupView()) {
                <div class="flex items-center mb-3 pb-2 border-b border-white/10 text-gray-400 text-xs sticky top-0 bg-[#1a1a1a] z-10">
                    <button (click)="clearGroupSelection()" class="hover:text-white flex items-center bg-white/5 px-3 py-1.5 rounded-full">
                        <i class="fa-solid fa-arrow-left mr-2"></i> 
                        <span class="font-bold">Back</span>
                    </button>
                    <span class="mx-2 text-gray-600">|</span>
                    <span class="text-[#32CD32] font-bold truncate flex-1">{{ selectedGroupName() }}</span>
                </div>
            }

            <!-- FOLDER ROOT VIEW (Custom File Manager Home) -->
            @if (queueFilter() === 'FOLDER' && !activeGroupView()) {
                <div class="grid grid-cols-1 gap-2">
                    <!-- Other Folders -->
                    @for (group of displayGroups(); track group.name) {
                        <div (click)="selectGroup(group.name)" class="flex items-center p-3 rounded-lg bg-[#252525] hover:bg-[#333] cursor-pointer border border-white/5 group transition-all">
                            <div class="w-10 h-10 bg-gray-700/30 rounded-full flex items-center justify-center mr-3 text-gray-400 group-hover:text-white">
                                <i class="fa-solid fa-folder"></i>
                            </div>
                            <div class="flex-1">
                                <div class="text-white font-bold text-sm">{{ group.name }}</div>
                                <div class="text-gray-500 text-xs">{{ group.count }} songs</div>
                            </div>
                        </div>
                    }
                </div>
            } 
            
            <!-- ARTIST / ALBUM / GENRE LIST VIEW -->
            @else if ((queueFilter() === 'ARTIST' || queueFilter() === 'ALBUM' || queueFilter() === 'GENRE') && !activeGroupView()) {
                 <div class="grid grid-cols-1 gap-1">
                    @for (group of displayGroups(); track group.name) {
                        <div (click)="selectGroup(group.name)" class="flex items-center p-3 rounded-lg bg-[#252525] hover:bg-[#333] cursor-pointer border border-white/5 group transition-all">
                            <div class="w-10 h-10 bg-[#111] rounded flex items-center justify-center mr-3 text-gray-500 group-hover:text-[#32CD32]">
                                @if (queueFilter() === 'ARTIST') { <i class="fa-solid fa-microphone"></i> }
                                @else if (queueFilter() === 'GENRE') { <i class="fa-solid fa-guitar"></i> }
                                @else { <i class="fa-solid fa-compact-disc"></i> }
                            </div>
                            <div class="flex-1">
                                <div class="text-white font-bold text-sm">{{ group.name }}</div>
                                <div class="text-gray-500 text-xs">{{ group.count }} songs</div>
                            </div>
                            <i class="fa-solid fa-chevron-right text-gray-600 group-hover:text-white"></i>
                        </div>
                    }
                 </div>
            }

            <!-- SONG LIST VIEW (Drill-down or Flat) -->
            @else {
                @if (activeGroupView()) {
                    <!-- Drilled Down Songs -->
                    @for (song of groupedSongs(); track song.id) {
                        <ng-container *ngTemplateOutlet="songItem; context: { $implicit: song }"></ng-container>
                    }
                } @else {
                    <!-- Flat List Songs (SONGALL) -->
                    @for (song of displaySongs(); track song.id) {
                        <ng-container *ngTemplateOutlet="songItem; context: { $implicit: song }"></ng-container>
                    }
                }
            }

            @if (songs().length === 0) {
                <div class="flex flex-col items-center justify-center h-40 text-gray-500">
                    <i class="fa-solid fa-music text-4xl mb-3 opacity-20"></i>
                    <div class="text-sm">No songs loaded</div>
                </div>
            }
          </div>
          
          <!-- SCAN BUTTON (Replaces simple file input) -->
          <div class="mt-4 pt-4 border-t border-gray-700 hidden">
             <!-- Hidden inputs for AI Smart Refresh to trigger -->
             <input type="file" id="hidden-folder-input" #folderInput multiple webkitdirectory directory class="hidden" (change)="onFileSelected($event)">
             <input type="file" id="hidden-file-input" #fileInput multiple accept="audio/*" class="hidden" (change)="onFileSelected($event)">
          </div>
      }

      <!-- PLAYLISTS LIST VIEW -->
      @if (viewMode() === 'playlists') {
          <div class="flex-1 overflow-y-auto pr-2 custom-scrollbar">
              @for (playlist of playlistService.playlists(); track playlist.id) {
                  <div (click)="openPlaylist(playlist)" class="bg-[#2A2A2A] p-3 rounded mb-2 cursor-pointer hover:bg-[#333] transition-colors flex justify-between items-center group">
                      <div>
                          <div class="text-white font-bold">{{ playlist.name }}</div>
                          <div class="text-gray-500 text-xs">{{ playlist.songs.length }} songs</div>
                      </div>
                      <i class="fa-solid fa-chevron-right text-gray-500 group-hover:text-white"></i>
                  </div>
              }
              @if (playlistService.playlists().length === 0) {
                  <div class="text-gray-500 text-center mt-10 text-sm">
                      No playlists created yet.
                  </div>
              }
          </div>
          
          <div class="mt-4 pt-4 border-t border-gray-700">
             <button (click)="showCreateModal.set(true)" class="w-full bg-[#1E90FF] hover:bg-blue-600 text-white py-3 rounded font-bold text-sm shadow-lg transform active:scale-95 transition-all">
               <i class="fa-solid fa-plus mr-2"></i> New Playlist
             </button>
          </div>
      }

      <!-- PLAYLIST DETAIL VIEW -->
      @if (viewMode() === 'detail' && selectedPlaylist()) {
          <div class="flex items-center mb-4">
              <button (click)="viewMode.set('playlists')" class="text-gray-400 hover:text-white mr-3">
                  <i class="fa-solid fa-arrow-left"></i>
              </button>
              <h3 class="text-white font-bold text-lg flex-1 truncate">{{ selectedPlaylist()!.name }}</h3>
              
              <button (click)="playPlaylist(selectedPlaylist()!)" class="text-[#32CD32] hover:text-green-400 mr-3" title="Play All">
                  <i class="fa-solid fa-play"></i>
              </button>
              <button (click)="renamePlaylist(selectedPlaylist()!.id, selectedPlaylist()!.name)" class="text-blue-500 hover:text-blue-400 mr-3" title="Rename Playlist">
                  <i class="fa-solid fa-pen"></i>
              </button>
              <button (click)="deletePlaylist(selectedPlaylist()!.id)" class="text-red-500 hover:text-red-400" title="Delete Playlist">
                  <i class="fa-solid fa-trash"></i>
              </button>
          </div>

          <div class="flex-1 overflow-y-auto pr-2 custom-scrollbar">
              @for (song of selectedPlaylist()!.songs; track $index) {
                  <div class="flex items-center p-2 mb-2 rounded bg-[#2A2A2A] hover:bg-[#333] group">
                      <div class="flex-1 min-w-0">
                          <div class="text-white text-sm font-bold truncate">{{ song.title }}</div>
                          <div class="text-gray-500 text-xs truncate">{{ song.artist }}</div>
                      </div>
                      <button (click)="removeSongFromPlaylist(selectedPlaylist()!.id, $index, $event)" class="text-gray-600 hover:text-red-500 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <i class="fa-solid fa-xmark"></i>
                      </button>
                  </div>
              }
              @if (selectedPlaylist()!.songs.length === 0) {
                  <div class="text-gray-500 text-center mt-10 text-sm">
                      This playlist is empty.
                  </div>
              }
          </div>
      }

      <!-- CREATE PLAYLIST MODAL -->
      @if (showCreateModal()) {
          <div class="absolute inset-0 bg-black/90 z-20 flex items-center justify-center p-4">
              <div class="bg-[#2A2A2A] p-4 rounded w-full max-w-xs border border-gray-700">
                  <h3 class="text-white font-bold mb-3">New Playlist</h3>
                  <input #playlistNameInput type="text" placeholder="Playlist Name" class="w-full bg-[#111] text-white p-2 rounded border border-gray-600 mb-3 focus:border-[#32CD32] outline-none">
                  <div class="flex justify-end space-x-2">
                      <button (click)="showCreateModal.set(false)" class="text-gray-400 hover:text-white px-3 py-1">Cancel</button>
                      <button (click)="createPlaylist(playlistNameInput.value)" class="bg-[#32CD32] text-white px-3 py-1 rounded font-bold">Create</button>
                  </div>
              </div>
          </div>
      }

      <!-- ADD TO PLAYLIST MODAL -->
      @if (showAddToPlaylistModal()) {
          <div class="absolute inset-0 bg-black/90 z-20 flex items-center justify-center p-4">
              <div class="bg-[#2A2A2A] p-4 rounded w-full max-w-xs border border-gray-700 flex flex-col max-h-[80%]">
                  <h3 class="text-white font-bold mb-3">Add to Playlist</h3>
                  <div class="flex-1 overflow-y-auto mb-3 custom-scrollbar">
                      @for (playlist of playlistService.playlists(); track playlist.id) {
                          <button (click)="confirmAddToPlaylist(playlist.id)" class="w-full text-left p-2 hover:bg-[#333] rounded text-gray-300 hover:text-white mb-1">
                              {{ playlist.name }}
                          </button>
                      }
                      @if (playlistService.playlists().length === 0) {
                          <div class="text-gray-500 text-xs text-center">No playlists found.</div>
                      }
                  </div>
                  <button (click)="showAddToPlaylistModal.set(false)" class="text-gray-400 hover:text-white w-full text-center py-1">Cancel</button>
              </div>
          </div>
      }

    </div>

    <!-- REUSABLE SONG ITEM TEMPLATE -->
    <ng-template #songItem let-song>
        <div 
        class="flex items-center p-2 mb-2 rounded hover:bg-[#333] transition-colors group relative"
        [class.bg-[#333]]="currentSongId() === song.id"
        [class.border-l-4]="currentSongId() === song.id"
        [class.border-[#32CD32]]="currentSongId() === song.id">
        
        <!-- Click to Play -->
        <div class="flex items-center flex-1 cursor-pointer" (click)="selectSong.emit(song)">
            <div class="relative w-10 h-10 mr-3 flex-shrink-0">
                <img [src]="song.coverUrl" class="w-full h-full rounded object-cover bg-gray-900" alt="art">
                @if(currentSongId() === song.id) {
                    <div class="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <i class="fa-solid fa-volume-high text-[#32CD32] text-xs"></i>
                    </div>
                }
            </div>
            
            <div class="flex-1 min-w-0 mr-2">
            <div class="text-white text-sm font-bold truncate" [class.text-[#32CD32]]="currentSongId() === song.id">
                {{ song.title }}
            </div>
            <div class="text-gray-400 text-xs truncate group-hover:text-gray-300">
                {{ song.artist }}
            </div>
            </div>
            
            <div class="text-gray-500 text-xs font-mono mr-2">
            {{ song.duration }}
            </div>
        </div>

        <!-- Download Button -->
        <a [href]="song.url" [download]="song.artist + ' - ' + song.title + '.mp3'" class="text-gray-500 hover:text-[#1E90FF] p-2 transition-colors" title="Download MP3">
            <i class="fa-solid fa-download"></i>
        </a>

        <!-- Add to Playlist Button -->
        <button (click)="openAddToPlaylist(song)" class="text-gray-500 hover:text-[#32CD32] p-2" title="Add to Playlist">
            <i class="fa-solid fa-plus"></i>
        </button>
        </div>
    </ng-template>
  `,
  styles: [`
    .custom-scrollbar::-webkit-scrollbar { width: 6px; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background: #444; border-radius: 3px; }
  `]
})
export class SongListComponent {
  playlistService = inject(PlaylistService);

  songs = input.required<Song[]>();
  currentSongId = input<string | null>(null);
  
  selectSong = output<Song>();
  loadPlaylist = output<Song[]>();
  addFiles = output<FileList>();
  close = output<void>();

  // UI State
  viewMode = signal<'queue' | 'playlists' | 'detail'>('queue');
  queueFilter = signal<'FOLDER' | 'SONGALL' | 'ARTIST' | 'TITLE' | 'ALBUM' | 'GENRE' | 'DATE_ADDED'>('SONGALL');
  
  // Grouping State
  selectedGroupName = signal<string | null>(null);
  
  selectedPlaylist = signal<Playlist | null>(null);
  showCreateModal = signal(false);
  showAddToPlaylistModal = signal(false);
  songToAdd = signal<Song | null>(null);

  // COMPUTED LISTS
  displaySongs = computed(() => {
    const all = this.songs();
    const filter = this.queueFilter();

    // STRICT FILTERING LOGIC
    if (filter === 'TITLE' || filter === 'SONGALL') {
        // Show ALL songs, sorted by Title for TITLE, or insertion order for SONGALL
        if (filter === 'TITLE') return [...all].sort((a, b) => a.title.localeCompare(b.title));
        return all;
    } 
    
    else if (filter === 'ARTIST') {
        // Show ALL songs, but sorted by Artist to group them visually
        return [...all].sort((a, b) => (a.artist || 'Unknown').localeCompare(b.artist || 'Unknown'));
    } 
    
    else if (filter === 'ALBUM') {
        // Show ALL songs, but sorted by Album
        return [...all].sort((a, b) => (a.album || 'Unknown').localeCompare(b.album || 'Unknown'));
    }
    
    else if (filter === 'GENRE') {
        // Show ALL songs, sorted by Genre
        return [...all].sort((a, b) => (a.genre || 'Unknown').localeCompare(b.genre || 'Unknown'));
    }
    
    else if (filter === 'DATE_ADDED') {
        // Show ALL songs, sorted by ID (which is timestamp based) descending
        return [...all].sort((a, b) => Number(b.id) - Number(a.id));
    }
    
    // Default fallback
    return all;
  });

  displayGroups = computed(() => {
    const all = this.songs();
    const filter = this.queueFilter();
    const groups: { name: string, count: number }[] = [];
    const map = new Map<string, number>();

    if (filter === 'ARTIST') {
        all.forEach(s => {
            const key = s.artist || 'Unknown Artist';
            map.set(key, (map.get(key) || 0) + 1);
        });
    } else if (filter === 'ALBUM') {
        all.forEach(s => {
            const key = s.album || 'Unknown Album';
            map.set(key, (map.get(key) || 0) + 1);
        });
    } else if (filter === 'FOLDER') {
        all.forEach(s => {
            const key = s.folder || 'Root';
            map.set(key, (map.get(key) || 0) + 1);
        });
    } else if (filter === 'GENRE') {
        all.forEach(s => {
            const key = s.genre || 'Unknown Genre';
            map.set(key, (map.get(key) || 0) + 1);
        });
    }

    map.forEach((count, name) => groups.push({ name, count }));
    return groups.sort((a, b) => a.name.localeCompare(b.name));
  });

  activeGroupView = computed(() => {
      return this.selectedGroupName() !== null;
  });

  groupedSongs = computed(() => {
      const groupName = this.selectedGroupName();
      if (!groupName) return [];
      
      const filter = this.queueFilter();
      const all = this.songs();

      if (filter === 'ARTIST') {
          return all.filter(s => (s.artist || 'Unknown Artist') === groupName);
      } else if (filter === 'ALBUM') {
          return all.filter(s => (s.album || 'Unknown Album') === groupName);
      } else if (filter === 'FOLDER') {
          return all.filter(s => (s.folder || 'Root') === groupName);
      } else if (filter === 'GENRE') {
          return all.filter(s => (s.genre || 'Unknown Genre') === groupName);
      }
      return [];
  });

  setQueueFilter(filter: 'FOLDER' | 'SONGALL' | 'ARTIST' | 'TITLE' | 'ALBUM') {
      this.queueFilter.set(filter);
      this.selectedGroupName.set(null); // Reset group drill-down
      
      // AUTO-LOAD SONGS: Only for flat lists (SONGALL, TITLE)
      // For ARTIST, ALBUM, FOLDER we want the user to BROWSE ("shfletim") first.
      if (filter === 'SONGALL' || filter === 'TITLE') {
          setTimeout(() => {
              const songs = this.displaySongs();
              if (songs.length > 0) {
                  this.loadPlaylist.emit(songs);
              }
          }, 50);
      }
  }

  selectGroup(name: string) {
      this.selectedGroupName.set(name);
      
      // AUTO-LOAD: When entering a group (Folder, Artist, Album), immediately load those songs
      // This fulfills the requirement: "kur perzgjedhim nje folder me kenget te hiqen kenget e vjetra dhe te ngarkohen perzgjedhja ere"
      setTimeout(() => {
          const songs = this.groupedSongs();
          if (songs.length > 0) {
              this.loadPlaylist.emit(songs);
          }
      }, 50);
  }

  clearGroupSelection() {
      this.selectedGroupName.set(null);
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
        this.addFiles.emit(input.files);
    }
    input.value = '';
  }

  // Playlist Actions
  createPlaylist(name: string) {
      if (!name.trim()) return;
      this.playlistService.createPlaylist(name);
      this.showCreateModal.set(false);
  }

  openPlaylist(playlist: Playlist) {
      this.selectedPlaylist.set(playlist);
      this.viewMode.set('detail');
  }

  deletePlaylist(id: string) {
      if (confirm('Delete this playlist?')) {
          this.playlistService.deletePlaylist(id);
          this.viewMode.set('playlists');
          this.selectedPlaylist.set(null);
      }
  }

  renamePlaylist(id: string, currentName: string) {
      const newName = prompt('Enter new playlist name:', currentName);
      if (newName && newName.trim() !== '') {
          this.playlistService.renamePlaylist(id, newName.trim());
          // Refresh selected playlist
          const updated = this.playlistService.playlists().find(p => p.id === id);
          if (updated) this.selectedPlaylist.set(updated);
      }
  }

  playPlaylist(playlist: Playlist) {
      if (playlist.songs.length > 0) {
          this.loadPlaylist.emit(playlist.songs);
      }
  }

  removeSongFromPlaylist(playlistId: string, index: number, event: Event) {
      event.stopPropagation();
      this.playlistService.removeSongFromPlaylist(playlistId, index);
      const updated = this.playlistService.playlists().find(p => p.id === playlistId);
      if (updated) this.selectedPlaylist.set(updated);
  }

  // Add to Playlist Flow
  openAddToPlaylist(song: Song) {
      this.songToAdd.set(song);
      this.showAddToPlaylistModal.set(true);
  }

  confirmAddToPlaylist(playlistId: string) {
      const song = this.songToAdd();
      if (song) {
          this.playlistService.addSongToPlaylist(playlistId, song);
          this.showAddToPlaylistModal.set(false);
          this.songToAdd.set(null);
          // Optional: Show toast
      }
  }
}

