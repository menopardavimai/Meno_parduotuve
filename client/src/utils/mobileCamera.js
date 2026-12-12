import { Capacitor } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";

export const isNativeMobileApp = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const captureOrPickArtworkPhoto = async () => {
  const image = await Camera.getPhoto({
    quality: 85,
    width: 1600,
    height: 1600,
    allowEditing: false,
    resultType: CameraResultType.Uri,
    source: CameraSource.Prompt,
    promptLabelHeader: "Pasirinkite nuotrauką",
    promptLabelPhoto: "Rinktis iš galerijos",
    promptLabelPicture: "Fotografuoti kamera",
    promptLabelCancel: "Atšaukti",
  });

  if (!image?.webPath) {
    throw new Error("Nepavyko gauti nuotraukos kelio.");
  }

  const response = await fetch(image.webPath);
  const blob = await response.blob();
  const format = image.format || "jpeg";
  const mimeType = blob.type || `image/${format}`;
  const fileName = `artwork-${Date.now()}.${format}`;

  return new File([blob], fileName, { type: mimeType });
};
