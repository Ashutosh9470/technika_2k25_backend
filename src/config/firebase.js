const admin = require('firebase-admin');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');

dotenv.config();

// Initialize Firebase Admin SDK
let serviceAccount;

// 1. Try loading from Environment Variable
try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    // Simple check to see if it's the placeholder
    if (process.env.FIREBASE_SERVICE_ACCOUNT.includes('...')) {
      console.warn('Warning: FIREBASE_SERVICE_ACCOUNT in .env appears to be the default placeholder.');
    } else {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    }
  }
} catch (error) {
  console.error('Error parsing FIREBASE_SERVICE_ACCOUNT from .env:', error.message);
}

// 2. Try loading from local file (src/config/serviceAccountKey.json)
if (!serviceAccount) {
  const serviceAccountPath = path.join(__dirname, 'serviceAccountKey.json');
  if (fs.existsSync(serviceAccountPath)) {
    try {
      serviceAccount = require(serviceAccountPath);
      console.log('Loaded Firebase credentials from src/config/serviceAccountKey.json');
    } catch (error) {
      console.error('Error loading serviceAccountKey.json:', error.message);
    }
  }
}

if (serviceAccount) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
} else {
  console.error("\n[CRITICAL ERROR] Firebase Service Account not found!");
  console.error("Please do ONE of the following:");
  console.error("1. Paste the JSON content into FIREBASE_SERVICE_ACCOUNT in .env (ensure it is a valid single-line JSON string).");
  console.error("2. OR place your 'serviceAccountKey.json' file in 'src/config/' directory.\n");

  // Initialize with application default to prevent immediate crash on import, 
  // though operations will fail if not in a cloud environment.
  try {
    admin.initializeApp();
    console.warn("Initialized with Application Default Credentials (may fail locally if not logged in via gcloud).");
  } catch (e) {
    // If even that fails, we are in trouble.
  }
}

const db = admin.firestore();

module.exports = { admin, db };
