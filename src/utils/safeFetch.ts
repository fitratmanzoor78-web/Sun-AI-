export interface SafeFetchResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  errorText: string;
}

export async function safeFetchJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
  fallbackMessage = 'Please try again — SUN AI Assistant is right here to help you!'
): Promise<SafeFetchResult<T>> {
  try {
    const res = await fetch(input, init);
    const raw = await res.text();
    let parsed: (T & { error?: string; message?: string }) | null = null;

    if (raw && raw.trim().length > 0) {
      try {
        parsed = JSON.parse(raw) as T & { error?: string; message?: string };
      } catch {
        // Never leak "Unexpected token JSON" or HTML errors to users
        return {
          ok: false,
          status: res.status,
          data: null,
          errorText: fallbackMessage,
        };
      }
    }

    if (!res.ok) {
      const serverMsg =
        parsed && typeof parsed.error === 'string' && !/unexpected token|json/i.test(parsed.error)
          ? parsed.error
          : fallbackMessage;
      return {
        ok: false,
        status: res.status,
        data: parsed,
        errorText: serverMsg,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: parsed,
      errorText: '',
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      errorText: fallbackMessage,
    };
  }
}
