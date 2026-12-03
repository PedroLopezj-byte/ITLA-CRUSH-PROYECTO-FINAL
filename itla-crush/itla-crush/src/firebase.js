import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBWdFhziMUvhFswOLdS3FvydBVadTOxrLY",
  authDomain: "tla-crush.firebaseapp.com",
  projectId: "tla-crush",
  storageBucket: "tla-crush.firebasestorage.app",
  messagingSenderId: "1045025434030",
  appId: "1:1045025434030:web:e2b0068664be44c0d7c03f",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
