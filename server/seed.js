import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

const seedDB = async () => {
  const mongoUri = process.env.MONGO_DATABASE;

  if (!mongoUri) {
    console.error("Klaida: nenustatytas MONGO_DATABASE aplinkos kintamasis.");
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(mongoUri);
    console.log("Sėkmingai prisijungta prie MongoDB!");
    process.exitCode = 0;
  } catch (error) {
    console.error("Klaida jungiantis prie MongoDB:", error);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }
};

seedDB();
