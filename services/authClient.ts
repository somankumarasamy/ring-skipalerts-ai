export interface AuthStatusResponse {
  authenticated: boolean;
  username?: string;
}

interface LoginResponse {
  success: boolean;
  error?: string;
}

const JSON_HEADERS = {
  'Content-Type': 'application/json'
};

async function parseJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function getAuthStatus(): Promise<AuthStatusResponse> {
  const response = await fetch('/api/auth/status', {
    method: 'GET',
    credentials: 'include'
  });

  if (!response.ok) {
    throw new Error('Failed to fetch auth status');
  }

  return parseJson<AuthStatusResponse>(response);
}

export async function loginJudge(username: string, password: string): Promise<void> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: JSON.stringify({ username, password })
  });

  const result = await parseJson<LoginResponse>(response);
  if (!response.ok || !result.success) {
    throw new Error(result.error || 'Login failed');
  }
}

export async function logoutJudge(): Promise<void> {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: JSON_HEADERS,
    body: '{}'
  });

  if (!response.ok) {
    throw new Error('Logout failed');
  }
}
