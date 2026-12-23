const ownerKey = 'vfh_pdf_cache_owner_v1';
type GuestDocument = { userId: string; url: string };
const guestDocuments = new Map<string, GuestDocument>();
let activeOwner: string | null = null;

export const pdfOwner = (userId: string | null, role: string | null) => JSON.stringify([userId, role]);

export function synchronizePdfOwner(owner: string): void {
  let previous = activeOwner;
  try {
    previous = sessionStorage.getItem(ownerKey) ?? previous;
  } catch {
    previous = activeOwner;
  }
  if (previous !== owner) {
    for (const document of guestDocuments.values()) URL.revokeObjectURL(document.url);
    guestDocuments.clear();
    try {
      for (const key of Object.keys(sessionStorage)) {
        if (!key.startsWith('pdf_') || key === 'pdf_source_path' || key === 'pdf_source_section') continue;
        const value = sessionStorage.getItem(key);
        if (value?.startsWith('blob:')) URL.revokeObjectURL(value);
        sessionStorage.removeItem(key);
      }
      sessionStorage.setItem(ownerKey, owner);
    } catch {
      activeOwner = owner;
      return;
    }
  }
  activeOwner = owner;
}

export function registerGuestPdf(userId: string, url: string): string {
  if (!userId || !url.startsWith('blob:')) throw new Error('A verified user and generated PDF are required.');
  const key = `pdf_guest_${crypto.randomUUID()}`;
  guestDocuments.set(key, { userId, url });
  return key;
}

export function getGuestPdf(key: string, userId: string): string | null {
  const document = guestDocuments.get(key);
  return document?.userId === userId ? document.url : null;
}

export function removeGuestPdf(key: string): void {
  const document = guestDocuments.get(key);
  if (document) URL.revokeObjectURL(document.url);
  guestDocuments.delete(key);
}
