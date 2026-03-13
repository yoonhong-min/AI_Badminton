export function saveToken(token: string) {
  localStorage.setItem('accessToken', token);
}

export function removeToken() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('user');
}

export function saveUser(user: object) {
  localStorage.setItem('user', JSON.stringify(user));
}

export function getUser(): { id: number; name: string; email: string; role: string } | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

export function isLoggedIn(): boolean {
  return !!localStorage.getItem('accessToken');
}

export function isAdmin(): boolean {
  const user = getUser();
  return user?.role === 'ADMIN';
}
