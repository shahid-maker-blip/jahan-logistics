
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_URL } from "../api";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  Phone,
  Building2,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

function BrandLogo() {
  return (
    <Link to="/" className="auth-brand">
      <img
        src="/jahan-logistics-logo-transparent.png"
        alt="Jahan Logistics"
      />
    </Link>
  );
}

// ============================================
// LOGIN PAGE
// ============================================

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const detail = typeof data.detail === "string" ? data.detail : "Login failed. Please check your details.";
        throw new Error(detail);
      }

      localStorage.setItem("jahan_access_token", data.access_token);
      localStorage.setItem("jahan_role", data.role || "customer");
      setMessage("Login successful. Redirecting...");
      navigate(data.role === "admin" ? "/admin" : "/dashboard");
    } catch (error) {
      setMessage(
        error instanceof TypeError
          ? "Cannot reach the server. Please try again in a moment."
          : error instanceof Error ? error.message : "Unable to connect to the server."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-form-side">
        <BrandLogo />

        <div className="auth-content">
          <span className="auth-eyebrow">
            <ShieldCheck size={16} />
            ACCOUNT PORTAL
          </span>

          <h1>Welcome back</h1>

          <p className="auth-description">
            Sign in to access your Jahan Logistics account and continue.
          </p>

          <form onSubmit={handleLogin} className="auth-form">
            <label htmlFor="login-email">Email address</label>

            <div className="auth-input">
              <Mail size={19} />

              <input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="auth-label-row">
              <label htmlFor="login-password">Password</label>

              <Link to="/forgot-password" className="auth-text-button">
  Forgot password?
</Link>
            </div>

            <div className="auth-input">
              <Lock size={19} />

              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff size={19} />
                ) : (
                  <Eye size={19} />
                )}
              </button>
            </div>

            <label className="auth-checkbox">
              <input type="checkbox" />
              <span>Remember me</span>
            </label>

            <button type="submit" className="auth-submit">
              {isSubmitting ? "Signing in..." : "Sign In"}
              {!isSubmitting && <ArrowRight size={18} />}
            </button>

            {message && (
              <p className="auth-message" role="status">
                {message}
              </p>
            )}
          </form>

          <p className="auth-switch"><Link to="/verify-request">Resend email verification</Link></p>
          <p className="auth-switch">
            Don't have an account?
            <Link to="/signup"> Create an account</Link>
          </p>
        </div>

        <p className="auth-copyright">
          © {new Date().getFullYear()} Jahan Logistics. All rights reserved.
        </p>
      </section>

      <aside className="auth-visual">
        <img
          src="https://images.unsplash.com/photo-1494412519320-aa613dfb7738?auto=format&fit=crop&w=1400&q=85"
          alt="Shipping containers at a logistics port"
        />

        <div className="auth-visual-overlay">
          <span>JAHAN LOGISTICS</span>

          <h2>Moving your world. Connecting possibilities.</h2>

          <p>
            Your logistics journey starts here. Access your account
            and stay connected with your shipments.
          </p>
        </div>
      </aside>
    </main>
  );
}

// ============================================
// SIGN UP PAGE
// ============================================

export function SignupPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    company: "",
    password: "",
    confirmPassword: "",
  });

  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  
const handleSignup = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  setMessage("");
  setIsSubmitting(true);

  if (form.password.length < 8) {
    setMessage("Your password must contain at least 8 characters.");
    setIsSubmitting(false);
    return;
  }

  if (form.password !== form.confirmPassword) {
    setMessage("Your passwords do not match.");
    setIsSubmitting(false);
    return;
  }

  try {
    const response = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        full_name: form.fullName,
        email: form.email,
        phone: form.phone,
        company: form.company || null,
        password: form.password,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const detail = Array.isArray(data.detail)
        ? data.detail.map((d: { msg?: string }) => d.msg).join(". ")
        : data.detail;
      throw new Error(detail || "Registration failed. Please try again.");
    }

    setMessage("Your account has been created! Check your email to verify it, then log in.");

    setForm({
      fullName: "",
      email: "",
      phone: "",
      company: "",
      password: "",
      confirmPassword: "",
    });

  } catch (error) {
    setMessage(
      error instanceof TypeError
        ? "Cannot reach the server. Please try again in a moment."
        : error instanceof Error ? error.message : "Unable to connect to the server."
    );
  } finally {
    setIsSubmitting(false);
  }
};

  return (
    <main className="auth-page signup-page">
      <section className="auth-form-side">
        <BrandLogo />

        <div className="auth-content">
          <span className="auth-eyebrow">
            <ShieldCheck size={16} />
            CUSTOMER REGISTRATION
          </span>

          <h1>Create your account</h1>

          <p className="auth-description">
            Join Jahan Logistics to access customer services and
            manage your shipping requirements.
          </p>

          <form onSubmit={handleSignup} className="auth-form">
            <label htmlFor="full-name">Full name</label>

            <div className="auth-input">
              <User size={19} />

              <input
                id="full-name"
                type="text"
                placeholder="Your full name"
                value={form.fullName}
                onChange={(event) =>
                  updateField("fullName", event.target.value)
                }
                autoComplete="name"
                required
              />
            </div>

            <label htmlFor="signup-email">Email address</label>

            <div className="auth-input">
              <Mail size={19} />

              <input
                id="signup-email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={(event) =>
                  updateField("email", event.target.value)
                }
                autoComplete="email"
                required
              />
            </div>

            <label htmlFor="signup-phone">Phone number</label>

            <div className="auth-input">
              <Phone size={19} />

              <input
                id="signup-phone"
                type="tel"
                placeholder="+92 300 0000000"
                value={form.phone}
                onChange={(event) =>
                  updateField("phone", event.target.value)
                }
                autoComplete="tel"
                required
              />
            </div>

            <label htmlFor="company-name">
              Company name <span className="auth-optional">(Optional)</span>
            </label>

            <div className="auth-input">
              <Building2 size={19} />

              <input
                id="company-name"
                type="text"
                placeholder="Your company name"
                value={form.company}
                onChange={(event) =>
                  updateField("company", event.target.value)
                }
                autoComplete="organization"
              />
            </div>

            <label htmlFor="signup-password">Password</label>

            <div className="auth-input">
              <Lock size={19} />

              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={form.password}
                onChange={(event) =>
                  updateField("password", event.target.value)
                }
                autoComplete="new-password"
                minLength={8}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            <label htmlFor="confirm-password">Confirm password</label>

            <div className="auth-input">
              <Lock size={19} />

              <input
                id="confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={(event) =>
                  updateField("confirmPassword", event.target.value)
                }
                autoComplete="new-password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() =>
                  setShowConfirmPassword(!showConfirmPassword)
                }
                aria-label={
                  showConfirmPassword ? "Hide password" : "Show password"
                }
              >
                {showConfirmPassword ? (
                  <EyeOff size={19} />
                ) : (
                  <Eye size={19} />
                )}
              </button>
            </div>

            <button type="submit" className="auth-submit">
              {isSubmitting ? "Creating account..." : "Create Account"}
              {!isSubmitting && <ArrowRight size={18} />}
            </button>

            {message && (
              <p className="auth-message" role="status">
                {message}
              </p>
            )}
          </form>

          <p className="auth-switch">
            Already have an account?
            <Link to="/login"> Sign in</Link>
          </p>
        </div>

        <p className="auth-copyright">
          © {new Date().getFullYear()} Jahan Logistics. All rights reserved.
        </p>
      </section>

      <aside className="auth-visual">
        <img
          src="https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1400&q=85"
          alt="Logistics warehouse"
        />

        <div className="auth-visual-overlay">
          <span>JAHAN LOGISTICS</span>

          <h2>Better connections. Smarter logistics.</h2>

          <p>
            Create your customer account and stay connected
            with your logistics requirements.
          </p>
        </div>
      </aside>
    </main>
  );
}
