// src/firebase.js
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBhPil4DHjnBYZAmOWP4spg3jf-VDxoxlM",
  authDomain: "peanutpuq-21dd0.firebaseapp.com",
  projectId: "peanutpuq-21dd0",
  storageBucket: "peanutpuq-21dd0.firebasestorage.app",
  messagingSenderId: "652066996722",
  appId: "1:652066996722:web:18665f0552a319d41cab6b",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export { db };
