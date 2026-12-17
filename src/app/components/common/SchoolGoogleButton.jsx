import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import api from "@/modules/AxiosInstance";
import { getMe } from "@/modules/services/authService";
import { GOOGLE_CLIENT_ID, SCHOOL_EMAIL_DOMAIN } from "src/settings/localVar";

const GSI_SRC = "https://accounts.google.com/gsi/client";
let gsiPromise = null;

// Loads Google Identity Services once per page.
const loadGsi = () => {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GSI_SRC;
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        gsiPromise = null;
        reject(new Error("Could not load Google sign-in"));
      };
      document.head.appendChild(script);
    });
  }
  return gsiPromise;
};

// Reads the email from the Google ID token, only to show a friendly error early. The BE must verify the token.
const emailFromCredential = (credential) => {
  try {
    const payload = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(atob(payload)))).email || "";
  } catch {
    return "";
  }
};

/**
 * "Sign in with your school Google account". Google returns an ID token (credential) in a popup;
 * the BE verifies it (audience = GOOGLE_CLIENT_ID, verified email on @gm.uit.edu.vn), creates the student
 * on first sign-in and sets the same auth cookie as /api/auth/login.
 * BE contract: POST /api/auth/google { credential } -> 200 { success, data: { user } } | 4xx { message }
 */
export default function SchoolGoogleButton({ className = "" }) {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const buttonRef = useRef(null);
  const [error, setError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    const handleCredential = async ({ credential }) => {
      setError("");
      const email = emailFromCredential(credential).toLowerCase();
      if (!email.endsWith(`@${SCHOOL_EMAIL_DOMAIN}`)) {
        setError(t("auth.google.reasons.domain_not_allowed", { domain: SCHOOL_EMAIL_DOMAIN }));
        return;
      }
      setSigningIn(true);
      try {
        await api.post("/api/auth/google", { credential });
        await dispatch(getMe()).unwrap();
        // Full reload: the role changes and MainRoutes swaps the whole route tree.
        window.location.replace("/");
      } catch (err) {
        setError(err.response?.data?.message || t("auth.google.reasons.oauth_failed"));
        setSigningIn(false);
      }
    };

    loadGsi()
      .then(() => {
        if (cancelled || !buttonRef.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleCredential,
          hd: SCHOOL_EMAIL_DOMAIN, // only a hint for the account chooser
          ux_mode: "popup",
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: "outline",
          size: "large",
          text: "signin_with",
          shape: "pill",
          width: 320,
          locale: i18n.language?.startsWith("vi") ? "vi" : "en",
        });
      })
      .catch(() => !cancelled && setError(t("auth.google.reasons.oauth_failed")));

    return () => {
      cancelled = true;
    };
  }, [dispatch, t, i18n.language]);

  // Hidden until the Google client id is configured (VITE_GOOGLE_CLIENT_ID).
  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div className={`w-full flex flex-col items-center gap-2 ${className}`}>
      <div className="w-full flex items-center gap-3 text-sm text-gray-400">
        <span className="flex-1 h-px bg-gray-200" />
        {t("auth.google.or")}
        <span className="flex-1 h-px bg-gray-200" />
      </div>
      {/* Keep the Google button mounted (it is rendered once); just hide it while signing in. */}
      <div ref={buttonRef} className={`min-h-11 ${signingIn ? "hidden" : ""}`} />
      {signingIn && (
        <p className="flex items-center gap-2 text-gray-600 h-11">
          <Loader2 className="w-5 h-5 animate-spin" /> {t("auth.google.signingIn")}
        </p>
      )}
      <p className="text-xs text-gray-500 text-center">{t("auth.google.hint", { domain: SCHOOL_EMAIL_DOMAIN })}</p>
      {error && <p className="text-sm text-red-600 text-center">{error}</p>}
    </div>
  );
}
