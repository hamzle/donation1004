let client;

async function getClient() {
  if (client) return client;
  const response = await fetch('/runtime-config.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Supabase 설정을 불러올 수 없습니다. node server.js로 실행하세요.');
  const config = await response.json();
  if (!window.supabase?.createClient) throw new Error('Supabase 라이브러리를 불러올 수 없습니다.');
  client = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { detectSessionInUrl: false },
  });
  return client;
}

export async function currentUser() {
  const supabase = await getClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

export async function accessToken() {
  const supabase = await getClient();
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session?.access_token || null;
}

export async function signUp(email, password, nickname) {
  const supabase = await getClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { nickname },
      emailRedirectTo: `${window.location.origin}/?verified=1`,
    },
  });
  if (error) throw error;
  return data;
}

export async function signIn(email, password) {
  const supabase = await getClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const supabase = await getClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function profile() {
  const supabase = await getClient();
  const { data, error } = await supabase.from('profiles').select('nickname, email, points').single();
  if (error) throw error;
  return data;
}
