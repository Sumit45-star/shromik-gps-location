
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyC5ni3ejQ85DURLtRzsIrB5i78vZEvS6i8",
  authDomain: "shromik-feec4.firebaseapp.com",
  projectId: "shromik-feec4",
  storageBucket: "shromik-feec4.firebasestorage.app",
  messagingSenderId: "968249384122",
  appId: "1:968249384122:web:1f891f4c7a9829828eb683",
  measurementId: "G-3E0NN3RX4R"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export default app;
