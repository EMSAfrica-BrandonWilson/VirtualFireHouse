const staffReportPrefix = 'pdf_Staff_Record_';
const sourcePath = '/admin/register/staff/print-record';

export function storeStaffCvPdf(
  blob: Blob,
  key: string,
  storage: Storage = sessionStorage,
  objectUrls: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'> = URL
): void {
  const url = objectUrls.createObjectURL(blob);
  let stored = false;
  try {
    const store = (name: string, value: string) => {
      try {
        storage.setItem(name, value);
      } catch (error) {
        if (!(error instanceof DOMException) || error.name !== 'QuotaExceededError') throw error;
        const legacyKeys: string[] = [];
        for (let index = 0; index < storage.length; index++) {
          const candidate = storage.key(index);
          if (candidate?.startsWith(staffReportPrefix) && storage.getItem(candidate)?.startsWith('data:application/pdf')) {
            legacyKeys.push(candidate);
          }
        }
        for (const candidate of legacyKeys) storage.removeItem(candidate);
        try {
          storage.setItem(name, value);
        } catch (retryError) {
          if (retryError instanceof DOMException && retryError.name === 'QuotaExceededError') {
            throw new Error('Browser session storage is full. Close or clear unneeded reports and try again.');
          }
          throw retryError;
        }
      }
    };
    store(key, url);
    stored = true;
    store('pdf_source_section', sourcePath);
    store('pdf_source_path', sourcePath);
  } catch (error) {
    try {
      if (stored) storage.removeItem(key);
    } finally {
      objectUrls.revokeObjectURL(url);
    }
    throw error;
  }
}
