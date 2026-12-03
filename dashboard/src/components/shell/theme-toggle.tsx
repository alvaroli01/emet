"use client";

import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

/** Light / dark switch. The choice is kept in a cookie for a year, so the server renders the right theme on the next visit. */
export function ThemeToggle({ initial }: { initial: "light" | "dark" }) {
  const t = useTranslations("shell");
  const [theme, setTheme] = useState(initial);
  function flip() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.cookie = `emet-theme=${next}; path=/; max-age=31536000; samesite=lax`;
  }
  const label = theme === "dark" ? t("lightMode") : t("darkMode");
  return (
    <button onClick={flip} aria-label={label} title={label} className="glass-pill grid size-10 place-items-center text-white">
      {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
