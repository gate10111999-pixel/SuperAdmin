import Directory from "./Activity/ManageClient/Directory";
import CreateClient from "./Activity/CreateClient/CreateClient";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  CreditCard,
  Layers3,
  LayoutDashboard,
  LifeBuoy,
  LoaderCircle,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Brand } from "./Icon";

type Props = { busy: boolean; onLogout: () => void };

const sections = [
  {
    title: "Workspace",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "clients", label: "Client Management", icon: Building2 },
      { id: "create-client", label: "Create New Client", icon: UserPlus },
      { id: "plans", label: "Subscription Plans", icon: Layers3 },
      { id: "payments", label: "Payments", icon: CreditCard },
      { id: "users", label: "User Management", icon: Users },
      { id: "reports", label: "Reports", icon: ChartNoAxesCombined },
    ],
  },
  {
    title: "Administration",
    items: [
      { id: "support", label: "Support Tickets", icon: LifeBuoy },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
] as const;

const pages = sections.flatMap((group) => [...group.items]);
function currentPage() {
  return pages.find((p) => p.id === window.location.hash.slice(1)) ?? pages[0];
}

function Skyline() {
  return (
    <svg
      className="gf-city"
      aria-hidden="true"
      viewBox="0 0 280 104"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinejoin="round"
    >
      <circle cx="188" cy="38" r="26" strokeDasharray="2 3" />
      <path d="M0 88H11V63H33V88H44V38L67 29L88 38V69H108V49H134V77H157V23L176 15L198 24V88H218V53L236 47L250 53V86H280M67 29V88M176 15V91M236 47V88M0 95H280" />
      <path d="M36 94V78H54V94M82 94V73H102V94M115 94V75L132 68L149 75V94M123 94V80L132 76L141 80V94M205 94V68H213V94M253 94V74H276V94" />
      {[44, 53, 62, 71].map((y) => (
        <path key={y} d={`M50 ${y}h10m13 0h8m82 0h7m12 0h10m32 0h7`} />
      ))}
      <path d="M163 32h7m12 0h10m-29 5h7m12 0h10m-78 20h14m-14 6h14M16 71h10m-10 6h10M95 28q5 -1 8 4q3 -5 8 -4m5 -9q4 0 6 3q3 -4 6 -3" />
    </svg>
  );
}

export default function Dashboard({ busy, onLogout }: Props) {
  const [page, setPage] = useState(currentPage);
  const [compact, setCompact] = useState(false);
  const [opened, setOpened] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const change = () => {
      setPage(currentPage());
      drawer.current?.close();
    };
    const wide = window.matchMedia("(min-width: 801px)");
    const resize = () => {
      if (wide.matches) drawer.current?.close();
    };
    window.addEventListener("hashchange", change);
    wide.addEventListener("change", resize);
    const timer = window.setInterval(() => setToday(new Date()), 60000);
    return () => {
      window.removeEventListener("hashchange", change);
      wide.removeEventListener("change", resize);
      window.clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    const old = document.title;
    document.title = page.label + " · Gateflow Super Admin";
    return () => {
      document.title = old;
    };
  }, [page]);

  function navigation(mobile: boolean) {
    return (
      <div className="gf-side">
        <div className="gf-logo">
          <Brand />
          {mobile && (
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => drawer.current?.close()}
            >
              <X />
            </button>
          )}
        </div>
        <nav aria-label="Super Admin">
          {sections.map(({ title, items }) => (
            <div className="gf-group" key={title}>
              <div className="gf-group-name">{title}</div>
              {items.map(({ id, label, icon: Icon }) => (
                <a
                  key={id}
                  href={"#" + id}
                  aria-label={label}
                  title={label}
                  aria-current={page.id === id ? "page" : undefined}
                  onClick={() => drawer.current?.close()}
                >
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                  {page.id === id && <i aria-hidden="true" />}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="gf-art">
          <Skyline />
        </div>
        <div className="gf-bottom">
          <button
            type="button"
            className="gf-logout"
            aria-label="Logout"
            title="Logout"
            disabled={busy}
            onClick={onLogout}
          >
            {busy ? <LoaderCircle className="spin" /> : <LogOut />}
            <span>{busy ? "Signing out…" : "Logout"}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={"gf-admin" + (compact ? " gf-compact" : "")}>
      <style>{styles}</style>
      <aside className="gf-desktop" id="gf-sidebar">
        {navigation(false)}
      </aside>
      <dialog
        ref={drawer}
        id="gf-drawer"
        aria-label="Navigation"
        onClose={() => setOpened(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current?.close();
        }}
      >
        {navigation(true)}
      </dialog>
      <div className="gf-work">
        <header>
          <button
            type="button"
            className="gf-toggle gf-wide"
            aria-expanded={!compact}
            aria-controls="gf-sidebar"
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCompact(!compact)}
          >
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <button
            type="button"
            className="gf-toggle gf-mobile"
            aria-label="Open navigation"
            aria-controls="gf-drawer"
            aria-expanded={opened}
            onClick={() => {
              drawer.current?.showModal();
              setOpened(true);
            }}
          >
            <Menu />
          </button>
          <h1 aria-live="polite">{page.label}</h1>
          <div className="gf-meta">
            <div className="gf-date">
              <CalendarDays />
              {today.toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </div>
            <div className="gf-role">
              <ShieldCheck />
              Super Admin
            </div>
          </div>
        </header>
        <main aria-label={page.label} key={page.id}>
          {page.id === "clients" && <Directory />}
          {page.id === "create-client" && <CreateClient />}
        </main>
      </div>
    </div>
  );
}

const styles = `
.gf-admin{--rail:270px;display:grid;grid-template-columns:var(--rail) minmax(0,1fr);font:14px "Manrope Variable",Arial,sans-serif;min-height:100dvh;color:#173331;background:#f7f9f9;transition:grid-template-columns .2s ease}
.gf-admin.gf-compact{--rail:82px}
.gf-admin button{background:none;border:0;padding:0;font:inherit;cursor:pointer;color:inherit}
.gf-admin :is(button,a):focus-visible{outline:3px solid #41cbb0;outline-offset:2px}
.gf-admin svg{flex:none;width:20px;height:20px;stroke-width:1.8}
.gf-desktop{position:sticky;top:0;height:100dvh;min-width:0}
.gf-side{display:flex;flex-direction:column;height:100%;background:linear-gradient(156deg,#103b3b 0%,#092d30 44%,#07282b);color:white;overflow:hidden}
.gf-logo{height:92px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 28px}
.gf-logo strong{display:flex;align-items:center;gap:10px;font-weight:800;font-size:26px;letter-spacing:-1.2px}
.gf-logo strong svg{height:35px;width:35px;fill:#68ebc2}
.gf-side nav{padding:8px 16px 12px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#396161 transparent;flex-shrink:1}
.gf-group+.gf-group{margin-top:20px;padding-top:20px;border-top:1px solid #ffffff19}
.gf-group-name{font-weight:750;font-size:10.5px;letter-spacing:1.65px;text-transform:uppercase;color:#8eb4b1;margin:4px 14px 12px}
.gf-side nav a,.gf-side .gf-logout{display:flex;align-items:center;justify-content:flex-start;gap:14px;border-radius:11px;min-height:47px;margin:4px 0;padding:0 15px;color:#d1e2df;text-decoration:none;font-size:14px;font-weight:600;white-space:nowrap;transition:background .16s,color .16s}
.gf-side nav a:hover,.gf-side .gf-logout:hover{background:#ffffff10;color:white}
.gf-side nav a[aria-current]{background:#a3f3d8;color:#093e36;font-weight:800}
.gf-side nav i{width:6px;height:6px;background:#08795f;margin-left:auto;border-radius:50%}
.gf-art{display:flex;flex:1 8 108px;align-items:end;overflow:hidden;min-height:0;pointer-events:none}
.gf-art .gf-city{width:100%;height:auto;color:#74cbb5;opacity:.28;stroke-width:1.1}
.gf-bottom{border-top:1px solid #ffffff1a;padding:12px 16px max(16px,env(safe-area-inset-bottom));flex:none}
.gf-side .gf-logout{width:100%;margin:0}
.gf-side .gf-logout svg{color:#ffb7aa}
.gf-side .gf-logout:hover{color:#ffd9cf;background:#fa907618}
.gf-side .gf-logout:disabled{cursor:wait;opacity:.7}
.gf-compact .gf-desktop :is(span,.gf-group-name,i,.gf-city){display:none}
.gf-compact .gf-desktop .gf-logo{padding:0;justify-content:center}
.gf-compact .gf-desktop .gf-logo strong{font-size:0;gap:0}
.gf-compact .gf-desktop :is(a,.gf-logout){justify-content:center;gap:0;padding:0}
.gf-work header{background:#fff;border-bottom:1px solid #e3ebea;display:flex;align-items:center;gap:17px;padding:0 clamp(18px,2.6vw,48px);height:82px}
.gf-work h1{font-size:22px;letter-spacing:-.75px;font-weight:800;margin:0;line-height:1.25}
.gf-work .gf-toggle,.gf-logo button{display:grid;place-items:center;width:36px;height:36px;flex:none;color:#4a6563;border-radius:9px}
.gf-logo button{color:white}
.gf-work .gf-toggle:hover{background:#e8f4f1}
.gf-work .gf-toggle svg{width:22px;height:22px}
.gf-work .gf-mobile{display:none}
.gf-meta,.gf-date,.gf-role{display:flex;align-items:center;gap:9px;font-weight:650;font-size:13px}
.gf-meta{margin-left:auto;gap:22px;white-space:nowrap}
.gf-date{color:#607472}
.gf-meta svg{width:17px;height:17px}
.gf-role{padding:9px 14px;border-radius:22px;background:#e7f7f1;color:#006552}
#gf-drawer{background:#092d30;position:fixed;inset:0 auto 0 0;margin:0;padding:0;border:0;border-radius:0;width:min(294px,88vw);max-width:none;max-height:none;height:100dvh;overflow:hidden}
#gf-drawer::backdrop{background:#061e2380;backdrop-filter:blur(3px)}
@media(max-width:800px){
 .gf-admin{display:block}
 .gf-desktop,.gf-work .gf-wide,.gf-date{display:none}
 .gf-work .gf-mobile{display:grid}
 .gf-work header{height:68px;padding:0 14px;gap:10px}
 .gf-work h1{font-size:18px;letter-spacing:-.5px}
 .gf-role{font-size:11px;gap:5px;padding:7px 10px}
 .gf-logo{height:74px;padding:0 22px}
}
@media(max-width:430px){.gf-role{font-size:0;gap:0;padding:8px}.gf-role svg{width:19px;height:19px}}
@media(max-height:710px){.gf-logo{height:66px}.gf-group+.gf-group{margin-top:12px;padding-top:12px}.gf-side nav a{min-height:42px}.gf-bottom{padding-block:8px}}
@media(prefers-reduced-motion:reduce){.gf-admin,.gf-admin *{transition:none!important}}
`;
