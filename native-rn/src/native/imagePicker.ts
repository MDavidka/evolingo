import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

export interface ImagePickerAsset {
  uri: string;
  width?: number;
  height?: number;
  fileName?: string | null;
  fileSize?: number;
  mimeType?: string;
}

export interface ImagePickerResult {
  canceled: boolean;
  assets: ImagePickerAsset[] | null;
}

export async function requestMediaLibraryPermissionsAsync() {
  return { granted: true, status: 'granted' as const };
}

export async function requestCameraPermissionsAsync() {
  return { granted: true, status: 'granted' as const };
}

export async function launchImageLibraryAsync(_options?: Record<string, unknown>): Promise<ImagePickerResult> {
  const res = await launchImageLibrary({ mediaType: 'photo' });
  if (res.didCancel || !res.assets?.length) {
    return { canceled: true, assets: null };
  }
  return {
    canceled: false,
    assets: res.assets
      .filter((a) => !!a.uri)
      .map((a) => ({
        uri: a.uri as string,
        width: a.width,
        height: a.height,
        fileName: a.fileName,
        fileSize: a.fileSize,
        mimeType: a.type,
      })),
  };
}

export async function launchCameraAsync(_options?: Record<string, unknown>): Promise<ImagePickerResult> {
  const res = await launchCamera({ mediaType: 'photo' });
  if (res.didCancel || !res.assets?.length) {
    return { canceled: true, assets: null };
  }
  return {
    canceled: false,
    assets: res.assets
      .filter((a) => !!a.uri)
      .map((a) => ({
        uri: a.uri as string,
        width: a.width,
        height: a.height,
        fileName: a.fileName,
        fileSize: a.fileSize,
        mimeType: a.type,
      })),
  };
}
