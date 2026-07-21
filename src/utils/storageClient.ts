// Server-side backed Cloud Storage upload client with Direct Firebase Storage Client fallback
// Communicates with /api/upload-file or uploads directly via Firebase Storage client SDK

import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { storage } from "../lib/firebase";
import { generateThumbnail, resizeImageFile } from "./imageUtils";

export const uploadFileToCloud = async (
  fileName: string,
  file: Blob | File,
  onProgress?: (progress: number) => void
): Promise<{ id: string; webViewLink: string; directUrl: string; thumbUrl?: string }> => {
  let thumbUrl: string | undefined = undefined;

  // Extract user info for structured storage
  let userFolder = "Umum/Umum_GCS";
  try {
    const profileStr = localStorage.getItem("mete_wonogiri_user_profile");
    if (profileStr) {
      const uObj = JSON.parse(profileStr);
      if (uObj && uObj.id) {
        let role = "Pegawai";
        if (uObj.id === "superadmin" || uObj.isSuperadmin) {
            role = "Superadmin";
        } else if (uObj.jabatan === "Operator") {
            role = "Operator";
        } else if (uObj.jabatan === "Pegawai Pendukung") {
            role = "Pegawai_Pendukung";
        } else if (uObj.jabatan === "Admin" || uObj.jabatan === "Sekretaris" || uObj.jabatan === "Kepala Subbagian") {
            role = "Admin";
        }
        userFolder = `${role}/${uObj.id}`;
      }
    }
  } catch (e) {
    console.warn("Failed to parse user profile for storage structuring");
  }

  // Extract file extension and sanitize base name
  const fileExtMatches = fileName.match(/\.[0-9a-z]+$/i);
  const ext = fileExtMatches ? fileExtMatches[0] : "";
  const nameWithoutExt = fileName.replace(ext, "");
  const safeName = nameWithoutExt.replace(/[^a-z0-9]/gi, '_').substring(0, 50).toLowerCase();

  let subFolder = "Umum";
  const nameLower = fileName.toLowerCase();
  if (nameLower.includes("presensi")) {
    subFolder = "Presensi";
  } else if (nameLower.includes("facereg") || nameLower.includes("wajah") || nameLower.includes("profil")) {
    subFolder = "Profil_Wajah";
  } else if (nameLower.includes("sertifikat") || nameLower.includes("kompetensi")) {
    subFolder = "Sertifikat";
  } else if (nameLower.includes("lampiran") || nameLower.includes("chat")) {
    subFolder = "Chat_Internal";
  } else if (nameLower.includes("surat") || nameLower.includes("st_")) {
    subFolder = "Surat_Tugas";
  } else if (nameLower.includes("laporan") || nameLower.includes("report")) {
    subFolder = "Laporan";
  } else if (nameLower.includes("arsip")) {
    subFolder = "Arsip";
  } else {
    if (ext.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
      subFolder = "Gambar";
    } else if (ext.match(/\.(pdf|doc|docx|xls|xlsx|ppt|pptx)$/i)) {
      subFolder = "Dokumen";
    } else if (ext.match(/\.(mp4|avi|mov)$/i)) {
      subFolder = "Video";
    }
  }

  // Create date-based folder
  const today = new Date();
  const dateFolder = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const timestamp = Date.now();

  const fileDetailPath = `${userFolder}/${subFolder}/${dateFolder}`;

  try {
    // 1. Firebase Client-Side Storage SDK Upload (Primary Method)
    if (onProgress) onProgress(5);
    
    // Attempt to generate and upload thumbnail in parallel for images
    if (file.type.startsWith("image/")) {
      try {
        const thumbBlob = await generateThumbnail(file, 400, 400);
        // Thumbnails from generateThumbnail are always jpeg, so we can use .jpg
        const thumbUniqueName = `${fileDetailPath}/thumb_${safeName}_${timestamp}.webp`;
        const thumbStorageRef = ref(storage, thumbUniqueName);
        
        const thumbUploadTask = uploadBytesResumable(thumbStorageRef, thumbBlob);
        thumbUrl = await new Promise<string>((resolveThumb, rejectThumb) => {
          thumbUploadTask.on(
            "state_changed",
            null,
            rejectThumb,
            async () => {
              const url = await getDownloadURL(thumbUploadTask.snapshot.ref);
              resolveThumb(url);
            }
          );
        });
        console.log(`[Firebase Client SDK] Thumbnail upload successful: ${thumbUrl}`);
      } catch (e) {
        console.warn("Thumbnail upload failed", e);
      }
    }

    // Resize main image if it's an image (Max HD 1920x1080)
    let uploadFile = file;
    let finalExt = ext;
    if (file.type.startsWith("image/") && file instanceof File) {
      try {
        const resizedFile = await resizeImageFile(file, 1920, 1080);
        uploadFile = resizedFile;
        finalExt = ".webp"; // resizedFile uses webp
      } catch (err) {
        console.warn("Failed to resize main image, uploading original", err);
      }
    }

    // Format the main file path preserving original extension (or webp if resized)
    const uniqueName = `${fileDetailPath}/${safeName}_${timestamp}${finalExt}`;
    const storageRef = ref(storage, uniqueName);
    const uploadTask = uploadBytesResumable(storageRef, uploadFile);

    const directUrl = await new Promise<string>((resolveTask, rejectTask) => {
      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const progress = Math.round(
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100
          );
          if (onProgress) onProgress(progress);
        },
        (error) => {
          rejectTask(error);
        },
        async () => {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolveTask(url);
        }
      );
    });

    console.log(`[Firebase Client SDK] Direct upload successful: ${directUrl}`);
    return {
      id: uniqueName,
      webViewLink: directUrl,
      directUrl: directUrl,
      thumbUrl,
    };
  } catch (clientError) {
    console.error("Direct Client SDK upload failed.", clientError);
    throw clientError;
  }
};

export const deleteFileFromCloud = async (fileName: string): Promise<void> => {
  try {
    // Attempt frontend deletion using SDK directly
    const fileRef = ref(storage, fileName);
    await deleteObject(fileRef);
    console.log(`[Firebase Form] File deleted successfully from storage: ${fileName}`);
  } catch (error: any) {
    console.error("Direct delete failed.", error);
    throw error;
  }
};
