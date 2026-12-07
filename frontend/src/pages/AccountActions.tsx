
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

const API =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

// ============================================
// FORGOT PASSWORD
// ============================================

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(`${API}/account/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Request failed.");
      }

      setMessage(data.message);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Request failed."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-form-side">
        <div className="auth-content">
          <span className="auth-eyebrow">ACCOUNT RECOVERY</span>

          <h1>Reset your password</h1>

          <p>
            Enter your registered email address to receive a password
            reset link.
          </p>

          <form className="auth-form" onSubmit={submit}>
            <label htmlFor="recovery-email">Email address</label>

            <div className="auth-input">
              <input
                id="recovery-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <button className="auth-submit" disabled={busy}>
              {busy ? "Sending..." : "Send reset link"}
            </button>

            {message && (
              <p className="auth-message" role="status">
                {message}
              </p>
            )}
          </form>

          <Link to="/login">Back to login</Link>
        </div>
      </section>
    </main>
  );
}

// ============================================
// RESET PASSWORD / VERIFY EMAIL
// ============================================

export function TokenActionPage({
  kind,
}: {
  kind: "reset" | "verify";
}) {
  const [params] = useSearchParams();
  const token = params.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token) {
      setMessage("This link is invalid or missing its token.");
      return;
    }

    if (kind === "reset" && password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const path =
        kind === "reset"
          ? "/account/reset-password"
          : "/account/verify-email";

      const body =
        kind === "reset"
          ? { token, new_password: password }
          : { token };

      const response = await fetch(`${API}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Action failed.");
      }

      setMessage(data.message);

      if (kind === "reset") {
        setPassword("");
        setConfirmPassword("");
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Action failed."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-form-side">
        <div className="auth-content">
          <span className="auth-eyebrow">JAHAN LOGISTICS</span>

          <h1>
            {kind === "reset"
              ? "Choose a new password"
              : "Verify your email"}
          </h1>

          {!token ? (
            <p>This link is invalid or missing its token.</p>
          ) : (
            <form className="auth-form" onSubmit={submit}>
              {kind === "reset" && (
                <>
                  <label htmlFor="new-password">New password</label>

                  <div className="auth-input">
                    <input
                      id="new-password"
                      type="password"
                      minLength={8}
                      maxLength={72}
                      required
                      value={password}
                      onChange={(event) =>
                        setPassword(event.target.value)
                      }
                      placeholder="At least 8 characters"
                    />
                  </div>

                  <label htmlFor="confirm-password">
                    Confirm password
                  </label>

                  <div className="auth-input">
                    <input
                      id="confirm-password"
                      type="password"
                      minLength={8}
                      maxLength={72}
                      required
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      placeholder="Enter password again"
                    />
                  </div>
                </>
              )}

              <button className="auth-submit" disabled={busy}>
                {busy
                  ? "Please wait..."
                  : kind === "reset"
                    ? "Update password"
                    : "Verify email"}
              </button>
            </form>
          )}

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <Link to="/login">Go to login</Link>
        </div>
      </section>
    </main>
  );
}

// ============================================
// REQUEST EMAIL VERIFICATION
// ============================================

export function VerifyRequestPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `${API}/account/request-verification`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Request failed.");
      }

      setMessage(data.message || "Request submitted.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Request failed."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-form-side">
        <div className="auth-content">
          <h1>Verify your email</h1>

          <form className="auth-form" onSubmit={submit}>
            <label htmlFor="verification-email">Email address</label>

            <div className="auth-input">
              <input
                id="verification-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <button className="auth-submit" disabled={busy}>
              {busy ? "Sending..." : "Send verification link"}
            </button>

            {message && (
              <p className="auth-message" role="status">
                {message}
              </p>
            )}
          </form>

          <Link to="/login">Back to login</Link>
        </div>
      </section>
    </main>
  );
}
