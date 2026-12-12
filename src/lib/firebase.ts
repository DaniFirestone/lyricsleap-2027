
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  projectId: "lyricsleap-2027",
  appId: "1:164402919948:web:5c56bd88eb8defbc5d0c29",
  apiKey: "AIzaSyDMqbfYj4zYk5PFCC5bd-zQC-2MOXrwcRM",
  authDomain: "lyricsleap-2027.firebaseapp.com",
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);

export { app, db };
