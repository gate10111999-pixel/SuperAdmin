import { useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  LoaderCircle,
  CircleAlert,
  X,
  KeyRound,
} from "lucide-react";
import { login, type Admin } from "./api";
import { Brand } from "../Icon";

export default function Login({
  onSignedIn,
  notice,
}: {
  onSignedIn: (user: Admin) => void;
  notice: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(notice);
  const [issues, setIssues] = useState({ email: "", password: "" });
  const help = useRef<HTMLDialogElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const errors = {
      email: email.trim()
        ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
          ? ""
          : "Enter a valid email address."
        : "Enter your email address.",
      password: password ? "" : "Enter your password.",
    };
    setIssues(errors);
    setError("");
    if (errors.email || errors.password) {
      (errors.email ? emailRef : passRef).current?.focus();
      return;
    }
    setBusy(true);
    try {
      onSignedIn(await login(email, password));
    } catch (e) {
      setError((e as Error).message);
      setShow(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-shell">
      <div className="city-panel">
        <Brand />
        <div className="headline">
          Every gate.
          <br />
          <b>One dashboard.</b>
        </div>
        <div className="landscape" aria-hidden="true" />
      </div>
      <div className="signin-area">
        <div className="signin-content">
          <div className="admin-label">
            <ShieldCheck size={17} /> Super Admin
          </div>
          <h1>Welcome back</h1>
          <p>Sign in to manage your Gateflow communities.</p>
          <form onSubmit={submit} noValidate aria-busy={busy}>
            <label htmlFor="email">Email address</label>
            <div className={"field " + (issues.email ? "invalid" : "")}>
              <Mail />
              <input
                id="email"
                name="email"
                ref={emailRef}
                type="email"
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Enter your email address"
                disabled={busy}
                value={email}
                aria-invalid={!!issues.email}
                aria-describedby="email-error"
                onChange={(e) => {
                  setEmail(e.target.value);
                  setIssues({ ...issues, email: "" });
                  setError("");
                }}
              />
            </div>
            <div id="email-error" role="alert">
              {issues.email}
            </div>
            <div className="pass-line">
              <label htmlFor="password">Password</label>
              <button
                type="button"
                className="reset-link"
                onClick={() => help.current?.showModal()}
              >
                Forgot password?
              </button>
            </div>
            <div className={"field " + (issues.password ? "invalid" : "")}>
              <LockKeyhole />
              <input
                id="password"
                name="password"
                ref={passRef}
                required
                type={show ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                disabled={busy}
                value={password}
                aria-invalid={!!issues.password}
                aria-describedby="password-error"
                onChange={(e) => {
                  setPassword(e.target.value);
                  setIssues({ ...issues, password: "" });
                  setError("");
                }}
              />
              <button
                type="button"
                className="reveal"
                disabled={busy}
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <div id="password-error" role="alert">
              {issues.password}
            </div>
            {error && (
              <div className="auth-error" role="alert">
                <CircleAlert />
                {error}
              </div>
            )}
            <button className="login-submit" disabled={busy} type="submit">
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight />
                </>
              )}
            </button>
          </form>
          <div className="secure-note">
            <LockKeyhole />
            Access is restricted to Gateflow super admins.
          </div>
        </div>
        <div className="auth-footer">© {new Date().getFullYear()} Gateflow</div>
      </div>
      <dialog ref={help} aria-labelledby="help-title">
        <button
          className="reveal close-help"
          type="button"
          aria-label="Close"
          onClick={() => help.current?.close()}
        >
          <X />
        </button>
        <KeyRound color="#057863" />
        <h2 id="help-title">Reset your password</h2>
        <p>
          Contact your Gateflow administrator to reset your password. If you
          manage this installation, use the Laravel account recovery steps in
          the project README.
        </p>
        <button className="login-submit" onClick={() => help.current?.close()}>
          Back to sign in
        </button>
      </dialog>
    </div>
  );
}
