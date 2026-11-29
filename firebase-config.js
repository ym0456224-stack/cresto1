import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

// استبدل هذه القيم ببيانات مشروعك من Firebase Console -> Project Settings
export const firebaseConfig = {
  apiKey: "AIzaSyDVAN-is4o0hSXx6M8e4iVN_xihprimtjM",
  authDomain: "cresto-de4b8.firebaseapp.com",
  projectId: "cresto-de4b8",
  storageBucket: "cresto-de4b8.firebasestorage.app",
  messagingSenderId: "68341921144",
  appId: "1:68341921144:web:0ca320fb74b6accd48848d",
  measurementId: "G-Z960P9PTRB"
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(
  (val) => typeof val === "string" && val.trim() !== "" && !val.startsWith("YOUR_")
);

const app = isFirebaseConfigured
  ? getApps().length
    ? getApps()[0]
    : initializeApp(firebaseConfig)
  : null;

export const db = app ? getFirestore(app) : null;
export const auth = app ? getAuth(app) : null;