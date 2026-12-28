"use client";
import {useEffect, useRef, useState} from "react";
import Link from "next/link";
import {Leaf, Lock} from "lucide-react";
import {Button} from "./ui/button";

export function PinGate({ar, setAr, onUnlocked, onCancel, limit}) {
  const t = (en, arabic) => (ar ? arabic : en);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function submitPin(candidate) {
    const code = (candidate ?? pin).trim();
    if (!code || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        credentials: "same-origin",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({pin: code}),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 429) {
          const secs = data?.retry_after || 60;
          setError(t(`Too many attempts. Please wait ${secs}s and try again.`, `محاولات كثيرة جداً. يرجى الانتظار ${secs} ثانية ثم المحاولة.`));
        } else {
          setError(t("Invalid PIN. Please check the access code and try again.", "رمز الدخول غير صحيح. تحقق من الرمز وحاول مرة أخرى."));
        }
        setPin("");
        inputRef.current?.focus();
        return;
      }
      onUnlocked(data?.label || "judge");
    } catch {
      setError(t("Unable to reach server. Please try again.", "تعذّر الاتصال بالخادم. حاول مرة أخرى."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pin-shell">
      <div className="pin-card">
        <div className="bar" style={{marginBottom: 20}}>
          <span className="brand-link" style={{padding: 0}}>
            <span className="brand-mark"><Leaf size={13}/></span>
            <span>SaveEvery<span className="brand-bite">Bite</span></span>
          </span>
          <Button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setAr(!ar);
              localStorage.lang = ar ? "en" : "ar";
            }}
          >
            {ar ? "EN" : "عربي"}
          </Button>
        </div>

        <div className="pin-icon" aria-hidden="true">
          <Lock size={18}/>
        </div>
        <h1>{t("Enter Access PIN", "أدخل رمز الدخول")}</h1>
        <p className="pin-sub">
          {onCancel ? t(`Use your PIN to share the daily pool of ${limit} AI requests.`, `استخدم رمزك للوصول إلى الحصة المشتركة البالغة ${limit} طلب ذكاء اصطناعي يومياً.`) : t(
            "Enter your evaluation PIN to unlock the SaveEveryBite operations workspace and AI agents.",
            "أدخل رمز التقييم لفتح مساحة عمل عمليات SaveEveryBite ووكلاء الذكاء الاصطناعي.",
          )}
        </p>

        <form
          onSubmit={e => {
            e.preventDefault();
            submitPin(pin);
          }}
        >
          <label htmlFor="access-pin" style={{marginTop: 0}}>
            {t("Access PIN", "رمز الدخول")}
          </label>
          <input
            ref={inputRef}
            id="access-pin"
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            maxLength={12}
            className="pin-input"
            placeholder="••••••"
            value={pin}
            disabled={busy}
            onChange={e => {
              const next = e.target.value.replace(/\s+/g, "");
              setPin(next);
              setError("");
            }}
          />

          {error && (
            <p className="pin-error" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" className="pin-submit" disabled={busy || !pin.trim()}>
            {busy ? t("Verifying…", "جارٍ التحقق…") : onCancel ? t("Use PIN", "استخدام الرمز") : t("Unlock Workspace", "فتح مساحة العمل")}
          </Button>
        </form>

        <div className="pin-footer">
          <small>{t("Session stays unlocked for 7 days on this browser.", "تبقى الجلسة مفتوحة لمدة 7 أيام في هذا المتصفح.")}</small>
          {onCancel ? <Button type="button" disabled={busy} onClick={onCancel}>{t("Cancel", "إلغاء")}</Button> : <Link href="/play">{t("Or try AI Rescue Game", "أو جرّب لعبة الإنقاذ")} {t("→", "←")}</Link>}
        </div>
      </div>
    </div>
  );
}
