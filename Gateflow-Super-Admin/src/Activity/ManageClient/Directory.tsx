import { useState, useRef, useEffect } from "react";
import {
  Building2,
  EllipsisVertical,
  ShieldCheck,
  Clock3,
  PauseCircle,
  Plus,
  Search,
  RefreshCw,
  ArrowUpDown,
  ChevronRight,
  ChevronLeft,
  X,
  Database,
  LoaderCircle,
  Mail,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import "./directory.css";

const cards = [
  ["all", "All clients", Building2],
  ["enabled", "Active", ShieldCheck],
  ["incomplete", "Setup incomplete", Clock3],
  ["inactive", "Inactive", PauseCircle],
  ["suspended", "Suspended", PauseCircle],
] as const;
type Filter = (typeof cards)[number][0] | "unregistered";
type Client = {
  id: number | null;
  name: string;
  email: string | null;
  database_name: string;
  state: string;
  access_version: number;
  disabled_type: "inactive" | "suspended";
  is_active: number | boolean | null;
  created_at: string | null;
};
type List = {
  counts: Record<Filter, number>;
  total: number;
  page: number;
  data: Client[];
};
type Detail = {
  history: {
    previous_status?: string;
    id: number;
    status: string;
    reason: string;
    actor: string;
    created_at: string;
  }[];
  data: Client;
  admin: null | {
    activation: string;
    enabled: boolean;
    last_login_at: string | null;
  };
  timezone: string;
};
const code = (id: number | null) =>
  id === null ? "Unregistered" : "GF-" + String(id).padStart(4, "0");
function date(value: string | null) {
  if (!value) return "—";
  return new Date(value.slice(0, 10) + "T00:00:00").toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "short", year: "numeric" },
  );
}
function useDirectory<T>(url: string) {
  const [version, refresh] = useState(0);
  const [result, set] = useState<{
    url: string;
    version: number;
    value?: T;
    error?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    const timer = setTimeout(() => controller.abort(), 12000);
    async function load() {
      try {
        const res = await fetch(url, {
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (res.status === 401 || res.status === 419)
          throw Error("Session expired. Reload this page to sign in again.");
        if (res.status === 403)
          throw Error("Active Super Admin account is required.");
        if (res.status === 429)
          throw Error("Too many requests. Try again in a minute.");
        if (res.status === 404)
          throw Error(
            "Client or directory route unavailable. Check the Laravel installation.",
          );
        if (
          !res.ok ||
          !res.headers.get("content-type")?.includes("application/json")
        )
          throw Error("Check the Laravel server and directory routes.");
        const value = await res.json();
        if (
          !value?.data ||
          (url.includes("?") && (!Array.isArray(value.data) || !value.counts))
        )
          throw Error("Unexpected directory response.");
        if (live) set({ url, version, value });
      } catch (e) {
        if (live)
          set({
            url,
            version,
            error: controller.signal.aborted
              ? "Request timed out. Please retry."
              : e instanceof Error
                ? e.message
                : "Unable to load clients.",
          });
      } finally {
        clearTimeout(timer);
      }
    }
    load();
    return () => {
      live = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, version]);
  const current =
    result?.url === url && result.version === version ? result : undefined;
  return {
    value: current?.value,
    error: current?.error,
    retry: () => refresh((n) => n + 1),
  };
}
function Avatar({ item }: { item: Client }) {
  return (
    <span aria-hidden className={"dir-avatar tone" + ((item.id ?? 0) % 5)}>
      {item.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join("")
        .toUpperCase() || "•"}
    </span>
  );
}
type Access = "active" | "inactive" | "suspended";
const labels = {
  active: "Activate",
  inactive: "Deactivate",
  suspended: "Suspend",
};
function access(item: Client): Access {
  return Number(item.is_active) === 1 ? "active" : item.disabled_type;
}
function Actions({
  item,
  close,
  view,
  done,
}: {
  item: Client;
  close: () => void;
  view: () => void;
  done: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="gf-quick"
      ref={dialog}
      aria-label="Client actions"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="dir-line">
          <strong>{item.name}</strong>
          <button aria-label="Close actions" onClick={close}>
            <X />
          </button>
        </div>
        <small>{item.database_name}</small>
        <div className="gf-current">
          Current access <Status item={item} />
        </div>
        <AccessPanel item={item} done={done} />
        <button className="dir-outline" onClick={view}>
          View details &amp; history <ChevronRight />
        </button>
      </div>
    </dialog>
  );
}
function AccessPanel({ item, done }: { item: Client; done: () => void }) {
  const [target, choose] = useState<Access>();
  const [category, setCategory] = useState("");
  const [reason, write] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  if (item.state !== "ready") return <p>Finish setup to manage access.</p>;
  if (item.access_version == null)
    return <p>Install the access API update first.</p>;
  async function save() {
    if (
      !target ||
      !category ||
      (category === "Other" && !reason.trim()) ||
      busy
    )
      return;
    wait(true);
    fail("");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const csrf = await fetch("/sanctum/csrf-cookie", {
        credentials: "same-origin",
        signal: controller.signal,
      });
      const token = document.cookie
        .split(/;\s*/)
        .find((v) => v.startsWith("XSRF-TOKEN="));
      if (!csrf.ok || !token) {
        fail("Reload and sign in again.");
        return;
      }
      const result = await fetch(
        "/api/clients/" +
          item.id +
          (target === "active"
            ? "/activate"
            : target === "inactive"
              ? "/deactivate"
              : "/status"),
        {
          method: "PATCH",
          credentials: "same-origin",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "X-XSRF-TOKEN": decodeURIComponent(token.slice(11)),
          },
          body: JSON.stringify({
            status: target,
            reason: category + (reason.trim() ? " — " + reason.trim() : ""),
            version: item.access_version,
          }),
        },
      );
      if (!result.ok) {
        fail(
          result.status === 409
            ? "Client changed. Refresh details before retrying."
            : result.status === 403
              ? "Super Admin account required."
              : [401, 419].includes(result.status)
                ? "Session expired. Sign in again."
                : result.status === 429
                  ? "Try again in a minute."
                  : "Update failed. Refresh details and check your permissions.",
        );
        return;
      }
      if ((await result.json()).status !== target) throw Error();
      done();
    } catch {
      fail("Update not confirmed. Refresh details before retrying.");
    } finally {
      clearTimeout(timer);
      wait(false);
    }
  }
  return (
    <section className="gf-access">
      <h3>Client access</h3>
      {!target ? (
        <div>
          {(Object.keys(labels) as Access[])
            .filter((k) => k !== access(item))
            .map((k) => (
              <button key={k} className={k} onClick={() => choose(k)}>
                {labels[k]}
              </button>
            ))}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <strong>
            {labels[target]} {item.name}?
          </strong>
          <p>
            {target === "active"
              ? "Eligible users can sign in again."
              : "Client admin access will be blocked. Stored data will be kept."}
          </p>
          <label>
            Reason (required)
            <select
              autoFocus
              required
              disabled={busy}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Choose a reason</option>
              {(target === "active"
                ? [
                    "Payment received",
                    "Subscription renewed",
                    "Client request",
                    "Review complete",
                    "Other",
                  ]
                : [
                    "Payment pending",
                    "Subscription expired",
                    "Client request",
                    "Security issue",
                    "Other",
                  ]
              ).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Remarks {category === "Other" ? "(required)" : "(optional)"}
            <textarea
              required={category === "Other"}
              maxLength={200}
              disabled={busy}
              value={reason}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                choose(undefined);
                setCategory("");
                write("");
                fail("");
              }}
            >
              Cancel
            </button>
            <button
              className={target}
              disabled={
                busy || !category || (category === "Other" && !reason.trim())
              }
            >
              {busy ? "Saving…" : "Confirm " + labels[target]}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
function Status({ item }: { item: Client }) {
  if (item.id === null) return <span className="dir-badge tone2">Unknown</span>;
  return (
    <span
      className={"dir-badge " + (access(item) === "active" ? "ok" : "stop")}
    >
      {item.state !== "ready"
        ? "Pending"
        : access(item) === "active"
          ? "Active"
          : access(item) === "inactive"
            ? "Inactive"
            : "Suspended"}
    </span>
  );
}
function Feedback({ error, retry }: { error?: string; retry: () => void }) {
  return (
    <div className="dir-feedback" role="status">
      {error ? (
        <>
          {error}
          <button onClick={retry}>Try again</button>
        </>
      ) : (
        <>
          <LoaderCircle className="spin" />
          Loading…
        </>
      )}
    </div>
  );
}
function DatabaseInfo({ item, close }: { item: Client; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="dir-sheet"
      aria-label="Database details"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dir-content">
        <div className="dir-line">
          <strong>Database details</strong>
          <button aria-label="Close details" onClick={close}>
            <X />
          </button>
        </div>
        <div className="dir-profile">
          <Database />
          <h2>{item.database_name}</h2>
        </div>
        <h3>Database only</h3>
        <p>
          This database is visible to Gateflow, but has no matching client
          record. Admin contact, activation and access are unknown.
        </p>
        <p>
          Verify ownership before linking this database. No client account has
          been created by this scan.
        </p>
      </div>
    </dialog>
  );
}
function Details({
  id,
  close,
  changed,
}: {
  changed: () => void;
  id: number;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { value, error, retry } = useDirectory<Detail>("/api/clients/" + id);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const item = value?.data,
    admin = value?.admin;
  return (
    <dialog
      className="dir-sheet"
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-label="Client details"
    >
      <div className="dir-content">
        <div className="dir-line">
          <strong>Client details</strong>
          <button aria-label="Close details" onClick={close}>
            <X />
          </button>
        </div>
        {item ? (
          <>
            <div className="dir-profile">
              <Avatar item={item} />
              <h2>{item.name}</h2>
              <Status item={item} />
            </div>
            <AccessPanel
              item={item}
              done={() => {
                retry();
                changed();
              }}
            />
            <h3>
              <Database />
              Workspace
            </h3>
            <dl>
              <dt>Client ID</dt>
              <dd>{code(item.id)}</dd>
              <dt>Database</dt>
              <dd>{item.database_name}</dd>
              <dt>Setup</dt>
              <dd>
                {item.state === "ready"
                  ? "Ready"
                  : "Incomplete (" + item.state + ")"}
              </dd>
              <dt>Created</dt>
              <dd>{date(item.created_at)}</dd>
            </dl>
            <h3>
              <Mail />
              Client admin
            </h3>
            <dl>
              <dt>Email</dt>
              <dd>{item.email}</dd>
              {admin && (
                <>
                  <dt>Activation</dt>
                  <dd>{admin.activation}</dd>
                  <dt>Admin account</dt>
                  <dd>{admin.enabled ? "Enabled" : "Disabled"}</dd>
                  <dt>Last login</dt>
                  <dd>
                    {admin.last_login_at
                      ? admin.last_login_at + " " + value.timezone
                      : "No login recorded"}
                  </dd>
                </>
              )}
            </dl>
            {!admin && (
              <p role="status">
                {item.state === "ready"
                  ? "Admin details unavailable. Refresh to check again."
                  : "Complete database setup to see activation details."}
              </p>
            )}
            <h3>Recent access changes</h3>
            {value.history?.length ? (
              value.history.map((h) => (
                <p key={h.id}>
                  <b>
                    {h.previous_status && h.previous_status + " → "}
                    {h.status} · {h.actor}
                  </b>
                  <br />
                  {h.reason}
                  <br />
                  <small>
                    {h.created_at} {value.timezone}
                  </small>
                </p>
              ))
            ) : (
              <p>No changes recorded.</p>
            )}
            <button className="dir-outline" onClick={retry}>
              <RefreshCw />
              Refresh details
            </button>
          </>
        ) : (
          <Feedback error={error} retry={retry} />
        )}
      </div>
    </dialog>
  );
}
export default function Directory() {
  const [quick, setQuick] = useState<Client>();
  const [filter, setFilter] = useState<Filter>("all"),
    [text, write] = useState(""),
    [q, search] = useState(""),
    [page, go] = useState(1),
    [size, limit] = useState(10),
    [sort, order] = useState("newest"),
    [selected, open] = useState<Client>();
  useEffect(() => {
    const timer = setTimeout(() => {
      if (q !== text.trim()) {
        search(text.trim());
        go(1);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [text, q]);
  const params = new URLSearchParams({
    filter,
    q,
    page: String(page),
    size: String(size),
    sort,
  });
  const {
    value: list,
    error,
    retry,
  } = useDirectory<List>("/api/clients?" + params);
  const current = list?.page ?? page;
  const offset = (current - 1) * size;
  const reset = () => {
    setFilter("all");
    write("");
    search("");
    go(1);
  };
  return (
    <div className="dir">
      <div className="dir-heading">
        <div>
          <h2>Client directory</h2>
          <p>Manage client workspaces, setup and access.</p>
        </div>
        <a href="#create-client">
          <Plus />
          Create new client
        </a>
      </div>
      <div className="dir-cards">
        {cards.map(([key, title, Icon]) => (
          <button
            key={key}
            aria-pressed={filter === key}
            onClick={() => {
              setFilter(key);
              go(1);
            }}
          >
            <span>
              <Icon />
            </span>
            <div>
              {title}
              <b>{list ? list.counts[key].toLocaleString() : "—"}</b>
            </div>
          </button>
        ))}
      </div>
      <section className="dir-panel" aria-label="Clients">
        <div
          style={{
            display: "flex",
            padding: "14px 22px 0",
            gap: 10,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            className="dir-outline"
            aria-pressed={filter === "unregistered"}
            style={{
              background: filter === "unregistered" ? "#daf7eb" : "white",
            }}
            onClick={() => {
              setFilter(filter === "unregistered" ? "all" : "unregistered");
              go(1);
            }}
          >
            <Database />
            Database only · {list?.counts.unregistered ?? "—"}
            {filter === "unregistered" && <X />}
          </button>
          <small>Visible databases without a client record</small>
        </div>
        <div className="dir-toolbar">
          <label>
            <Search />
            <input
              aria-label="Search clients"
              placeholder="Search name, email, ID or database"
              maxLength={120}
              value={text}
              onChange={(e) => write(e.target.value)}
            />
            {text && (
              <button aria-label="Clear search" onClick={() => write("")}>
                <X />
              </button>
            )}
          </label>
          <label>
            <ArrowUpDown />
            <select
              aria-label="Sort clients"
              value={sort}
              onChange={(e) => {
                order(e.target.value);
                go(1);
              }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
          <button
            className="dir-outline"
            title="Refresh clients"
            aria-label="Refresh clients"
            onClick={retry}
          >
            <RefreshCw />
          </button>
        </div>
        {!list ? (
          <Feedback error={error} retry={retry} />
        ) : !list.total ? (
          <div className="dir-feedback">
            <Building2 />
            {list.counts.all ? (
              <>
                <b>No matching clients</b>
                <button onClick={reset}>Clear filters</button>
              </>
            ) : (
              <>
                <b>No clients yet</b>
                <a href="#create-client">
                  Create your first client <ArrowRight />
                </a>
              </>
            )}
          </div>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  {["Client", "Database", "Setup", "Access", "Created", ""].map(
                    (t) => (
                      <th key={t}>{t}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {list.data.map((item) => (
                  <tr
                    key={item.id ?? "db:" + item.database_name}
                    onClick={() => open(item)}
                  >
                    <td>
                      <button
                        className="dir-person"
                        aria-label={"View " + item.name}
                        onClick={(e) => {
                          e.stopPropagation();
                          open(item);
                        }}
                      >
                        <Avatar item={item} />
                        <span>
                          <strong>{item.name}</strong>
                          <small>{item.email ?? "No admin linked"}</small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span className="dir-db">{item.database_name}</span>
                      <small>{code(item.id)}</small>
                    </td>
                    <td>
                      {item.state === "ready" ? (
                        <span className="dir-ready">
                          <CheckCircle2 />
                          Ready
                        </span>
                      ) : (
                        <span className="dir-wait">
                          <Clock3 />
                          {item.id === null ? "Database only" : "Incomplete"}
                        </span>
                      )}
                    </td>
                    <td>
                      <Status item={item} />
                    </td>
                    <td>{date(item.created_at)}</td>
                    <td>
                      {item.id !== null && item.state === "ready" ? (
                        <button
                          title="Client actions"
                          aria-label={"Actions for " + item.name}
                          className="gf-more"
                          onClick={(e) => {
                            e.stopPropagation();
                            setQuick(item);
                          }}
                        >
                          <EllipsisVertical />
                        </button>
                      ) : (
                        <ChevronRight />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="dir-foot">
              <span role="status">
                {offset + 1}–{offset + list.data.length} of {list.total} clients
              </span>
              <select
                aria-label="Rows per page"
                value={size}
                onChange={(e) => {
                  limit(Number(e.target.value));
                  go(1);
                }}
              >
                {[10, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {n} / page
                  </option>
                ))}
              </select>
              <button
                aria-label="Previous page"
                disabled={current === 1}
                onClick={() => go(current - 1)}
              >
                <ChevronLeft />
              </button>
              {current}
              <button
                aria-label="Next page"
                disabled={offset + size >= list.total}
                onClick={() => go(current + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          </>
        )}
      </section>
      {quick && (
        <Actions
          item={quick}
          close={() => setQuick(undefined)}
          view={() => {
            setQuick(undefined);
            open(quick);
          }}
          done={() => {
            setQuick(undefined);
            retry();
          }}
        />
      )}
      {selected !== undefined &&
        (selected.id === null ? (
          <DatabaseInfo item={selected} close={() => open(undefined)} />
        ) : (
          <Details
            changed={retry}
            id={selected.id}
            close={() => open(undefined)}
          />
        ))}
    </div>
  );
}
