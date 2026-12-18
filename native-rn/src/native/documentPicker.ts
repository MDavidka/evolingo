import { pick, types } from '@react-native-documents/picker';

export interface DocumentPickerAsset {
  uri: string;
  name: string;
  size?: number | null;
  mimeType?: string | null;
}

export interface DocumentPickerResult {
  canceled: boolean;
  assets: DocumentPickerAsset[] | null;
}

export async function getDocumentAsync(_options?: {
  type?: string | string[];
  copyToCacheDirectory?: boolean;
  multiple?: boolean;
}): Promise<DocumentPickerResult> {
  try {
    const res = await pick({ type: [types.allFiles] });
    return {
      canceled: false,
      assets: res.map((item) => ({
        uri: item.uri,
        name: item.name ?? 'document',
        size: item.size,
        mimeType: item.type,
      })),
    };
  } catch {
    return { canceled: true, assets: null };
  }
}
