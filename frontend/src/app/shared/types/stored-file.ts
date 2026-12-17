/** Mirrors the backend StoredFileDto. `url` is signed and expires after a few minutes. */
export interface StoredFile {
  id: string;
  ownerType: string;
  ownerId: string;
  purpose: 'AVATAR' | 'LOGO' | 'PHOTO' | 'DOCUMENT';
  originalName: string;
  contentType: string;
  sizeBytes: number;
  position: number;
  url: string;
}
