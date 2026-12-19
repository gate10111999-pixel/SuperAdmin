import { useState, useRef, type FormEvent } from "react";
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";
import {
  AtSign,
  Database,
  Building2,
  UserRound,
  ShieldCheck,
  KeyRound,
  Plus,
  ArrowRight,
  LoaderCircle,
  CircleCheck,
  Copy,
  ChevronDown,
  RotateCcw,
  Check,
  TriangleAlert,
} from "lucide-react";
import "./create-client.css";

const names = new Intl.DisplayNames(["en"], { type: "region" });
const countries = getCountries().sort((a, b) =>
  (names.of(a) ?? a).localeCompare(names.of(b) ?? b),
);
const prefix = "gfclient_";
type Invite = {
  name: string;
  email: string;
  database_name: string;
  code: string;
  expires_at: number;
};
type Issues = Partial<
  Record<"name" | "email" | "mobile" | "db_name" | "general", string>
>;
const blank = { db_name: "", name: "", email: "", mobile: "" };
function FieldError({ text }: { text?: string }) {
  return text ? (
    <div className="cc-error" role="alert">
      {text}
    </div>
  ) : null;
}
function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <div className="cc-code">
        <code>{code}</code>
        <button
          type="button"
          aria-label="Copy activation code"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setFailed(false);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              setFailed(true);
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {failed && <small>Select the code and copy it manually.</small>}
    </>
  );
}
export default function CreateClient() {
  const [fields, setFields] = useState(blank);
  const [country, setCountry] = useState<CountryCode>("IN");
  const [errors, setErrors] = useState<Issues>({});
  const [renew, setRenew] = useState(false);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const phone = parsePhoneNumberFromString(fields.mobile, {
    defaultCountry: country,
    extract: false,
  });
  const valid =
    phone?.isValid() &&
    !phone.ext &&
    phone.countryCallingCode === getCountryCallingCode(country);
  function change(key: keyof typeof blank, value: string) {
    setFields((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined, general: undefined }));
  }
  function reset() {
    setFields(blank);
    setErrors({});
    setInvite(null);
    setRenew(false);
    setCountry("IN");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending.current) return;
    const issues: Issues = {};
    const email = fields.email.trim().toLowerCase();
    const name = fields.name.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      issues.email = "Enter a valid email address.";
    if (!renew) {
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(fields.db_name))
        issues.db_name =
          "Start with a letter. Use 2–40 lowercase letters, numbers or underscores.";
      if (!name) issues.name = "Enter the client name.";
      if (!valid) issues.mobile = "Check the number and selected country.";
    }
    setErrors(issues);
    if (Object.keys(issues).length) return;
    pending.current = true;
    setBusy(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const opts = {
        credentials: "same-origin" as const,
        signal: controller.signal,
        cache: "no-store" as const,
      };
      const init = await fetch("/sanctum/csrf-cookie", opts);
      if (!init.ok) throw Error();
      const cookie = document.cookie
        .split("; ")
        .find((x) => x.startsWith("XSRF-TOKEN="));
      if (!cookie) {
        setErrors({ general: "Allow browser cookies and retry." });
        return;
      }
      const res = await fetch(renew ? "/api/clients/reissue" : "/api/clients", {
        ...opts,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-XSRF-TOKEN": decodeURIComponent(cookie.slice(11)),
        },
        body: JSON.stringify(
          renew
            ? { email }
            : { name, email, db_name: fields.db_name, mobile: phone?.number },
        ),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 422 && result?.errors) {
          const mapped: Issues = {};
          for (const k of Object.keys(blank) as (keyof typeof blank)[])
            if (result.errors[k]) mapped[k] = result.errors[k][0];
          setErrors(
            Object.keys(mapped).length
              ? mapped
              : { general: "Check the form details." },
          );
          return;
        }
        const messages: Record<number, string> = {
          401: "Session expired. Sign in again.",
          403: "Active Super Admin access required.",
          404: "Install the Laravel onboarding routes first.",
          409: "Setup is in progress. Please wait before retrying.",
          419: "Session changed. Refresh and sign in again.",
          429: "Please wait a minute and try again.",
          503: result?.message,
        };
        setErrors({
          general:
            messages[res.status] ||
            "Setup could not be confirmed. Check the server and retry with the same details.",
        });
        return;
      }
      if (!result?.success || !result.data?.code) throw Error();
      setInvite(result.data);
      setFields(blank);
    } catch {
      setErrors({
        general:
          "No confirmation received. Check the server and retry with the same details. If already created, reissue the activation code.",
      });
    } finally {
      clearTimeout(timer);
      setBusy(false);
      pending.current = false;
    }
  }
  if (invite)
    return (
      <div className="cc-page">
        <section className="cc-panel cc-done" aria-live="polite">
          <div className="cc-icon">
            <CircleCheck />
          </div>
          <h2>{renew ? "Activation code replaced" : "Client created"}</h2>
          <p>{invite.name} can now activate the Client Admin account.</p>
          <dl>
            <dt>Database</dt>
            <dd>{invite.database_name}</dd>
            <dt>Table</dt>
            <dd>users</dd>
            <dt>Sign-in email</dt>
            <dd>{invite.email}</dd>
          </dl>
          <h3>One-time activation code</h3>
          <CopyCode code={invite.code} />
          <p>
            Expires {new Date(invite.expires_at * 1000).toLocaleString()}. Copy
            the code before leaving. Share it privately with the verified
            administrator.
          </p>
          <div className="cc-tip">
            <KeyRound />
            First sign-in uses the email and mobile number with country code.
            The administrator then enters this code and sets a new password.
          </div>
          <div className="cc-actions">
            <a href="#clients">View all clients</a>
            <button type="button" className="cc-primary" onClick={reset}>
              <Plus />
              Create another client
            </button>
          </div>
        </section>
      </div>
    );
  return (
    <div className="cc-page">
      <form className="cc-panel" noValidate onSubmit={submit} aria-busy={busy}>
        <div className="cc-title">
          <div className="cc-icon">{renew ? <KeyRound /> : <Building2 />}</div>
          <div>
            <h2>{renew ? "Replace activation code" : "Client details"}</h2>
            <p>
              {renew
                ? "Only available before the first activation."
                : "Set up a database and its first administrator."}
            </p>
          </div>
        </div>
        <fieldset disabled={busy}>
          {!renew && (
            <>
              <label htmlFor="cc-db">Database name</label>
              <div className="cc-input cc-db">
                <div>
                  <Database />
                  {prefix}
                </div>
                <input
                  id="cc-db"
                  name="db_name"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  value={fields.db_name}
                  onChange={(e) =>
                    change("db_name", e.target.value.toLowerCase())
                  }
                  maxLength={40}
                  placeholder="greenwood"
                  aria-invalid={!!errors.db_name}
                />
              </div>
              <FieldError text={errors.db_name} />
              <small>
                Use lowercase letters, numbers and underscores. Start with a
                letter.
              </small>
              <label htmlFor="cc-name">Client name</label>
              <div className="cc-input">
                <UserRound />
                <input
                  id="cc-name"
                  name="name"
                  required
                  autoComplete="organization"
                  value={fields.name}
                  onChange={(e) => change("name", e.target.value)}
                  maxLength={120}
                  placeholder="Greenwood Residences"
                  aria-invalid={!!errors.name}
                />
              </div>
              <FieldError text={errors.name} />
            </>
          )}
          <label htmlFor="cc-email">Admin email address</label>
          <div className="cc-input">
            <AtSign />
            <input
              id="cc-email"
              name="email"
              required
              autoComplete="email"
              type="email"
              maxLength={254}
              value={fields.email}
              onChange={(e) => change("email", e.target.value)}
              placeholder="admin@example.com"
              aria-invalid={!!errors.email}
            />
          </div>
          <FieldError text={errors.email} />
          {!renew && (
            <>
              <label htmlFor="cc-mobile">Mobile number</label>
              <div className="cc-input cc-phone">
                <div className="cc-country">
                  {country} +{getCountryCallingCode(country)} <ChevronDown />
                  <select
                    aria-label="Country calling code"
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value as CountryCode);
                      change("mobile", "");
                    }}
                  >
                    {countries.map((c) => (
                      <option key={c} value={c}>
                        {names.of(c)} (+{getCountryCallingCode(c)})
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  id="cc-mobile"
                  name="mobile"
                  required
                  type="tel"
                  autoComplete="tel-national"
                  maxLength={32}
                  value={fields.mobile}
                  onChange={(e) => change("mobile", e.target.value)}
                  placeholder="Enter mobile number"
                  aria-invalid={!!errors.mobile}
                />
              </div>
              <FieldError text={errors.mobile} />
              <small>
                {valid
                  ? phone?.formatInternational()
                  : "Select the country, then enter the local number."}
              </small>
            </>
          )}
          {renew && (
            <div className="cc-tip">
              <TriangleAlert />
              The previous code will stop working immediately.
            </div>
          )}
          {errors.general && (
            <div className="cc-alert" role="alert">
              {errors.general}
            </div>
          )}
          <div className="cc-actions">
            <button type="button" className="cc-secondary" onClick={reset}>
              {renew ? "Cancel" : "Reset"}
            </button>
            <button className="cc-primary" type="submit">
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  {renew ? "Replacing…" : "Creating…"}
                </>
              ) : (
                <>
                  {renew ? "Replace code" : "Create Client"}
                  <ArrowRight />
                </>
              )}
            </button>
          </div>
        </fieldset>
      </form>
      <div className="cc-guide">
        <div className="cc-card">
          <div className="cc-label">
            <ShieldCheck />
            Client Admin
          </div>
          <h3>{fields.name.trim() || "New client"}</h3>
          <div className="cc-detail">
            {fields.email.trim() || "Administrator email"}
          </div>
          <div className="cc-schema">
            <Database />
            {prefix}
            {fields.db_name || "…"}
          </div>
        </div>
        <div className="cc-panel cc-steps">
          <h3>First sign-in</h3>
          <ol>
            <li>Share the setup code privately with the administrator.</li>
            <li>
              They sign in using their email and full mobile number, including
              the country code.
            </li>
            <li>They enter the code and choose a new password.</li>
          </ol>
          <button
            type="button"
            disabled={busy}
            className="cc-link"
            onClick={() => {
              setRenew(!renew);
              setErrors({});
            }}
          >
            <RotateCcw />
            {renew ? "Back to client creation" : "Reissue activation code"}
          </button>
        </div>
      </div>
    </div>
  );
}
