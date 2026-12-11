import { Capacitor } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";

export const isNativeMobileApp = () => Capacitor.isNativePlatform();

export const captureOrPickArtworkPhoto = async () => {
  try {
    if (Capacitor.isNativePlatform()) {
      const permissions = await Camera.checkPermissions();
      if (permissions.camera === "denied" || permissions.photos === "denied") {
        await Camera.requestPermissions({ permissions: ["camera", "photos"] });
      }
    }

    const photo = await Camera.getPhoto({
      quality: 85,
      allowEditing: true,
      resultType: CameraResultType.Uri,
      source: CameraSource.Prompt,
      width: 1600,
      correctOrientation: true,
      promptLabelHeader: "Kūrinio nuotrauka",
      promptLabelPhoto: "Pasirinkti iš galerijos",
      promptLabelPicture: "Fotografuoti dabar",
      promptLabelCancel: "Atšaukti",
    });

    if (!photo?.webPath) return null;

    const response = await fetch(photo.webPath);
    const blob = await response.blob();
    const ext = photo.format || "jpeg";
    const mimeType = blob.type || `image/${ext}`;
    const fileName = `kurinys_${Date.now()}.${ext}`;

    return new File([blob], fileName, { type: mimeType });
  } catch (err) {
    const msg = String(err?.message || "").toLowerCase();
    // Jei vartotojas pats uždarė kameros langą – klaidos nerodome
    if (msg.includes("cancel")) {
      return null;
    }
    throw err;
  }
};
