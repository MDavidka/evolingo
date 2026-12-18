export enum PermissionStatus {
  GRANTED = 'granted',
  UNDETERMINED = 'undetermined',
  DENIED = 'denied',
}

export enum MediaType {
  photo = 'photo',
  video = 'video',
  audio = 'audio',
}

export enum AssetField {
  URI = 'uri',
  WIDTH = 'width',
  HEIGHT = 'height',
  CREATION_TIME = 'creationTime',
}

export async function getPermissionsAsync() {
  return { granted: false, status: PermissionStatus.UNDETERMINED };
}

export async function requestPermissionsAsync() {
  return { granted: false, status: PermissionStatus.UNDETERMINED };
}

export class Query {
  eq(_field: unknown, _value: unknown) {
    return this;
  }
  limit(_n: number) {
    return this;
  }
  orderBy(_field: unknown, _dir?: unknown) {
    return this;
  }
  async exe(): Promise<{ id: string; uri: string }[]> {
    return [];
  }
}

export async function getAssetsAsync() {
  return { assets: [] as { id: string; uri: string }[], hasNextPage: false };
}
