import * as ImagePicker from 'expo-image-picker';
import { cleanServerUrl, readImageText } from './server';

const PHOTO_OPTIONS = { mediaTypes: ['images'], quality: 0.7, base64: true };

// Returns the photo as base64, or null when the user cancels.
export const takePhoto = async () => {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('CAMERA_DENIED');
  }
  const result = await ImagePicker.launchCameraAsync(PHOTO_OPTIONS);
  return result.canceled ? null : result.assets[0].base64;
};

export const choosePhoto = async () => {
  const result = await ImagePicker.launchImageLibraryAsync(PHOTO_OPTIONS);
  return result.canceled ? null : result.assets[0].base64;
};

export const recognizeText = async (photo, serverUrl) =>
  (await readImageText(photo, cleanServerUrl(serverUrl))).trim();
