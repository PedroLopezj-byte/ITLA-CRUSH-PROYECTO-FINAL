import { useEffect, useState } from "react";
import {
  onAuthStateChanged, signOut,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
} from "firebase/auth";
import {
  collection, doc, setDoc, addDoc, onSnapshot, query, where, serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "./firebase";

// Firebase Auth usa correo; el "usuario" se convierte en un correo interno.
const toEmail = (u) => `${u.trim().toLowerCase()}@itlacrush.app`;

const errorMsg = (code) => ({
  "auth/email-already-in-use": "Ese usuario ya existe.",
  "auth/weak-password": "La clave debe tener al menos 6 caracteres.",
  "auth/invalid-credential": "Usuario o clave incorrectos.",
  "auth/invalid-email": "Usuario inválido (usa letras, números, . _ -).",
  "permission-denied": "No tienes permiso para esa acción.",
}[code] || "Ocurrió un error. Intenta de nuevo.");

/* ---------- Autenticación (registro + inicio de sesión) ---------- */
function AuthForm({ onDone }) {
  const [modo, setModo] = useState("login");
  const [f, setF] = useState({ usuario: "", clave: "", nombre: "", apellido: "" });
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const enviar = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^[a-zA-Z0-9._-]{3,20}$/.test(f.usuario.trim()))
      return setError("Usuario: 3-20 caracteres (letras, números, . _ -).");
    setCargando(true);
    try {
      if (modo === "registro") {
        if (!f.nombre.trim() || !f.apellido.trim()) throw { code: "x", msg: "Nombre y apellido son requeridos." };
        const cred = await createUserWithEmailAndPassword(auth, toEmail(f.usuario), f.clave);
        await setDoc(doc(db, "users", cred.user.uid), {
          usuario: f.usuario.trim(), nombre: f.nombre.trim(), apellido: f.apellido.trim(),
        });
      } else {
        await signInWithEmailAndPassword(auth, toEmail(f.usuario), f.clave);
      }
      onDone();
    } catch (err) {
      setError(err.msg || errorMsg(err.code));
    } finally {
      setCargando(false);
    }
  };

  return (
    <form className="card" onSubmit={enviar}>
      <h2>{modo === "login" ? "Iniciar sesión" : "Crear cuenta"}</h2>
      {modo === "registro" && (
        <>
          <input placeholder="Nombre" value={f.nombre} onChange={set("nombre")} required />
          <input placeholder="Apellido" value={f.apellido} onChange={set("apellido")} required />
        </>
      )}
      <input placeholder="Usuario" value={f.usuario} onChange={set("usuario")} required />
      <input type="password" placeholder="Clave" value={f.clave} onChange={set("clave")} required />
      {error && <p className="error">{error}</p>}
      <button disabled={cargando}>{cargando ? "..." : modo === "login" ? "Entrar" : "Registrarme"}</button>
      <p className="link" onClick={() => { setError(""); setModo(modo === "login" ? "registro" : "login"); }}>
        {modo === "login" ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
      </p>
    </form>
  );
}

/* ---------- Formulario de confesión ---------- */
function ConfesionForm({ usuario, usuarios }) {
  const [destSel, setDestSel] = useState("");
  const [otro, setOtro] = useState("");
  const [publica, setPublica] = useState(true); // marcado por defecto
  const [anonima, setAnonima] = useState(false);
  const [cuerpo, setCuerpo] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setError(""); setOk(false);
    const destinatario = destSel === "OTRO" ? otro.trim() : destSel;
    if (!destinatario) return setError("El destinatario es requerido.");
    if (!cuerpo.trim()) return setError("Escribe tu declaración.");
    try {
      await addDoc(collection(db, "confesiones"), {
        destinatario,
        publica,
        autor: anonima ? null : usuario, // solo se guarda el autor si NO es anónima
        cuerpo: cuerpo.trim(),
        createdAt: serverTimestamp(),
      });
      setDestSel(""); setOtro(""); setCuerpo(""); setPublica(true); setAnonima(false);
      setOk(true);
    } catch (err) {
      setError(errorMsg(err.code));
    }
  };

  return (
    <form className="card" onSubmit={enviar}>
      <h2>💌 Haz tu confesión</h2>
      <label>Destinatario</label>
      <select value={destSel} onChange={(e) => setDestSel(e.target.value)} required>
        <option value="" disabled>Selecciona...</option>
        {usuarios.map((u) => (
          <option key={u.id} value={`${u.nombre} ${u.apellido}`}>
            {u.nombre} {u.apellido} (@{u.usuario})
          </option>
        ))}
        <option value="OTRO">OTRO</option>
      </select>
      {destSel === "OTRO" && (
        <input placeholder="Nombre de tu crush" value={otro} onChange={(e) => setOtro(e.target.value)} required />
      )}
      <textarea rows="4" placeholder="Tu declaración de amor..." value={cuerpo}
        onChange={(e) => setCuerpo(e.target.value)} required />
      <label className="check">
        <input type="checkbox" checked={publica} onChange={(e) => setPublica(e.target.checked)} />
        Declaración pública (visible para todos; si la desmarcas, solo la ven usuarios con sesión)
      </label>
      <label className="check">
        <input type="checkbox" checked={anonima} onChange={(e) => setAnonima(e.target.checked)} />
        Enviar de forma anónima
      </label>
      {error && <p className="error">{error}</p>}
      {ok && <p className="ok">¡Declaración enviada! 💘</p>}
      <button>Publicar</button>
    </form>
  );
}

/* ---------- Lista de confesiones ---------- */
function Feed({ items }) {
  if (!items.length) return <p className="vacio">Aún no hay declaraciones. ¡Sé el primero! 💕</p>;
  return items.map((c) => (
    <article key={c.id} className="card confesion">
      <header>
        <strong>Para: {c.destinatario}</strong>
        {!c.publica && <span className="badge">🔒 Privada</span>}
      </header>
      <p>{c.cuerpo}</p>
      <footer>
        De: {c.autor ? `@${c.autor}` : "Anónimo"} ·{" "}
        {c.createdAt ? c.createdAt.toDate().toLocaleString("es-DO") : "enviando..."}
      </footer>
    </article>
  ));
}

/* ---------- App ---------- */
export default function App() {
  const [user, setUser] = useState(undefined); // undefined = cargando
  const [usuarios, setUsuarios] = useState([]);
  const [items, setItems] = useState([]);
  const [verAuth, setVerAuth] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  // Confesiones: sin sesión solo las públicas; con sesión todas.
  useEffect(() => {
    if (user === undefined) return;
    const ref = collection(db, "confesiones");
    const q = user ? ref : query(ref, where("publica", "==", true));
    return onSnapshot(q, (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => (b.createdAt?.toMillis?.() ?? Infinity) - (a.createdAt?.toMillis?.() ?? Infinity));
      setItems(data);
    }, () => setItems([]));
  }, [user]);

  // Usuarios registrados (para el combobox), solo con sesión.
  useEffect(() => {
    if (!user) return setUsuarios([]);
    return onSnapshot(collection(db, "users"), (snap) =>
      setUsuarios(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
  }, [user]);

  if (user === undefined) return <p className="vacio">Cargando...</p>;
  const usuario = user?.email?.split("@")[0];

  return (
    <div className="app">
      <nav>
        <h1>ITLA Crush 💘</h1>
        {user ? (
          <div>
            <span>@{usuario}</span>
            <button className="sec" onClick={() => signOut(auth)}>Salir</button>
          </div>
        ) : (
          <button className="sec" onClick={() => setVerAuth(!verAuth)}>
            {verAuth ? "Cerrar" : "Entrar / Registrarme"}
          </button>
        )}
      </nav>

      {!user && verAuth && <AuthForm onDone={() => setVerAuth(false)} />}
      {user && <ConfesionForm usuario={usuario} usuarios={usuarios} />}
      {!user && !verAuth && (
        <p className="aviso">Inicia sesión para ver las declaraciones privadas y hacer tu confesión.</p>
      )}

      <Feed items={items} />
    </div>
  );
}
