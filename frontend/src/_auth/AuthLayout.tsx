import { Outlet, Navigate } from "react-router-dom";
import { useEffect } from "react";
import { useTheme } from "@/context/theme-context";
import { useUserContext } from "@/context/userContext";
import AuthFooter from "./AuthFooter";

// ─────────────────────────────────────────────────────────────────────────
// DESIGN KNOBS — the handful of things likely to change if this page gets
// redesigned again. Edit here rather than hunting through the JSX below.
// ─────────────────────────────────────────────────────────────────────────

/** Full-page backdrop photo, behind the card and footer. Swap the file in
 *  public/assets/images/ and update this path to use a different one. */
const BACKGROUND_IMAGE = "/assets/images/loginbg.png";

/** Darkens the backdrop photo so the white card + footer text stay legible
 *  no matter how bright that part of the photo is. Raise the /NN toward
 *  /60 for a darker page, lower it toward /15 for a brighter one. */
const BACKDROP_DARKEN_CLASS = "bg-[#050B24]/35";

/**
 * Where the card (sign-in form) sits over the backdrop.
 *  - justify-start (+ pl-*) → left-aligned — current choice, matches the
 *    original two-panel layout's card position.
 *  - justify-center        → dead center, iCloud-style.
 *  - justify-end (+ pr-*)  → right-aligned.
 *
 * Tailwind's default spacing scale SKIPS some numbers (…44, 48, 52, 56…—
 * there is no 50). A class like `pl-50` silently compiles to nothing, no
 * warning, no error — it just looks like your change did nothing. Two ways
 * around it: pick a number that's actually on the scale, or use an
 * arbitrary value, which accepts any exact size: `pl-[200px]`.
 */
const CARD_POSITION_CLASSES = "items-center justify-start px-6 py-16 sm:px-12 lg:pl-[200px] lg:pr-6";

// === COMPONENT DEFINITION ===
// Shell for the auth pages: one full-bleed background photo, the routed
// form card on top of it (position controlled by CARD_POSITION_CLASSES
// above), and the shared footer. Deliberately a single flat background
// rather than a split left/right layout — that was tried and dropped
// because keeping two independently-styled panels visually seamless (no
// hard edge where they meet) turned out to be fragile to maintain; one
// photo behind everything sidesteps the problem entirely.
const AuthLayout = () => {
  const { isAuthenticated } = useUserContext();
  const { pauseTheme, resumeTheme } = useTheme();

  // Auth pages always render in the light appearance, regardless of the
  // user's site-wide dark/light preference — pause the theme switcher for
  // as long as this layout is mounted, resume it on the way out.
  useEffect(() => {
    pauseTheme();
    return resumeTheme;
  }, [pauseTheme, resumeTheme]);

  if (isAuthenticated) {
    return <Navigate to="/" />;
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#050B24]">
      {/* === Full-page background photo === */}
      <div className="fixed inset-0 z-0">
        <img src={BACKGROUND_IMAGE} alt="" className="h-full w-full object-cover" />
        <div className={`absolute inset-0 ${BACKDROP_DARKEN_CLASS}`} />
      </div>

      {/* === CARD (routed sign-in form) === */}
      <main className={`relative z-10 flex flex-1 ${CARD_POSITION_CLASSES}`}>
        <Outlet />
      </main>

      <AuthFooter />
    </div>
  );
};

// === EXPORT ===
export default AuthLayout;
