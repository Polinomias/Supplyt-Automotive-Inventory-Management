import { useEffect, useRef, useState } from "react";
import { Boxes, CircleAlert, Eye, EyeOff, LockKeyhole, TrendingUp, Warehouse } from "lucide-react";
import { authService } from "../services/api";
import type { User } from "../types";
import { Button, Input } from "./ui";

export default function Login({ users, onLogin }: { users: User[]; onLogin: (user: User) => void }) {
  const [email, setEmail] = useState("admin@supply.com");
  const [password, setPassword] = useState("supply2025");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let retries = 0;
    let timer = 0;

    const play = () => video.play().catch(() => { timer = window.setTimeout(play, 500); });

    const onReady = () => play();

    const onPause = () => { if (!document.hidden && !video.ended) play(); };
    const onResume = () => { if (video.paused && !video.ended) play(); };
    const onFail = () => {
      if (retries >= 6) return;
      retries += 1;
      timer = window.setTimeout(() => { try { video.load(); } catch { /* se reintenta en el próximo error */ } }, 500);
    };
    const onPlaying = () => { retries = 0; };

    // Partes de video de fondo del login
    video.muted = true;
    video.addEventListener("canplay", onReady);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("pause", onPause);
    video.addEventListener("error", onFail);
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("focus", onResume);
    window.addEventListener("pageshow", onResume);
    if (video.readyState >= 3) play();

    return () => {
      window.clearTimeout(timer);
      video.removeEventListener("canplay", onReady);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("error", onFail);
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("focus", onResume);
      window.removeEventListener("pageshow", onResume);
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setLoading(true);
    try { const user = await authService.login(email, password, users); localStorage.setItem("supply_session", "active"); onLogin(user); }
    catch (err) { setError(err instanceof Error ? err.message : "No se pudo iniciar sesión"); }
    finally { setLoading(false); }
  }

  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-5 py-10 dark:bg-neutral-950">
    <video
      ref={videoRef}
      src="/gemini_generated_video_a5f657a4.mp4"
      className="absolute inset-0 h-full w-full object-cover"
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
    />
    <div className="absolute inset-0 bg-gradient-to-br from-slate-950/70 via-slate-900/55 to-sky-950/70" aria-hidden="true"/>
    <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-sky-200/50 blur-3xl dark:bg-sky-950/40"/>
    <div className="absolute -bottom-40 -right-32 h-[30rem] w-[30rem] rounded-full bg-sky-200/40 blur-3xl dark:bg-sky-950/30"/>
    <section className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl shadow-slate-200/60 lg:grid-cols-[.9fr_1.1fr] dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
      <aside className="hidden bg-sky-600 p-12 text-white lg:flex lg:flex-col">
        <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white/15"><img src="/logo.jpg" alt="Logo de Supply" className="h-full w-full object-cover"/></div><div><p className="text-xl font-extrabold">Supply</p><p className="text-xs text-sky-200">Sistema de Inventario</p></div></div>
        <div className="my-auto py-16"><p className="text-sm font-semibold text-sky-200">Control total de tu operación</p><h2 className="mt-3 text-4xl font-extrabold leading-tight">Inventario inteligente. Decisiones más rápidas.</h2><p className="mt-5 max-w-sm text-sm leading-6 text-sky-100">Centraliza repuestos, sucursales, ventas y finanzas en una plataforma creada para crecer contigo.</p></div>
        <div className="grid grid-cols-3 gap-3">{[[Boxes,"0","Repuestos"],[Warehouse,"0","Sucursales"],[TrendingUp,"0%","Ventas"]].map(([Icon,value,label])=>{const I=Icon as typeof Boxes;return <div key={String(label)} className="rounded-2xl bg-white/10 p-3"><I size={18}/><p className="mt-3 font-extrabold">{String(value)}</p><p className="text-[10px] text-sky-200">{String(label)}</p></div>})}</div>
      </aside>
      <div className="flex items-center justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-md">
        <div className="mb-10 flex items-center gap-3 lg:hidden">
          <img src="/logo.jpg" alt="Logo de Supply" className="h-11 w-11 rounded-2xl object-cover shadow-sm"/>
          <div><p className="text-xl font-extrabold tracking-tight">Supply</p><p className="text-xs text-slate-500">Sistema de Inventario</p></div>
        </div>
        <p className="mb-2 text-sm font-semibold text-sky-600 dark:text-sky-400">Bienvenido de nuevo</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl dark:text-white">Gestiona tu negocio<br />en un solo lugar.</h1>
        <p className="mt-4 text-sm leading-6 text-slate-500">Ingresa a tu panel para controlar inventario, ventas y sucursales.</p>
        <form className="mt-9 space-y-5" onSubmit={submit}>
          <label className="block"><span className="mb-2 block text-sm font-semibold">Correo electrónico</span><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold">Contraseña</span><div className="relative"><Input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required className="pr-11" /><button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></label>
          <div className="flex items-center justify-between text-sm"><label className="flex items-center gap-2 text-slate-600"><input type="checkbox" defaultChecked className="accent-sky-600" /> Recordarme</label><span/></div>
          {error && <p role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"><CircleAlert size={17} /> {error}</p>}
          <Button className="w-full py-3" disabled={loading}>{loading ? "Verificando..." : <><LockKeyhole size={17} /> Iniciar sesión</>}</Button>
        </form>
        <p className="mt-10 text-center text-xs text-slate-400">© Monica Petit - Jose Alfonzo - Hendrick Castillo - Saul Reyes</p>
        </div>
      </div>
    </section>
  </main>;
}
