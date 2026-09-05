import { apiFetch, parseJson } from "./client";

export type ImageKitAuth = {
  publicKey: string;
  signature: string;
  expire: number;
  token: string;
  folder: string;
  urlEndpoint?: string;
};

/** Mint a folder-bound ImageKit signature. Folder must be allowlisted on foundary-be. */
export async function getImageKitAuth(folder: string): Promise<ImageKitAuth> {
  const authRes = await apiFetch(
    `/api/imagekit/auth?folder=${encodeURIComponent(folder)}`
  );
  const auth = await parseJson<ImageKitAuth>(authRes);
  if (!auth.publicKey || !auth.signature || !auth.token || !auth.expire) {
    throw new Error("Upload auth failed.");
  }
  return { ...auth, folder: auth.folder || folder };
}
