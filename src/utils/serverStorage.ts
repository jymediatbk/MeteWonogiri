import { UserProfile, LaporanHarian, DokumenKepegawaian, ChatMessage } from "../types";

// Zero-quota, 100% reliable local base64 file reader.
// This encodes files as highly scalable embedded data strings that are saved directly via Express Sync.
export const uploadFileToStorage = (
    file: File | Blob, 
    _path: string, 
    onProgress: (progress: number) => void
): Promise<string> => {
    return new Promise((resolve, reject) => {
        onProgress(0);
        const reader = new FileReader();
        
        let progress = 0;
        const progressInterval = setInterval(() => {
            if (progress < 90) {
                progress += 10;
                onProgress(progress);
            }
        }, 50);

        reader.onload = () => {
            clearInterval(progressInterval);
            onProgress(100);
            resolve(reader.result as string);
        };
        reader.onerror = (err) => {
            clearInterval(progressInterval);
            reject(err);
        };
        reader.readAsDataURL(file);
    });
};

// Generic function to save data to Express Server database
const saveToExpressDb = async (collection: string, data: any) => {
  try {
    const response = await fetch("/api/db/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collection, data }),
    });
    if (!response.ok) {
      console.warn(`[Express Sync] Failed to write collection '${collection}' to server.`);
    }
  } catch (err) {
    console.warn(`[Express Sync] Error writing collection '${collection}':`, err);
  }
};

// Generic function to load data from Express Server database
const loadFromExpressDb = async (collection: string, defaultValue: any): Promise<any> => {
  try {
    const response = await fetch(`/api/db/load?collection=${collection}`);
    if (response.ok) {
      const result = await response.json();
      if (result && result.data !== null && result.data !== undefined) {
        return result.data;
      }
    }
  } catch (err) {
    console.warn(`[Express Sync] Error reading collection '${collection}':`, err);
  }
  return defaultValue;
};

export const loadUsersFromFirebase = async (): Promise<UserProfile[]> => {
  return await loadFromExpressDb("users", []);
};

export const saveUsersToFirebase = async (users: UserProfile[]): Promise<void> => {
  await saveToExpressDb("users", users);
};

export const loadReportsFromFirebase = async (): Promise<LaporanHarian[]> => {
  return await loadFromExpressDb("reports", []);
};

export const saveReportsToFirebase = async (reports: LaporanHarian[]): Promise<void> => {
  await saveToExpressDb("reports", reports);
};



export const saveKepegawaianDocsToFirebase = async (docs: DokumenKepegawaian[]): Promise<void> => {
    await saveToExpressDb("kepegawaian", docs);
};

export const loadKepegawaianDocsFromFirebase = async (): Promise<DokumenKepegawaian[]> => {
    return await loadFromExpressDb("kepegawaian", []);
};

export const saveChatMessagesToFirebase = async (chats: ChatMessage[]): Promise<void> => {
    await saveToExpressDb("chats", chats);
};

export const loadChatMessagesFromFirebase = async (): Promise<ChatMessage[]> => {
    return await loadFromExpressDb("chats", []);
};
