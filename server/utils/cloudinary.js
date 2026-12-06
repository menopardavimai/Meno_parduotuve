import { v2 as cloudinary } from "cloudinary";
import dotenv from "dotenv";

dotenv.config();

const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
  process.env;

cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
});

export const uploadBufferToCloudinary = (buffer, folder = "meno-erdve") => {
  return new Promise((resolve, reject) => {
    if (!buffer || (Buffer.isBuffer(buffer) && buffer.length === 0)) {
      return reject(new Error("Trūksta įkeliamo failo buferio."));
    }

    if (
      !CLOUDINARY_CLOUD_NAME ||
      !CLOUDINARY_API_KEY ||
      !CLOUDINARY_API_SECRET
    ) {
      return reject(
        new Error("Trūksta Cloudinary aplinkos kintamųjų konfigūracijos."),
      );
    }

    let settled = false;
    const finishResolve = (value) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    const finishReject = (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) return finishReject(error);
        if (!result?.secure_url) {
          return finishReject(
            new Error("Cloudinary negrąžino įkelto failo nuorodos."),
          );
        }
        return finishResolve(result);
      },
    );

    stream.on("error", finishReject);
    stream.end(buffer);
  });
};

export default cloudinary;
