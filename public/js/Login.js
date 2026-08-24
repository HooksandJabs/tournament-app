 // public/js/login.js
import "/src/firebase/config.js"; // ensure this initializes app/auth and exports auth
import { auth } from "/src/firebase/config.js";
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
} from "firebase/auth";

const form = document.getElementById("login-form");
const email = document.getElementById("email");
const password = document.getElementById("password");
const errorEl = document.getElementById("error");
const googleBtn = document.getElementById("google");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";
  try {
    await signInWithEmailAndPassword(auth, email.value, password.value);
    location.href = "/"; // or wherever your app’s home is
  } catch (e) {
    errorEl.textContent = e.message;
  }
});

googleBtn.addEventListener("click", async () => {
  errorEl.textContent = "";
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
    location.href = "/";
  } catch (e) {
    errorEl.textContent = e.message;
  }
});

onAuthStateChanged(auth, (user) => {
  if (user) console.log("Signed in:", user.uid);
});
