import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const ACCOUNT_KEY = 'findmydocs_account';
const BIOMETRIC_KEY = 'findmydocs_biometric';
const HASH_ROUNDS = 500;
const CANCEL_ERRORS = ['user_cancel', 'system_cancel', 'app_cancel'];

export const MIN_PASSWORD = 6;

const toHex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const hashPassword = async (password, salt) => {
  let hash = password;
  for (let i = 0; i < HASH_ROUNDS; i++) {
    hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      salt + hash
    );
  }
  return hash;
};

const normalizeUsername = (username) => username.trim().toLowerCase();

export const getAccount = async () => {
  const raw = await SecureStore.getItemAsync(ACCOUNT_KEY);
  return raw ? JSON.parse(raw) : null;
};

export const createAccount = async (username, password) => {
  const salt = toHex(await Crypto.getRandomBytesAsync(16));
  const hash = await hashPassword(password, salt);
  const account = { username: username.trim(), salt, hash };
  await SecureStore.setItemAsync(ACCOUNT_KEY, JSON.stringify(account));
  return account;
};

export const verifyPassword = async (username, password) => {
  const account = await getAccount();
  if (!account) {
    return false;
  }
  if (normalizeUsername(account.username) !== normalizeUsername(username)) {
    return false;
  }
  const hash = await hashPassword(password, account.salt);
  return hash === account.hash;
};

// Returns false when the current password is wrong. A new salt is generated each time.
export const changePassword = async (currentPassword, newPassword) => {
  const account = await getAccount();
  if (!account || !(await verifyPassword(account.username, currentPassword))) {
    return false;
  }
  await createAccount(account.username, newPassword);
  return true;
};

export const isBiometricAvailable = async () => {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  return hasHardware && isEnrolled;
};

export const authenticateWithBiometrics = async (promptMessage) => {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Vazgeç',
  });
  return {
    success: result.success,
    cancelled: !result.success && CANCEL_ERRORS.includes(result.error),
  };
};

export const isBiometricEnabled = async () =>
  (await SecureStore.getItemAsync(BIOMETRIC_KEY)) === 'true';

export const saveBiometricEnabled = async (enabled) => {
  await SecureStore.setItemAsync(BIOMETRIC_KEY, enabled ? 'true' : 'false');
};
