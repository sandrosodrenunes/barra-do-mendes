const storageKey = 'barra:portal-session';
const fiveMinutes = 5 * 60 * 1000;

export function createPortalSession(auth) {
  const now = Date.now();
  const tokenExpiry = Number(auth.expires_at) * 1000;
  return {
    access_token: auth.access_token,
    name: auth.user?.user_metadata?.full_name,
    expiresAt: tokenExpiry > 0 ? Math.min(now + fiveMinutes, tokenExpiry) : now + fiveMinutes
  };
}

export function savePortalSession(session) {
  try {
    if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // O login permanece disponível em memória se o navegador bloquear o armazenamento.
  }
}

export function restorePortalSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(storageKey));
    if (session && typeof session.access_token === 'string' && session.access_token
      && Number.isFinite(session.expiresAt) && session.expiresAt > Date.now()) return session;
  } catch {
    // Dados ausentes, inválidos ou armazenamento indisponível.
  }
  savePortalSession(null);
  return null;
}
