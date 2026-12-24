import { createContext, useContext, useEffect, useState } from 'react';
import {
  authenticateWithBiometrics,
  changePassword,
  createAccount,
  getAccount,
  isBiometricAvailable,
  isBiometricEnabled,
  saveBiometricEnabled,
  verifyPassword,
} from './auth';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [status, setStatus] = useState('loading');
  const [username, setUsername] = useState(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabledState] = useState(false);

  useEffect(() => {
    const init = async () => {
      const account = await getAccount();
      setBiometricAvailable(await isBiometricAvailable());
      setBiometricEnabledState(await isBiometricEnabled());
      if (account) {
        setUsername(account.username);
        setStatus('loggedOut');
      } else {
        setStatus('noAccount');
      }
    };
    init();
  }, []);

  const signUp = async (name, password) => {
    const account = await createAccount(name, password);
    setUsername(account.username);
    setStatus('loggedIn');
  };

  const signIn = async (name, password) => {
    const ok = await verifyPassword(name, password);
    if (ok) {
      setStatus('loggedIn');
    }
    return ok;
  };

  const signInWithBiometrics = async () => {
    const result = await authenticateWithBiometrics('FindMyDocs girişi');
    if (result.success) {
      setStatus('loggedIn');
    }
    return result;
  };

  const signOut = () => setStatus('loggedOut');

  const setBiometricEnabled = async (enabled) => {
    if (enabled) {
      const { success } = await authenticateWithBiometrics(
        'Cihaz kilidiyle girişi etkinleştir'
      );
      if (!success) {
        return false;
      }
    }
    await saveBiometricEnabled(enabled);
    setBiometricEnabledState(enabled);
    return true;
  };

  return (
    <AuthContext.Provider
      value={{
        status,
        username,
        biometricAvailable,
        biometricEnabled,
        signUp,
        signIn,
        signInWithBiometrics,
        signOut,
        changePassword,
        setBiometricEnabled,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
