// src/utils/cloudinaryUpload.js
import axios from 'axios';

// ✅ Pour Create React App - préfixe REACT_APP_
const CLOUD_NAME = process.env.REACT_APP_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.REACT_APP_CLOUDINARY_UPLOAD_PRESET;

// Aucune journalisation de la configuration ni des réponses (P-34, B-36)
export const uploadToCloudinary = async (file) => {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error('Configuration Cloudinary manquante. Vérifiez votre fichier .env');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('folder', 'an-nour');
  formData.append('tags', 'payment_receipt');

  try {
    const response = await axios.post(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      }
    );

    return {
      success: true,
      url: response.data.secure_url,
      publicId: response.data.public_id,
      assetId: response.data.asset_id,
      format: response.data.format,
      size: response.data.bytes
    };

  } catch (error) {
    return {
      success: false,
      error: error.response?.data?.error?.message || error.message
    };
  }
};
