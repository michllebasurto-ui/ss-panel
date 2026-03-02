import { useState, useEffect } from "react";

// ── Variables de entorno ──
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const LANDING_URL = import.meta.env.VITE_LANDING_URL || "http://localhost:4321";
const PANEL_URL = import.meta.env.VITE_PANEL_URL || "http://localhost:5173";
const DOMAIN = import.meta.env.VITE_DOMAIN || "localhost";
const ENV = import.meta.env.VITE_ENV || "development";

// ── Helpers ──
function getTenant() {
  const params = new URLSearchParams(window.location.search);
  const qTenant = params.get("tenant");
  if (qTenant) return qTenant.toLowerCase();

  const host = window.location.hostname;
  if (DOMAIN !== "localhost" && host.endsWith(`.${DOMAIN}`))
    return host.replace(`.${DOMAIN}`, "");

  return "default";
}

function getCookieName(baseName) {
  if (ENV === "development") {
    return `${baseName}_${getTenant()}`;
  }
  return baseName;
}

function getCookie(name) {
  const cookieName = getCookieName(name);
  const match = document.cookie.match(
    new RegExp("(^| )" + cookieName + "=([^;]+)")
  );
  return match ? decodeURIComponent(match[2]) : null;
}

function getAllSsCookies() {
  return document.cookie
    .split(";")
    .map((c) => c.trim())
    .filter((c) => c.startsWith("ss_"));
}

function getLandingUrl(tenant) {
  if (ENV === "production" && tenant !== "default")
    return `https://${tenant}.${DOMAIN}/`;
  if (ENV === "production") return `https://${DOMAIN}/`;
  return tenant === "default"
    ? `${LANDING_URL}/`
    : `${LANDING_URL}/?tenant=${tenant}`;
}

function getPanelUrl(tenant) {
  if (ENV === "production" && tenant !== "default")
    return `https://${tenant}.${DOMAIN}/app/`;
  if (ENV === "production") return `https://${DOMAIN}/app/`;
  return tenant === "default" ? "/app/" : `/app/?tenant=${tenant}`;
}

function getApiPath(path, tenant) {
  const tenantParam =
    tenant && tenant !== "default" ? `?tenant=${tenant}` : "";
  return `${API_URL}/api${path}${tenantParam}`;
}

function apiFetch(path, tenant, options = {}) {
  const url = getApiPath(path, tenant);
  return fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });
}

function App() {
  const [config, setConfig] = useState(null);
  const [tenantsList, setTenantsList] = useState([]);
  const [auth, setAuth] = useState(null);
  const [activeModule, setActiveModule] = useState("dashboard");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const tenant = getTenant();
  const tokenCookieName = getCookieName("ss_token");

  // Cargar config
  useEffect(() => {
    apiFetch("/tenant/config", tenant)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        setConfig(d);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, [tenant]);

  // Lista de tenants
  useEffect(() => {
    apiFetch("/tenants")
      .then((r) => r.json())
      .then((d) => setTenantsList(d))
      .catch(() => {});
  }, []);

  // Verificar sesión existente
  useEffect(() => {
    apiFetch("/auth/me", tenant)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setAuth(d);
      })
      .catch(() => {});
  }, [tenant]);

  const handleLogin = async () => {
    const res = await apiFetch("/auth/login", tenant, { method: "POST" });
    const data = await res.json();
    setAuth(data);
  };

  const handleLogout = async () => {
    await apiFetch("/auth/logout", tenant, { method: "POST" });
    setAuth(null);
  };

  const handleVerify = async () => {
    const res = await apiFetch("/auth/me", tenant);
    setAuth(
      res.ok
        ? await res.json()
        : { authenticated: false, message: "No hay sesión" }
    );
  };

  if (loading)
    return (
      <div style={styles.center}>
        <h2>⏳ Cargando...</h2>
      </div>
    );
  if (error)
    return (
      <div style={{ ...styles.center, color: "#ff6b6b" }}>
        <h2>❌ Error: {error}</h2>
        <p style={{ opacity: 0.6, marginTop: "1rem" }}>
          ¿Está corriendo el API?
        </p>
        <p style={{ opacity: 0.4, fontSize: "0.85rem" }}>API_URL: {API_URL}</p>
      </div>
    );

  const theme = config?.app?.theme || {
    primary: "#e94560",
    sidebar: "#1a1a2e",
    background: "#0f0f1a",
  };
  const modules = config?.app?.modules || [];
  const activeMod = modules.find((m) => m.key === activeModule);

  // Donde muestres las cookies, añade este contexto:
  const allCookies = getAllSsCookies();
// Nota: ss_token NO aparece aquí porque es HttpOnly (seguridad ✅)
// Solo ss_tenant es visible desde JavaScript

  return (
    <div
      style={{
        display: "flex",
        width: "100vw",
        minHeight: "100vh",
        fontFamily: "system-ui, sans-serif",
        color: "#fff",
      }}
    >
      {/* ── SIDEBAR ── */}
      <aside
        style={{
          width: "260px",
          backgroundColor: theme.sidebar,
          display: "flex",
          flexDirection: "column",
          borderRight: "1px solid rgba(255,255,255,0.1)",
        }}
      >
        <div
          style={{
            padding: "1.5rem",
            borderBottom: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <h2 style={{ color: theme.primary, fontSize: "1.1rem", margin: 0 }}>
            {config?.name}
          </h2>
          <p style={{ opacity: 0.5, fontSize: "0.8rem", marginTop: "0.3rem" }}>
            {tenant === "default" ? "Panel Principal" : `Tenant: ${tenant}`}
          </p>
          <p style={{ opacity: 0.3, fontSize: "0.7rem", marginTop: "0.2rem" }}>
            {ENV === "production" ? "🟢 Producción" : "🟡 Desarrollo"}
          </p>
        </div>

        <nav style={{ flex: 1, padding: "0.5rem 0" }}>
          {modules.map((mod) => (
            <button
              key={mod.key}
              onClick={() => mod.enabled && setActiveModule(mod.key)}
              disabled={!mod.enabled}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                width: "100%",
                padding: "0.75rem 1.5rem",
                border: "none",
                background:
                  activeModule === mod.key
                    ? `${theme.primary}22`
                    : "transparent",
                borderLeft:
                  activeModule === mod.key
                    ? `3px solid ${theme.primary}`
                    : "3px solid transparent",
                color: mod.enabled
                  ? activeModule === mod.key
                    ? theme.primary
                    : "#fff"
                  : "rgba(255,255,255,0.3)",
                cursor: mod.enabled ? "pointer" : "not-allowed",
                fontSize: "0.95rem",
                textAlign: "left",
                fontFamily: "inherit",
              }}
            >
              <span>{mod.icon}</span>
              <span>{mod.label}</span>
              {!mod.enabled && (
                <span style={{ fontSize: "0.7rem", opacity: 0.5 }}>🔒</span>
              )}
            </button>
          ))}
        </nav>

        <div
          style={{
            padding: "1rem 1.5rem",
            borderTop: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <a
            href={getLandingUrl(tenant)}
            style={{
              color: theme.primary,
              fontSize: "0.85rem",
              opacity: 0.7,
              textDecoration: "none",
            }}
          >
            ← Volver a la Landing
          </a>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <main
        style={{
          flex: 1,
          backgroundColor: theme.background,
          padding: "2rem",
          overflowY: "auto",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "2rem",
            flexWrap: "wrap",
            gap: "1rem",
          }}
        >
          <div>
            <h1
              style={{ color: theme.primary, fontSize: "1.8rem", margin: 0 }}
            >
              {activeMod?.icon} {activeMod?.label || "Dashboard"}
            </h1>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {auth?.authenticated || auth?.success ? (
              <>
                <span
                  style={{
                    padding: "0.5rem 1rem",
                    background: "rgba(34,197,94,0.2)",
                    color: "#22c55e",
                    borderRadius: "6px",
                    fontSize: "0.85rem",
                  }}
                >
                  ✅ {auth.tenant || auth.email}
                </span>
                <button
                  onClick={handleLogout}
                  style={{
                    ...styles.btnSmall,
                    background: "rgba(239,68,68,0.2)",
                    color: "#ef4444",
                  }}
                >
                  Salir
                </button>
              </>
            ) : (
              <button
                onClick={handleLogin}
                style={{
                  ...styles.btnSmall,
                  background: theme.primary,
                  color: theme.sidebar,
                  fontWeight: "bold",
                }}
              >
                🔑 Login
              </button>
            )}
          </div>
        </div>

        {/* Cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "1.5rem",
          }}
        >
          <Card theme={theme} title={`📋 ${activeMod?.label || "Dashboard"}`}>
            <p style={{ opacity: 0.7 }}>
              Contenido del módulo <strong>{activeModule}</strong>.
            </p>
            <p
              style={{
                opacity: 0.5,
                marginTop: "0.75rem",
                fontSize: "0.85rem",
              }}
            >
              Activos: {modules.filter((m) => m.enabled).length} /{" "}
              {modules.length}
            </p>
          </Card>

          {/* ── COOKIE / AUTH CARD ── */}
          <Card theme={theme} title="🍪 Sesión Aislada por Tenant">
            <p
              style={{
                opacity: 0.6,
                fontSize: "0.85rem",
                marginBottom: "0.5rem",
              }}
            >
              Cookie de este tenant:{" "}
              <code style={{ color: theme.primary }}>{tokenCookieName}</code>
            </p>
            <p
              style={{
                opacity: 0.5,
                fontSize: "0.8rem",
                marginBottom: "0.75rem",
              }}
            >
              {ENV === "production"
                ? `Aislamiento por subdominio (sin Domain en cookie)`
                : `Aislamiento por nombre: ss_token_{tenant}`}
            </p>
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                marginBottom: "0.75rem",
              }}
            >
              <button
                onClick={handleLogin}
                style={{
                  ...styles.btnSmall,
                  background: theme.primary,
                  color: theme.sidebar,
                }}
              >
                🔑 Login
              </button>
              <button
                onClick={handleVerify}
                style={{
                  ...styles.btnSmall,
                  border: `1px solid ${theme.primary}`,
                  color: theme.primary,
                  background: "transparent",
                }}
              >
                ✅ Verificar
              </button>
            </div>
            {auth && (
              <pre style={styles.pre}>{JSON.stringify(auth, null, 2)}</pre>
            )}

            {/* Mostrar todas las cookies ss_* */}
            <div
              style={{
                marginTop: "0.75rem",
                padding: "0.75rem",
                background: "rgba(0,0,0,0.3)",
                borderRadius: "6px",
              }}
            >
              <p
                style={{
                  fontSize: "0.8rem",
                  opacity: 0.7,
                  marginBottom: "0.5rem",
                }}
              >
                📦 Todas las cookies ss_* en este navegador:
              </p>
              {allCookies.length > 0 ? (
                allCookies.map((c, i) => (
                  <p
                    key={i}
                    style={{
                      fontSize: "0.75rem",
                      fontFamily: "monospace",
                      opacity: 0.6,
                      padding: "0.1rem 0",
                    }}
                  >
                    {c.split("=")[0]} ={" "}
                    <span style={{ opacity: 0.4 }}>
                      {c.split("=")[1]?.substring(0, 20)}...
                    </span>
                  </p>
                ))
              ) : (
                <p style={{ fontSize: "0.75rem", opacity: 0.4 }}>
                  Ninguna cookie ss_* encontrada
                </p>
              )}
            </div>

            <p
              style={{ opacity: 0.4, fontSize: "0.75rem", marginTop: "0.5rem" }}
            >
              💡 Haz login en diferentes tenants y verás que cada uno tiene su
              propia cookie. Ve a la Landing y verifica que la sesión es
              independiente.
            </p>
          </Card>

          {/* ── TENANT SELECTOR ── */}
          <Card theme={theme} title="🔀 Cambiar Tenant">
            <p
              style={{
                opacity: 0.5,
                fontSize: "0.8rem",
                marginBottom: "0.75rem",
              }}
            >
              Cada tenant tiene sesión independiente. Puedes estar logueado en
              varios al mismo tiempo.
            </p>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.4rem",
              }}
            >
              <a
                href={getPanelUrl("default")}
                style={{
                  ...styles.tenantLink,
                  color: theme.primary,
                  fontWeight: tenant === "default" ? "bold" : "normal",
                  background:
                    tenant === "default"
                      ? `${theme.primary}22`
                      : "rgba(0,0,0,0.2)",
                }}
              >
                🏠 Tu Sitio{" "}
                {getCookie("ss_token") && tenant !== "default"
                  ? ""
                  : tenant === "default"
                    ? "(actual)"
                    : ""}
              </a>
              {tenantsList.map((t) => (
                <a
                  key={t.key}
                  href={getPanelUrl(t.key)}
                  style={{
                    ...styles.tenantLink,
                    color: theme.primary,
                    background:
                      tenant === t.key
                        ? `${theme.primary}22`
                        : "rgba(0,0,0,0.2)",
                    fontWeight: tenant === t.key ? "bold" : "normal",
                  }}
                >
                  🏢 {t.name} ({t.key}){" "}
                  {tenant === t.key ? "(actual)" : ""}
                </a>
              ))}
            </div>
          </Card>

          {/* ── ENV DEBUG ── */}
          <Card theme={theme} title="🔧 Entorno">
            <pre
              style={{ ...styles.pre, maxHeight: "300px", overflowY: "auto" }}
            >
              {JSON.stringify(
                {
                  environment: ENV,
                  domain: DOMAIN,
                  apiUrl: API_URL,
                  landingUrl: LANDING_URL,
                  panelUrl: PANEL_URL,
                  currentTenant: tenant,
                  cookieTokenName: tokenCookieName,
                  cookieIsolation:
                    ENV === "development" ? "by-name" : "by-subdomain",
                  allSsCookies: allCookies.map((c) => c.split("=")[0]),
                  tenantConfig: config,
                },
                null,
                2
              )}
            </pre>
          </Card>
        </div>
      </main>
    </div>
  );
}

function Card({ theme, title, children }) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: "12px",
        padding: "1.5rem",
        border: "1px solid rgba(255,255,255,0.1)",
      }}
    >
      <h3
        style={{ color: theme.primary, marginBottom: "1rem", fontSize: "1rem" }}
      >
        {title}
      </h3>
      {children}
    </div>
  );
}

const styles = {
  center: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#0f0f1a",
    color: "#fff",
    fontFamily: "system-ui",
    flexDirection: "column",
  },
  btnSmall: {
    padding: "0.5rem 1rem",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontFamily: "inherit",
    fontSize: "0.85rem",
  },
  pre: {
    background: "rgba(0,0,0,0.3)",
    padding: "0.75rem",
    borderRadius: "6px",
    marginTop: "0.75rem",
    fontSize: "0.75rem",
    overflowX: "auto",
  },
  tenantLink: {
    padding: "0.5rem 0.75rem",
    background: "rgba(0,0,0,0.2)",
    borderRadius: "4px",
    textDecoration: "none",
    fontSize: "0.85rem",
  },
};

export default App;