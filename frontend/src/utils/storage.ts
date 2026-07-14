import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  USER_EMAIL: 'user_email',
  USER_ROLE: 'user_role',
  ACCESS_TOKEN: 'access_token',
} as const;

export const storeSession = async (email: string, role: string, token: string): Promise<void> => {
  await AsyncStorage.setItem(KEYS.USER_EMAIL, email);
  await AsyncStorage.setItem(KEYS.USER_ROLE, role);
  await AsyncStorage.setItem(KEYS.ACCESS_TOKEN, token);
};

export const getSession = async (): Promise<{ email: string; role: string; token: string } | null> => {
  const email = await AsyncStorage.getItem(KEYS.USER_EMAIL);
  const role = await AsyncStorage.getItem(KEYS.USER_ROLE);
  if (email && role) return { email, role, token: '' };
  return null;
};

export const clearSession = async (): Promise<void> => {
  await AsyncStorage.multiRemove([KEYS.USER_EMAIL, KEYS.USER_ROLE, KEYS.ACCESS_TOKEN]);
};

export const getToken = async (): Promise<string | null> => {
  return AsyncStorage.getItem(KEYS.ACCESS_TOKEN);
};

export const getEmail = async (): Promise<string | null> => {
  return AsyncStorage.getItem(KEYS.USER_EMAIL);
};

export const getRole = async (): Promise<string | null> => {
  return AsyncStorage.getItem(KEYS.USER_ROLE);
};
