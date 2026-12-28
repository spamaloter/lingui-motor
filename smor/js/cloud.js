// Cliente da API do site (mesma origem). Erros saem como {code}: network, unauthorized, wrong, exists…
export function cloudApi({fetch: f = (...a) => globalThis.fetch(...a), base = ''} = {}) {
  async function call(method, path, body, token) {
    const headers = {'content-type': 'application/json'};
    if (token) headers.authorization = 'Bearer ' + token;
    let res;
    try {
      res = await f(base + path, {method, headers, body: body === undefined ? undefined : JSON.stringify(body)});
    } catch { throw {code: 'network'}; }
    let data = null;
    try { data = await res.json(); } catch { /* resposta sem JSON */ }
    if (!res.ok) throw {code: data?.error || (res.status === 401 ? 'unauthorized' : 'server'), status: res.status};
    return data;
  }
  return {
    signup: (email, password) => call('POST', '/api/signup', {email, password}),
    login: (email, password) => call('POST', '/api/login', {email, password}),
    logout: token => call('POST', '/api/logout', {}, token),
    me: token => call('GET', '/api/me', undefined, token),
    remote: token => ({
      list: async () => (await call('GET', '/api/progress', undefined, token)).items ?? {},
      saveMany: items => call('PUT', '/api/progress', {items}, token),
    }),
  };
}
