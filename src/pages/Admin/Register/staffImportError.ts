const messageFromValue = (value: unknown): string | null => {
  if (typeof value === 'string') return value || null;
  if (!value || typeof value !== 'object') return null;
  if ('error' in value) {
    const message = messageFromValue(value.error);
    if (message) return message;
  }
  if ('message' in value && typeof value.message === 'string') return value.message || null;
  return null;
};

export const getStaffImportErrorMessage = async (error: unknown, data: unknown): Promise<string | null> => {
  const dataMessage = messageFromValue(data);
  if (dataMessage) return dataMessage;

  if (error && typeof error === 'object' && 'context' in error && error.context instanceof Response) {
    const response = error.context;
    try {
      const body = await response.clone().text();
      if (body) {
        try {
          const parsed: unknown = JSON.parse(body);
          const message = messageFromValue(parsed);
          if (message) return message;
        } catch (parseError) {
          if (!(parseError instanceof SyntaxError)) throw parseError;
          return body;
        }
      }
    } catch (readError) {
      console.warn('Unable to read the staff function error response:', readError);
    }
  }

  return messageFromValue(error);
};
