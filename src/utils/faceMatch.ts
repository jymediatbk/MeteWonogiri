import * as faceapi from '@vladmandic/face-api';

let modelsLoaded = false;
let isInitializing = false;

export const initFaceApi = async () => {
  if (modelsLoaded) return;
  if (isInitializing) {
    // Wait until initialization is complete
    while (!modelsLoaded) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return;
  }
  
  isInitializing = true;
  try {
    const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights/';
    
    // We only load the models we need for Face Recognition
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
    ]);
    modelsLoaded = true;
  } catch (error) {
    console.error("Gagal memuat model Face API:", error);
    throw new Error("Gagal memuat model deteksi wajah. Pastikan koneksi internet stabil.");
  } finally {
    isInitializing = false;
  }
};

const loadImageToHtmlElement = async (imageUrl: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "Anonymous"; // Crucial for loading from external URLs/Firebase
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error("Gagal memuat gambar untuk dianalisis: " + imageUrl));
    img.src = imageUrl;
  });
};

export const compareFaces = async (referenceImageUrl: string, probeImageUrl: string): Promise<string> => {
  if (!referenceImageUrl || referenceImageUrl === "data:," || referenceImageUrl === "data:image/jpeg;base64,") {
     return "Error: Foto profil tidak valid";
  }
  if (!probeImageUrl || probeImageUrl === "data:," || probeImageUrl === "data:image/jpeg;base64,") {
     return "Error: Foto presensi tidak valid";
  }

  try {
    await initFaceApi();

    const [refImg, probeImg] = await Promise.all([
      loadImageToHtmlElement(referenceImageUrl),
      loadImageToHtmlElement(probeImageUrl)
    ]);

    // Detect single face in both images
    const refDetection = await faceapi.detectSingleFace(refImg).withFaceLandmarks().withFaceDescriptor();
    const probeDetection = await faceapi.detectSingleFace(probeImg).withFaceLandmarks().withFaceDescriptor();

    if (!refDetection) {
      return "Error: Wajah tidak terdeteksi pada Foto Profil (Referensi)";
    }
    if (!probeDetection) {
      return "Error: Wajah tidak terdeteksi pada Foto Presensi (Probe)";
    }

    // Compare descriptors
    const distance = faceapi.euclideanDistance(refDetection.descriptor, probeDetection.descriptor);
    
    // 0.6 is a common threshold for face-api.js. Lower is stricter.
    const isMatch = distance < 0.55; 

    return isMatch ? "Sesuai" : "Tidak Sesuai";
  } catch (error: any) {
    console.error("Error saat membandingkan wajah:", error);
    return "Error (Face-API)";
  }
};
