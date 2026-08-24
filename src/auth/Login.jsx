// src/auth/Login.jsx
import { useState } from "react";
import { auth } from "../firebase/config";
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";

export default function Login({ onSuccess }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");

  const doEmailLogin = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      const { user } = await signInWithEmailAndPassword(auth, email, pw);
      onSuccess?.(user);
    } catch (e) {
      setErr(e.message);
    }
  };

  const doGoogle = async () => {
    setErr("");
    try {
      const provider = new GoogleAuthProvider();
      const { user } = await signInWithPopup(auth, provider);
      onSuccess?.(user);
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <div style={{ maxWidth: 360, margin: "2rem auto" }}>
      <h2>Sign in</h2>
      <form onSubmit={doEmailLogin}>
        <label>Email</label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
        <label>Password</label>
        <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" required />
        <button type="submit">Sign in</button>
      </form>
      <button onClick={doGoogle} style={{ marginTop: 12 }}>Continue with Google</button>
      {err && <p style={{ color: "crimson" }}>{err}</p>}
    </div>
  );
}

