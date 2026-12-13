import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, KeyRound } from "lucide-react";
import "../index.css";
import { apiFetch } from "../api";

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const token = localStorage.getItem("jahan_access_token");
  const backTo = localStorage.getItem("jahan_role") === "admin" ? "/admin" : "/dashboard";
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  if (!token) {
    navigate("/login");
    return null;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus(null);
    if (next.length < 8) return setStatus({ kind: "error", text: "The new password must be at least 8 characters." });
    if (next !== confirm) return setStatus({ kind: "error", text: "The new passwords do not match." });
    setBusy(true);
    try {
      const result = await apiFetch<{ message: string }>("/auth/change-password", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      setStatus({ kind: "success", text: `${result.message} Use the new password next time you log in.` });
      setCurrent(""); setNext(""); setConfirm("");
    } catch (error) {
      const text = error instanceof Error ? error.message : "Could not change your password.";
      if (text.toLowerCase().includes("token")) { localStorage.removeItem("jahan_access_token"); navigate("/login"); return; }
      setStatus({ kind: "error", text });
    } finally {
      setBusy(false);
    }
  };

  const type = show ? "text" : "password";
  return (
    <main className="portal-page">
      <header className="portal-header">
        <Link to={backTo} className="portal-back"><ArrowLeft size={18} /> Back to dashboard</Link>
      </header>
      <section className="portal-welcome" style={{ maxWidth: 520 }}>
        <span className="section-tag">ACCOUNT SECURITY</span>
        <h1><KeyRound size={34} style={{ verticalAlign: "-4px", color: "#e96519" }} /> Change password</h1>
        <p>Enter your current password, then choose a new one (at least 8 characters).</p>
        <form className="shipment-card change-password-form" onSubmit={submit}>
          <label>Current password
            <input type={type} autoComplete="current-password" required value={current} onChange={e => setCurrent(e.target.value)} />
          </label>
          <label>New password
            <input type={type} autoComplete="new-password" required minLength={8} value={next} onChange={e => setNext(e.target.value)} />
          </label>
          <label>Confirm new password
            <input type={type} autoComplete="new-password" required minLength={8} value={confirm} onChange={e => setConfirm(e.target.value)} />
          </label>
          <button type="button" className="show-toggle" onClick={() => setShow(v => !v)}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />} {show ? "Hide passwords" : "Show passwords"}
          </button>
          <button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
          {status && <p className={`form-status ${status.kind}`} role="status">{status.text}</p>}
          <small>Forgot your current password? <Link to="/forgot-password">Reset it by email</Link>.</small>
        </form>
      </section>
    </main>
  );
}
