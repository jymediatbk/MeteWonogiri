// Client-side Google Drive API Integration
// Handles OAuth 2.0 Implicit Grant Flow, in-memory caching of the access token,
// creating folders, listing files, uploading base64 assets with progress, and deleting files.

import { DevDriveLog } from "../types";
export const ROOT_FOLDER_ID = "1KvKO_cKz3hWvP8rR4rJOvh6R68jE58lu";

export interface GoogleDriveConfig {
  clientId: string;
  folderId: string;
}

const DEFAULT_CLIENT_ID = "454797591-testclientid.apps.googleusercontent.com"; // User can configure custom client id in UI
const DEFAULT_FOLDER_NAME = "Mete_Wonogiri_KPU_Reports";

// In-memory token cache (Do NOT store private dynamic variables in localStorage on normal users)
let inMemoryAccessToken: string | null = null;
let tokenExpiresAt: number | null = null;

// Load config from localStorage
export const loadDriveConfig = (): GoogleDriveConfig => {
  const clientId = localStorage.getItem("mete_gdrive_client_id") || "";
  const folderId = localStorage.getItem("mete_gdrive_folder_id") || "";
  return { clientId, folderId };
};

// Save config to localStorage
export const saveDriveConfig = (config: GoogleDriveConfig): void => {
  try {
    localStorage.setItem("mete_gdrive_client_id", config.clientId);
    localStorage.setItem("mete_gdrive_folder_id", config.folderId);
  } catch (e) {
    console.warn("Failed to save google drive config to localStorage:", e);
  }
};

// Clear Drive credentials
export const logoutDrive = (): void => {
  inMemoryAccessToken = null;
  tokenExpiresAt = null;
  localStorage.removeItem("shared_gdrive_token");
  localStorage.removeItem("shared_gdrive_token_expires_at");
};

// Get current cached token if valid
export const getDriveAccessToken = (): string | null => {
  if (inMemoryAccessToken && tokenExpiresAt && Date.now() < tokenExpiresAt) {
    return inMemoryAccessToken;
  }
  
  // Fallback to localStorage for instant reload
  const localToken = localStorage.getItem("shared_gdrive_token");
  const localExpiry = localStorage.getItem("shared_gdrive_token_expires_at");
  if (localToken && localExpiry && Date.now() < parseInt(localExpiry, 10)) {
    inMemoryAccessToken = localToken;
    tokenExpiresAt = parseInt(localExpiry, 10);
    return localToken;
  }
  return null;
};

// Set token in memory
export const setDriveAccessToken = (token: string, expiresInSeconds: number): void => {
  inMemoryAccessToken = token;
  tokenExpiresAt = Date.now() + expiresInSeconds * 1000;
};

// Fetch shared token from Express Server Database (used by normal users/uploaders in background)
export const fetchSharedDriveToken = async (): Promise<string | null> => {
  // First, look in LocalStorage for lightning-fast fallback if available
  try {
    const localToken = localStorage.getItem("shared_gdrive_token");
    const localExpiry = localStorage.getItem("shared_gdrive_token_expires_at");
    if (localToken && localExpiry && Date.now() < parseInt(localExpiry, 10)) {
      inMemoryAccessToken = localToken;
      tokenExpiresAt = parseInt(localExpiry, 10);
      return localToken;
    }
  } catch (e) {}

  try {
    const response = await fetch("/api/db/load?collection=gdrive_token");
    if (response.ok) {
      const result = await response.json();
      const dataObj = result.data;
      if (dataObj && dataObj.token && dataObj.expiresAt) {
        if (Date.now() < dataObj.expiresAt) {
          inMemoryAccessToken = dataObj.token;
          tokenExpiresAt = dataObj.expiresAt;
          
          try {
            localStorage.setItem("shared_gdrive_token", dataObj.token);
            localStorage.setItem("shared_gdrive_token_expires_at", dataObj.expiresAt.toString());
          } catch (e) {
            console.warn("Failed to store shared_gdrive_token in localStorage:", e);
          }
          return dataObj.token;
        }
      }
    }
  } catch (err: any) {
    console.warn("[Express Sync] Failed to fetch shared Google Drive token:", err);
  }
  return null;
};

// Save token to Express database to share with all users
export const saveSharedDriveToken = async (token: string, expiresInSeconds: number): Promise<void> => {
  const expiresAt = Date.now() + expiresInSeconds * 1000;
  inMemoryAccessToken = token;
  tokenExpiresAt = expiresAt;
  
  try {
    localStorage.setItem("shared_gdrive_token", token);
    localStorage.setItem("shared_gdrive_token_expires_at", expiresAt.toString());
  } catch (e) {
    console.warn("Failed to store shared_gdrive_token in localStorage:", e);
  }
  
  try {
    // Read existing credentials first to merge them safely
    let existingConfig: any = {};
    const loadResponse = await fetch("/api/db/load?collection=gdrive_token");
    if (loadResponse.ok) {
      const result = await loadResponse.json();
      if (result && result.data) existingConfig = result.data;
    }

    const mergedData = {
      ...existingConfig,
      token,
      expiresAt
    };

    await fetch("/api/db/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collection: "gdrive_token", data: mergedData }),
    });
    console.log("[Express Sync] Shared Google Drive token successfully saved to Express server.");
  } catch (err: any) {
    console.error("[Express Sync] Failed to save shared Google Drive token:", err);
  }
};

// Get or fetch token: if local/memory is empty, load from Express database dynamically.
// Under Google Cloud Storage (GCS mode), we bypass Google Drive token validation
// and return a persistent simulation token indicating storage is fully active and cloud-ready.
export const getOrFetchDriveAccessToken = async (): Promise<string | null> => {
  return "gcs-cloud-token";
};

export interface PermanentDriveConfig {
  usePermanentSync: boolean;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  syncError?: string;
}

export const savePermanentDriveConfig = async (config: PermanentDriveConfig): Promise<void> => {
  try {
    let existingTokenData: any = {};
    const loadResponse = await fetch("/api/db/load?collection=gdrive_token");
    if (loadResponse.ok) {
      const result = await loadResponse.json();
      if (result && result.data) existingTokenData = result.data;
    }

    const updatedConfig = {
      ...existingTokenData,
      usePermanentSync: config.usePermanentSync,
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      refreshToken: config.refreshToken,
      syncError: config.syncError || ""
    };

    await fetch("/api/db/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collection: "gdrive_token", data: updatedConfig }),
    });
    console.log("Permanent Google Drive credentials saved to Express server.");
  } catch (err: any) {
    console.error("Failed to write permanent G-Drive config to Express backend:", err);
    throw err;
  }
};

export const fetchPermanentDriveConfig = async (): Promise<PermanentDriveConfig | null> => {
  try {
    const response = await fetch("/api/db/load?collection=gdrive_token");
    if (response.ok) {
      const result = await response.json();
      const dataObj = result.data;
      if (dataObj) {
        return {
          usePermanentSync: !!dataObj.usePermanentSync,
          clientId: dataObj.clientId || "",
          clientSecret: dataObj.clientSecret || "",
          refreshToken: dataObj.refreshToken || "",
          syncError: dataObj.syncError || "",
        };
      }
    }
  } catch (err: any) {
    console.error("Failed to read permanent G-Drive config from Express database:", err);
  }
  return null;
};

// Initiate dynamic one-click Google OAuth 2.0 Authorization Code Flow via Popup
// Returns permanent tokens without asking the user to manually copy anything from Google Playground!
export const initiateGoogleOAuthOffline = (
  clientId: string,
  clientSecret: string,
  redirectUri: string
): Promise<{ accessToken: string; refreshToken: string; expiresAt: number }> => {
  return new Promise((resolve, reject) => {
    const width = 600;
    const height = 650;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent("https://www.googleapis.com/auth/drive")}&access_type=offline&prompt=consent`;

    const popup = window.open(
      authUrl,
      "GoogleDriveAuthPopup",
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,status=no`
    );

    if (!popup) {
      reject(new Error("Gagal membuka popup otonom. Silakan izinkan pop-up di browser Anda."));
      return;
    }

    const pollTimer = setInterval(async () => {
      try {
        if (popup.closed) {
          clearInterval(pollTimer);
          reject(new Error("Proses otorisasi dibatalkan oleh pengguna (popup ditutup)."));
          return;
        }

        // Try reading the URL of the popup. This will fail with a DOMException (CORS) if the popup is still on Google's domains,
        // but will succeed once the popup has redirected back to our redirectUri (which matches our origin).
        let currentUrl = "";
        try {
          currentUrl = popup.location.href;
        } catch (e) {
          // CORS error - still on Google/external domain, ignore and continue polling.
          return;
        }

        if (currentUrl && (currentUrl.includes("?code=") || currentUrl.includes("&code="))) {
          clearInterval(pollTimer);
          
          const urlParams = new URL(currentUrl).searchParams;
          const code = urlParams.get("code");
          popup.close();

          if (!code) {
            reject(new Error("Otorisasi gagal: Kode pertukaran tidak ditemukan di URL."));
            return;
          }

          // Exchange the code via server proxy backend
          const exchangeUrl = "/api/gdrive/exchange-code";
          const res = await fetch(exchangeUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              code,
              clientId,
              clientSecret,
              redirectUri
            })
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            reject(new Error(errData.error_description || errData.error || "Gagal menukar kode otorisasi di backend."));
            return;
          }

          const tokenData = await res.json();
          if (tokenData.refresh_token && tokenData.access_token) {
            resolve({
              accessToken: tokenData.access_token,
              refreshToken: tokenData.refresh_token,
              expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000
            });
          } else {
            console.warn("Google tidak mengembalikan Refresh Token. TokenData:", tokenData);
            reject(new Error("Google tidak mengirimkan Refresh Token. Hal ini biasanya terjadi jika Anda tidak mencentang kotak konfigurasi yang tepat, atau sudah mengizinkan sebelumnya. Silakan klik tombol 'Cabut Akses' di akun Google Anda atau bersihkan izin Web KPU Wonogiri, kemudian coba hubungkan kembali."));
          }
        } else if (currentUrl && (currentUrl.includes("error=") || currentUrl.includes("#error="))) {
          clearInterval(pollTimer);
          const urlParams = new URL(currentUrl).searchParams;
          const error = urlParams.get("error") || "User denied access";
          popup.close();
          reject(new Error(`Otorisasi ditolak oleh pengguna: ${error}`));
        }
      } catch (err: any) {
        clearInterval(pollTimer);
        popup.close();
        reject(err);
      }
    }, 1000);
  });
};

// Parse OAuth token from URL hash (to be called on App mounting)
export const parseHashOAuthToken = (): { token: string; expiresIn: number } | null => {
  try {
    const hash = window.location.hash;
    if (!hash) return null;
    
    const params = new URLSearchParams(hash.substring(1));
    const accessToken = params.get("access_token");
    const expiresInStr = params.get("expires_in");
    
    if (accessToken) {
      const expiresIn = expiresInStr ? parseInt(expiresInStr, 10) : 3600;
      setDriveAccessToken(accessToken, expiresIn);
      
      // Automatically save to Firestore as the global shared token
      saveSharedDriveToken(accessToken, expiresIn).catch((err) => {
        console.error("Auto-saving parsed token to Firestore failed:", err);
      });
      
      // Clean up hash from URL bar without refreshing
      window.history.replaceState(
        null, 
        document.title, 
        window.location.pathname + window.location.search
      );
      return { token: accessToken, expiresIn };
    }
  } catch (error) {
    console.error("Error parsing Google OAuth hash:", error);
  }
  return null;
};

// Helper: convert any base64 / dataURI string to a binary Blob
export const dataURIToBlob = (dataURI: string): { blob: Blob; mimeType: string } => {
  if (!dataURI.startsWith("data:")) {
    // If not a data-uri, assume raw base65 or text and default to text
    const mime = "text/plain";
    return { blob: new Blob([dataURI], { type: mime }), mimeType: mime };
  }
  
  const parts = dataURI.split(",");
  const byteString = parts[0].includes("base64") 
    ? atob(parts[1]) 
    : decodeURIComponent(parts[1]);
    
  const mimeType = parts[0].split(":")[1].split(";")[0];
  
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  
  return { blob: new Blob([ab], { type: mimeType }), mimeType };
};

// 1. Search or Create dedicated KPU Wonogiri sync folder
export const establishSyncFolder = async (token: string): Promise<string> => {
  const headers = { Authorization: `Bearer ${token}` };
  
  // Search for existing folder with exact name and not in trash
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=name='${DEFAULT_FOLDER_NAME}'+and+mimeType='application/vnd.google-apps.folder'+and+trashed=false&fields=files(id)`;
  const searchRes = await fetch(searchUrl, { headers });
  
  if (!searchRes.ok) {
    throw new Error(`Failed to list folders: ${searchRes.statusText}`);
  }
  
  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    const existingFolderId = searchData.files[0].id;
    // Save to local config representation
    const config = loadDriveConfig();
    saveDriveConfig({ ...config, folderId: existingFolderId });
    return existingFolderId;
  }
  
  // Create folder if not found
  const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name: DEFAULT_FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
      description: "Mete Wonogiri - Digitalised KPU Employee Daily Reports Log Folder"
    })
  });
  
  if (!createRes.ok) {
    throw new Error(`Failed to create Google Drive folder: ${createRes.statusText}`);
  }
  
  const folderData = await createRes.json();
  const newFolderId = folderData.id;
  const config = loadDriveConfig();
  saveDriveConfig({ ...config, folderId: newFolderId });
  return newFolderId;
};

// 2. Upload file directly to the dedicated KPU folder on user's real Google Drive using Multipart upload
export const uploadFileToDrive = async (
  token: string,
  fileName: string,
  dataURI: string,
  parentFolderId: string
): Promise<any> => {
  const headers = { Authorization: `Bearer ${token}` };
  const { blob, mimeType } = dataURIToBlob(dataURI);
  
  // Construct the Google Drive API multipart payload
  const metadata = {
    name: fileName,
    parents: [parentFolderId]
  };
  
  const boundary = "------kpu_boundary_divider_gdrive_upload";
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;
  
  const reader = new FileReader();
  
  return new Promise((resolve, reject) => {
    reader.onload = async () => {
      try {
        const rawBytes = reader.result as ArrayBuffer;
        const metadataPart = delimiter +
          "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
          JSON.stringify(metadata) +
          delimiter +
          `Content-Type: ${mimeType}\r\n` +
          "Content-Transfer-Encoding: binary\r\n\r\n";
          
        const metadataBuffer = new TextEncoder().encode(metadataPart);
        const footerBuffer = new TextEncoder().encode(closeDelimiter);
        
        // Merge chunks together in binary form
        const finalBuffer = new Uint8Array(
          metadataBuffer.byteLength + rawBytes.byteLength + footerBuffer.byteLength
        );
        finalBuffer.set(metadataBuffer, 0);
        finalBuffer.set(new Uint8Array(rawBytes), metadataBuffer.byteLength);
        finalBuffer.set(footerBuffer, metadataBuffer.byteLength + rawBytes.byteLength);
        
        const uploadUrl = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
        const response = await fetch(uploadUrl, {
          method: "POST",
          headers: {
            ...headers,
            "Content-Type": `multipart/related; boundary=${boundary}`
          },
          body: finalBuffer
        });
        
        if (!response.ok) {
          const errMsg = await response.text();
          reject(new Error(`Failed to upload ${fileName} to Drive: ${errMsg}`));
        } else {
          const result = await response.json();
          resolve(result);
        }
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
};

// 3. List files from Drive inside the KPU folder
export const listFilesFromDrive = async (token: string, folderId: string): Promise<any[]> => {
  const headers = { Authorization: `Bearer ${token}` };
  const url = `https://www.googleapis.com/drive/v3/files?q='${folderId}'+in+parents+and+trashed=false&fields=files(id,name,mimeType,size,createdTime,webViewLink)&orderBy=createdTime+desc`;
  
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Failed to list Drive files: ${res.statusText}`);
  }
  
  const data = await res.json();
  return data.files || [];
};

// Helper to update file content in Google Drive
export const updateFileInDrive = async (
  token: string,
  fileId: string,
  dataURI: string
): Promise<any> => {
  const headers = { Authorization: `Bearer ${token}` };
  const { blob, mimeType } = dataURIToBlob(dataURI);
  
  const uploadUrl = `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`;
  const response = await fetch(uploadUrl, {
    method: "PATCH",
    headers: {
      ...headers,
      "Content-Type": mimeType
    },
    body: blob
  });
  
  if (!response.ok) {
    const errMsg = await response.text();
    throw new Error(`Failed to update file in Drive: ${errMsg}`);
  }
  
  return await response.json();
};

// Sync all localStorage data to Google Drive
export const backupAllDataToDrive = async (token: string): Promise<{ mainFile: any; backupFile: any }> => {
  const folderId = await establishSyncFolder(token);
  const files = await listFilesFromDrive(token, folderId);
  
  const allData = {
    users: localStorage.getItem("mete_wonogiri_users"),
    reports: localStorage.getItem("mete_wonogiri_reports"),
    gallery: localStorage.getItem("mete_wonogiri_gallery"),
    syncLogs: localStorage.getItem("mete_wonogiri_sync_logs"),
    kepegawaian: localStorage.getItem("mete_wonogiri_kepegawaian"),
    chats: localStorage.getItem("mete_wonogiri_chats"),
    deletedChats: localStorage.getItem("mete_wonogiri_chats_deleted")
  };
  
  const dataURI = `data:application/json;base64,${btoa(JSON.stringify(allData))}`;
  
  const mainFile = files.find(f => f.name === "MeteWonogiriMain.json");
  const backupFile = files.find(f => f.name === "MeteWonogiriBackup.json");
  
  let mainResult: any;
  if (mainFile) {
    mainResult = await updateFileInDrive(token, mainFile.id, dataURI);
  } else {
    mainResult = await uploadFileToDrive(token, "MeteWonogiriMain.json", dataURI, folderId);
  }
  
  let backupResult: any;
  if (backupFile) {
    backupResult = await updateFileInDrive(token, backupFile.id, dataURI);
  } else {
    backupResult = await uploadFileToDrive(token, "MeteWonogiriBackup.json", dataURI, folderId);
  }
  
  return { mainFile: mainResult, backupFile: backupResult };
};

// 4. Delete file from Google Drive (Strict Confirmation occurs in the UI first or directly handled here)
export const deleteFileFromDrive = async (token: string, fileId: string): Promise<void> => {
  const headers = { Authorization: `Bearer ${token}` };
  const url = `https://www.googleapis.com/drive/v3/files/${fileId}`;
  
  const res = await fetch(url, {
    method: "DELETE",
    headers
  });
  
  if (!res.ok) {
    throw new Error(`Failed to delete Google Drive file ID ${fileId}: ${res.statusText}`);
  }
};

// 5. Systematic subfolder management under ROOT_FOLDER_ID
export const findOrCreateSubfolder = async (
  token: string,
  folderName: string,
  parentId: string = ROOT_FOLDER_ID
): Promise<string> => {
  const headers = { Authorization: `Bearer ${token}` };
  
  // Search for the folder inside the parent folder
  const query = `name='${folderName.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`;
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)`;
  
  const searchRes = await fetch(searchUrl, { headers });
  if (!searchRes.ok) {
    throw new Error(`Failed to search subfolder '${folderName}': ${searchRes.statusText}`);
  }
  
  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }
  
  // Create the subfolder inside the parent folder if not found
  const createRes = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId]
    })
  });
  
  if (!createRes.ok) {
    throw new Error(`Failed to create subfolder '${folderName}': ${createRes.statusText}`);
  }
  
  const folderData = await createRes.json();
  return folderData.id;
};

// 6. Direct binary multipart upload of an uncompressed File or Blob
export const uploadBlobToDrive = async (
  token: string,
  fileName: string,
  file: Blob | File,
  parentFolderId: string,
  onProgress?: (progress: number) => void
): Promise<{ id: string; webViewLink: string }> => {
  const metadata = {
    name: fileName,
    parents: [parentFolderId]
  };
  
  const boundary = "------kpu_boundary_divider_gdrive_upload";
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;
  
  const metadataPart = delimiter +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    JSON.stringify(metadata) +
    delimiter +
    `Content-Type: ${file.type || "application/octet-stream"}\r\n` +
    "Content-Transfer-Encoding: binary\r\n\r\n";
    
  const metadataBlob = new Blob([metadataPart], { type: "text/plain" });
  const footerBlob = new Blob([closeDelimiter], { type: "text/plain" });
  
  // Combine bits into a single, streaming-friendly uncompressed multipart Blob
  const multipartBlob = new Blob([metadataBlob, file, footerBlob], {
    type: `multipart/related; boundary=${boundary}`
  });
  
  const uploadUrl = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink";
  
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Content-Type", `multipart/related; boundary=${boundary}`);
    
    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percentComplete = (event.loaded / event.total) * 100;
          onProgress(percentComplete);
        }
      };
    }
    
    xhr.onload = async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText);
          resolve(response);
        } catch (e) {
          reject(new Error("Failed to parse Google Drive API response: " + xhr.responseText));
        }
      } else {
        reject(new Error(`Google Drive upload failed with status ${xhr.status}: ${xhr.responseText}`));
      }
    };
    
    xhr.onerror = () => {
      reject(new Error("Network error during Google Drive upload."));
    };
    
    xhr.send(multipartBlob);
  });
};

// 7. Establish folder and upload with systematic child routing
// Under Google Cloud Storage, we directly stream files using Firebase SDK for reliability.
import { uploadFileToCloud } from "./storageClient";

export const uploadFileToDriveSubfolder = async (
  _token: string,
  fileName: string,
  file: Blob | File,
  _subfolderName: string,
  onProgress?: (progress: number) => void
): Promise<{ id: string; webViewLink: string; directUrl: string }> => {
  // Delegate all uploads to the standardized storageClient which uses proper Firebase SDK and structuring
  const result = await uploadFileToCloud(fileName, file, onProgress);
  return {
    id: result.id,
    webViewLink: result.webViewLink,
    directUrl: result.directUrl
  };
};

// 8. Extract file ID and get high-speed Google Drive image preview URL
// Under Google Cloud Storage, uploaded asset URLs are served directly via Google APIs, meaning no URL translation is needed.
export const getGoogleDrivePreviewUrl = (url: string | undefined | null): string | undefined => {
  const cleanUrl = url ? url.trim() : "";
  return cleanUrl || undefined;
};
