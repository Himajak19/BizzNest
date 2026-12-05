export class ApiError extends Error {
  status: number;
  code?: string;
  requiredPlan?: string;
  transactionCount?: number;

  constructor(
    message: string,
    status: number,
    extra?: { code?: string; requiredPlan?: string; transactionCount?: number }
  ) {
    super(message);
    this.status = status;
    this.code = extra?.code;
    this.requiredPlan = extra?.requiredPlan;
    this.transactionCount = extra?.transactionCount;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'BizzNest',
  };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : 'Request failed. Please try again.',
      res.status,
      {
        code: data.code,
        requiredPlan: data.requiredPlan,
        transactionCount: data.transactionCount,
      }
    );
  }
  return data as T;
}

export async function apiDownloadFile(
  path: string,
  token: string,
  fallbackFilename: string
): Promise<void> {
  const res = await fetch(path, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Requested-With': 'BizzNest',
    },
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(
      typeof data.error === 'string' ? data.error : 'Export failed. Please check your plan.',
      res.status,
      { code: data.code, requiredPlan: data.requiredPlan }
    );
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] || fallbackFilename;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
