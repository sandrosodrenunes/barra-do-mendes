const projectUrl = 'https://ysdhvvewndwemtpozvtu.supabase.co';
const publishableKey = 'sb_publishable_rz5suEFz9BbpKp7jCdPOsQ_Q8MERr90';

export const residentAccountsEnabled = true;

export async function checkSupabaseConnection() {
  const response = await fetch(new URL('/auth/v1/health', projectUrl), {
    headers: { apikey: publishableKey },
    cache: 'no-store',
    signal: AbortSignal.timeout(6000)
  });

  if (!response.ok) return false;
  const health = await response.json();
  return health.name === 'GoTrue' && typeof health.version === 'string';
}

async function request(path, { token, data, method = 'GET', json = method !== 'POST' } = {}) {
  const headers = { apikey: publishableKey };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch(new URL(path, projectUrl), {
    method, headers, body: data && JSON.stringify(data), cache: 'no-store',
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) {
    const error = new Error('Falha na solicitação ao Supabase.');
    error.status = response.status;
    throw error;
  }
  if (json && response.status !== 204) return response.json();
}

export function signIn(email, password) {
  return request('/auth/v1/token?grant_type=password', { method: 'POST', json: true, data: { email, password } });
}

export async function getPoll(id, token) {
  const filter = 'eq.' + encodeURIComponent(id);
  const [poll] = await request('/rest/v1/polls?select=status&id=' + filter, { token });
  if (!poll) return null;
  const [options, votes] = await Promise.all([
    request('/rest/v1/poll_options?select=option_id,label&order=option_id&poll_id=' + filter, { token }),
    request('/rest/v1/poll_votes?select=option_id&poll_id=' + filter, { token })
  ]);
  return { ...poll, options, vote: votes[0]?.option_id };
}

export function submitVote(pollId, optionId, token) {
  return request('/rest/v1/poll_votes', {
    token, method: 'POST', data: { poll_id: pollId, option_id: optionId }
  });
}

export function registerAccount(email, password, profile) {
  return request('/auth/v1/signup', {
    method: 'POST', json: true, data: { email, password, data: profile }
  });
}

export function sendRecoveryCode(email) {
  return request('/auth/v1/recover', { method: 'POST', data: { email } });
}

export function verifyEmailCode(email, code, type) {
  return request('/auth/v1/verify', {
    method: 'POST', json: true, data: { email, token: code, type }
  });
}

export function updatePassword(token, password) {
  return request('/auth/v1/user', { method: 'PUT', token, data: { password } });
}

export function getPublicPollSummaries() {
  return request('/rest/v1/rpc/poll_public_summary');
}
