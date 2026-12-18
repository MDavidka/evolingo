export async function requestPermissionsAsync() {
  return { granted: false, status: 'undetermined' as const };
}

export async function getAssetsAsync() {
  return { assets: [] as { id: string; uri: string }[], hasNextPage: false };
}
