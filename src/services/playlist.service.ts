import { Injectable, signal, inject } from '@angular/core';
import { Song } from '../components/song-list.component';
import { StorageService } from './storage.service';

export interface Playlist {
  id: string;
  name: string;
  songs: Song[];
  createdAt: number;
}

@Injectable({
  providedIn: 'root'
})
export class PlaylistService {
  private storageService = inject(StorageService);
  playlists = signal<Playlist[]>([]);

  constructor() {
    if (typeof window !== 'undefined') {
      this.loadPlaylists();
    }
  }

  private async loadPlaylists() {
    const saved = localStorage.getItem('music-gu-playlists');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        
        // We need to rehydrate songs from IndexedDB because URLs expire and coverArt is heavy
        const allItems = await this.storageService.getAllSongs();
        const songMap = new Map(allItems.map(item => {
            const url = URL.createObjectURL(item.file);
            return [item.song.id, { ...item.song, url }];
        }));

        const rehydrated = parsed.map((p: any) => ({
            id: p.id,
            name: p.name,
            createdAt: p.createdAt,
            // Handle both legacy (full song objects) and new (ids only) formats
            songs: (p.songIds || p.songs.map((s: any) => s.id) || [])
                .map((id: string) => songMap.get(id))
                .filter((s: Song | undefined) => !!s)
        }));

        this.playlists.set(rehydrated);
      } catch (e) {
        console.error('Failed to parse playlists', e);
      }
    }
  }

  private savePlaylists() {
    if (typeof window !== 'undefined') {
      // Store only IDs to save space and avoid stale URLs
      const toSave = this.playlists().map(p => ({
          id: p.id,
          name: p.name,
          createdAt: p.createdAt,
          songIds: p.songs.map(s => s.id)
      }));
      localStorage.setItem('music-gu-playlists', JSON.stringify(toSave));
    }
  }

  createPlaylist(name: string) {
    const newPlaylist: Playlist = {
      id: Date.now().toString(),
      name,
      songs: [],
      createdAt: Date.now()
    };
    this.playlists.update(current => [...current, newPlaylist]);
    this.savePlaylists();
  }

  deletePlaylist(id: string) {
    this.playlists.update(current => current.filter(p => p.id !== id));
    this.savePlaylists();
  }

  renamePlaylist(id: string, newName: string) {
    this.playlists.update(current => 
      current.map(p => p.id === id ? { ...p, name: newName } : p)
    );
    this.savePlaylists();
  }

  addSongToPlaylist(playlistId: string, song: Song) {
    this.playlists.update(current => 
      current.map(p => {
        if (p.id === playlistId) {
          return { ...p, songs: [...p.songs, song] };
        }
        return p;
      })
    );
    this.savePlaylists();
  }

  removeSongFromPlaylist(playlistId: string, songIndex: number) {
    this.playlists.update(current => 
      current.map(p => {
        if (p.id === playlistId) {
          const newSongs = [...p.songs];
          newSongs.splice(songIndex, 1);
          return { ...p, songs: newSongs };
        }
        return p;
      })
    );
    this.savePlaylists();
  }
}
