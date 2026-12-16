const errorMessage = (error: unknown) =>
  typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
    ? error.message : 'An unexpected error occurred.';

export async function describeRecordSaveFailure(
  error: unknown,
  status: number | null,
  uploadedPath: string | null,
  remove: (path: string) => Promise<boolean>
): Promise<string> {
  let message = errorMessage(error);
  if (!uploadedPath) return message;

  const permissionRejected = status === 403 && typeof error === 'object' && error !== null &&
    'code' in error && error.code === '42501';
  if (permissionRejected) {
    const removed = await remove(uploadedPath);
    message += removed
      ? ' The newly uploaded attachment was removed.'
      : ` The uploaded attachment could not be removed from storage: ${uploadedPath}`;
  } else {
    message += ` The attachment was uploaded, but the record save could not be confirmed. Refresh the records before retrying; storage cleanup may be required: ${uploadedPath}`;
  }
  return message;
}
