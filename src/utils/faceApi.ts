import * as faceapi from '@vladmandic/face-api';

const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';

let isModelsLoaded = false;
let isModelsLoading = false;

export const loadModels = async (): Promise<void> => {
  if (isModelsLoaded) return;
  if (isModelsLoading) {
    // Basic wait if it's currently loading
    return new Promise(resolve => {
      const interval = setInterval(() => {
        if (isModelsLoaded) {
          clearInterval(interval);
          resolve();
        }
      }, 500);
    });
  }
  
  isModelsLoading = true;
  try {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
    ]);
    isModelsLoaded = true;
  } catch (error) {
    console.error("Failed to load faceapi models", error);
    throw new Error("Gagal mengunduh model deteksi wajah. Pastikan koneksi internet stabil.");
  } finally {
    isModelsLoading = false;
  }
};

export const getFaceDescriptor = async (imageElement: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement): Promise<Float32Array | null> => {
  if (!isModelsLoaded) {
    await loadModels();
  }
  
  const detection = await faceapi.detectSingleFace(imageElement, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptor();
    
  if (detection) {
    return detection.descriptor;
  }
  return null;
};

export const compareFaces = (descriptor1: Float32Array | number[], descriptor2: Float32Array | number[]): number => {
  // Returns euclidean distance. Lower is better. Typically < 0.6 is a match for this model.
  const d1 = new Float32Array(Object.values(descriptor1));
  const d2 = new Float32Array(Object.values(descriptor2));
  return faceapi.euclideanDistance(d1, d2);
};
