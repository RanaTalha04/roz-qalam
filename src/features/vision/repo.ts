import { db } from '../../data/db';
import { all, make, put, remove } from '../../data/store';
import { shrinkPhoto, STORAGE_LIMIT_BYTES } from './image';

export async function addWords(text: string) {
  const count = (await all('vision_items')).length;
  await put('vision_items', make('vision_items', { kind: 'words', text: text.trim(), photo_path: null, size_bytes: 0, sort: count }));
}

export async function photoBytesUsed(): Promise<number> {
  return (await all('vision_items')).reduce((n, v) => n + (v.kind === 'photo' ? v.size_bytes : 0), 0);
}

export async function addPhoto(file: File, caption: string) {
  const blob = await shrinkPhoto(file);
  if ((await photoBytesUsed()) + blob.size > STORAGE_LIMIT_BYTES) throw new Error('Photo space is full. Remove a photo first.');
  const count = (await all('vision_items')).length;
  const item = make('vision_items', { kind: 'photo', text: caption.trim(), photo_path: null, size_bytes: blob.size, sort: count });
  // Photo bytes and the record are saved together on this device first.
  await db.transaction('rw', [db.photos, db.vision_items, db.outbox], async () => {
    await db.photos.put({ id: item.id, blob, uploaded: false });
    await put('vision_items', item);
  });
  return item;
}

export async function removeVision(id: string) {
  await remove('vision_items', id);
  await db.photos.delete(id);
}
