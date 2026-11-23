export type OfflineShellStatus = 'unsupported' | 'preparing' | 'ready' | 'failed';

export interface OfflineManifest {
  version: string;
  shellUrl: string;
  assets: string[];
}

/** Ready only when the versioned cache holds the shell page and every manifest asset. */
export function shellReadiness(manifest: OfflineManifest, cachedUrls: string[]): 'ready' | 'preparing' {
  const have = new Set(cachedUrls);
  return [manifest.shellUrl, ...manifest.assets].every((url) => have.has(url)) ? 'ready' : 'preparing';
}

export function shellWorkerUrl(manifest: Pick<OfflineManifest, 'version'>): string {
  return `/sw.js?v=${encodeURIComponent(manifest.version)}`;
}

/**
 * The manifest could not be fetched (no network, or the server is unreachable). A worker only takes control after its whole
 * shell was stored, so a controlling worker means the shell is ready; without one the preparation did fail.
 */
export function statusWhenManifestUnavailable(args: { controlled: boolean }): OfflineShellStatus {
  return args.controlled ? 'ready' : 'failed';
}
