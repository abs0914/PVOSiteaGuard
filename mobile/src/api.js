// API client for the pairing app. JWT stored in AsyncStorage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const BASE =
  Constants.expoConfig?.extra?.apiBaseUrl || 'https://siteguard.philvirtualoffice.com';

export async function getToken() {
  return AsyncStorage.getItem('pvo_token');
}

export async function setToken(token) {
  await AsyncStorage.setItem('pvo_token', token);
}

export async function clearToken() {
  await AsyncStorage.removeItem('pvo_token');
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = await getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* ignore non-JSON */
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}
