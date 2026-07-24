import { Injectable } from '@angular/core';
import { Song } from '../components/song-list.component';
import { ID3Writer } from 'browser-id3-writer';

export interface Playlist {
  id: string;
  name: string;
  songIds: string[];
  createdAt: number;
}

@Injectable({
  providedIn: 'root'
})
export class StorageService {
  private dbName = 'MusicPlayerDB';
  private storeName = 'songs';
  private playlistStoreName = 'playlists';
  private dbVersion = 2; // Incremented for playlists
  private db: IDBDatabase | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.initDB();
    }
  }

  private initPromise: Promise<void> | null = null;

  private initDB(): Promise<void> {
    if (typeof window === 'undefined') return Promise.resolve();
    if (this.db) return Promise.resolve();
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = (event) => {
        console.error('Database error:', (event.target as any).error);
        this.initPromise = null;
        reject((event.target as any).error);
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(this.playlistStoreName)) {
          db.createObjectStore(this.playlistStoreName, { keyPath: 'id' });
        }
      };
    });
    
    return this.initPromise;
  }

  async saveSong(song: Song, file: Blob): Promise<void> {
    await this.initDB();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      
      // We store the Song metadata AND the file Blob
      // We create a separate object for storage to avoid modifying the runtime Song object too much
      const storageItem = {
        ...song,
        fileBlob: file,
        // Ensure we don't store the blob URL as it expires
        url: '' 
      };

      const request = store.put(storageItem);

      request.onsuccess = () => resolve();
      request.onerror = (e) => reject((e.target as any).error);
    });
  }

  async updateSongMetadata(song: Song): Promise<Blob> {
    await this.initDB();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      
      const getRequest = store.get(song.id);
      
      getRequest.onsuccess = async () => {
          const existingItem = getRequest.result;
          if (existingItem) {
              let currentBlob = existingItem.fileBlob;
              
              // Process ID3 editing if it's an MP3 file
              if (song.fileType && song.fileType.toLowerCase().includes('mp3') && typeof ID3Writer !== 'undefined') {
                  try {
                      // Important: the async await here will auto-close the current transaction.
                      // That's fine, we will start a new transaction to save the modified payload.
                      const arrayBuffer = await currentBlob.arrayBuffer();
                      const writer = new ID3Writer(arrayBuffer);
                      
                      if (song.title) writer.setFrame('TIT2', song.title);
                      if (song.artist) writer.setFrame('TPE1', [song.artist]);
                      if (song.album) writer.setFrame('TALB', song.album);
                      if (song.year) writer.setFrame('TYER', parseInt(song.year, 10) || new Date().getFullYear());
                      if (song.genre) writer.setFrame('TCON', [song.genre]);
                      
                      if (song.coverUrl && song.coverUrl.startsWith('data:image')) {
                          try {
                              const res = await fetch(song.coverUrl);
                              const imgBuffer = await res.arrayBuffer();
                              writer.setFrame('APIC', {
                                  type: 3,
                                  data: imgBuffer,
                                  description: 'Cover'
                              });
                          } catch(e) { console.warn("Failed embedding image", e); }
                      }
                      
                      writer.addTag();
                      currentBlob = writer.getBlob();
                  } catch (e) {
                      console.error('Failed to embed ID3 tags, falling back to db metadata only', e);
                  }
              }

              const updatedItem = {
                  ...existingItem,
                  ...song,
                  fileBlob: currentBlob,
                  url: '' 
              };
              
              // Start a new transaction because the previous one might have closed during the async operations
              try {
                  const putTx = this.db!.transaction([this.storeName], 'readwrite');
                  const putStore = putTx.objectStore(this.storeName);
                  const putRequest = putStore.put(updatedItem);
                  
                  putRequest.onsuccess = () => resolve(currentBlob);
                  putRequest.onerror = (e) => reject((e.target as any).error);
              } catch (e) {
                  reject(e);
              }
          } else {
              reject(new Error("Song not found in storage"));
          }
      };
      getRequest.onerror = (e) => reject((e.target as any).error);
    });
  }

  async getAllSongs(): Promise<{ song: Song, file: Blob }[]> {
    await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        const results = request.result;
        const mapped = results.map((item: any) => {
            const { fileBlob, ...songData } = item;
            // Recreate the URL for the session
            // Ensure fileBlob is valid
            let blob = fileBlob;
            
            if (!(blob instanceof Blob)) {
                try {
                    blob = new Blob([fileBlob]);
                } catch (e) {
                    console.error("Invalid blob in storage", e);
                    return null;
                }
            }
            
            // Filter out empty blobs which cause NotSupportedError
            if (blob.size === 0) {
                console.warn(`Skipping empty file for song: ${songData.title}`);
                return null;
            }
            
            const url = URL.createObjectURL(blob);
            const song = { ...songData, url } as Song;
            return { song, file: blob };
        }).filter((x: any) => x !== null);
        
        resolve(mapped);
      };
      request.onerror = (e) => reject((e.target as any).error);
    });
  }

  async deleteSong(id: string): Promise<void> {
    await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = (e) => reject((e.target as any).error);
    });
  }
  
  async clearLibrary(): Promise<void> {
      await this.initDB();
      return new Promise((resolve, reject) => {
          const transaction = this.db!.transaction([this.storeName], 'readwrite');
          const store = transaction.objectStore(this.storeName);
          const request = store.clear();
          request.onsuccess = () => resolve();
          request.onerror = (e) => reject((e.target as any).error);
      });
  }

  // --- Playlist Methods ---

  async getPlaylists(): Promise<Playlist[]> {
    await this.initDB();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.playlistStoreName], 'readonly');
      const store = transaction.objectStore(this.playlistStoreName);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = (e) => reject((e.target as any).error);
    });
  }

  async savePlaylist(playlist: Playlist): Promise<void> {
    await this.initDB();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.playlistStoreName], 'readwrite');
      const store = transaction.objectStore(this.playlistStoreName);
      const request = store.put(playlist);

      request.onsuccess = () => resolve();
      request.onerror = (e) => reject((e.target as any).error);
    });
  }

  async deletePlaylist(id: string): Promise<void> {
    await this.initDB();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.playlistStoreName], 'readwrite');
      const store = transaction.objectStore(this.playlistStoreName);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = (e) => reject((e.target as any).error);
    });
  }
}
