export interface Photo {
  readonly id: string;
  readonly author: string;
  readonly width: number;
  readonly height: number;
}

export function isPhoto(value: unknown): value is Photo {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p['id'] === 'string' &&
    /^\d{1,10}$/.test(p['id']) &&
    typeof p['author'] === 'string' &&
    p['author'].trim().length > 0 &&
    typeof p['width'] === 'number' &&
    Number.isFinite(p['width']) &&
    p['width'] > 0 &&
    typeof p['height'] === 'number' &&
    Number.isFinite(p['height']) &&
    p['height'] > 0
  );
}

export function photoUrl(photo: Photo, maxSize = 1600): string {
  const scale = Math.min(1, maxSize / Math.max(photo.width, photo.height));
  return `https://picsum.photos/id/${photo.id}/${Math.max(1, Math.round(photo.width * scale))}/${Math.max(1, Math.round(photo.height * scale))}`;
}
