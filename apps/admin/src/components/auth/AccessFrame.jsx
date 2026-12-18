import { useState } from "react";
import { ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
const apparel = "/login-apparel.png";

export function AccessFrame({ title, description, children, footer }) {
  return (
    <main className="flex h-dvh flex-col items-center overflow-auto bg-white text-neutral-950 [color-scheme:light] sm:bg-[#f5f4f2] sm:px-5 sm:py-8">
      <section aria-labelledby="access-title" className="sm:my-auto w-full max-w-[460px] shrink-0 overflow-hidden bg-white sm:rounded-3xl sm:shadow-[0_14px_54px_-20px_#291d1226,0_2px_6px_#291d120a] sm:ring-1 sm:ring-black/5">
        <div className="relative h-[clamp(76px,20dvh,182px)] overflow-hidden [@media(max-height:490px)]:hidden">
          <img src={apparel} alt="" className="absolute inset-0 size-full object-cover object-[50%_38%]" />
          <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent" />
        </div>
        <div className="px-6 pb-7 pt-2 sm:px-10 sm:pb-9 [@media(max-height:490px)]:pt-6">
          <div className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <img src="/brand-logo.png" alt="" className="size-8" />ScottOne
          </div>
          <h1 aria-live="polite" id="access-title" className="mt-6 text-[28px] font-semibold leading-tight tracking-tight">{title}</h1>
          <div className="mt-2 text-[15px] leading-relaxed text-neutral-600">{description}</div>
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 border-t border-neutral-200 pt-4 text-center text-sm text-neutral-600">{footer}</div>}
        </div>
      </section>
    </main>
  );
}

export function TextAction({ children, ...props }) {
  return <Button type="button" variant="link" className="h-auto min-h-11 whitespace-normal px-0 py-1 font-semibold text-[#ae1522] focus-visible:ring-[#ae1522]" {...props}>{children}</Button>;
}

export function AccessSubmit({ children, pending, ...props }) {
  return <Button type="submit" disabled={!!pending} className="min-h-12 w-full whitespace-normal rounded-xl bg-[#cf1726] text-base font-semibold text-white hover:bg-[#b51422] focus-visible:ring-[#ae1522] focus-visible:ring-offset-2 disabled:opacity-75" {...props}>
    {pending ? <><LoaderCircle aria-hidden className="motion-safe:animate-spin" />{pending}</> : <>{children}<ArrowRight aria-hidden /></>}
  </Button>;
}

export const inputStyle = "h-12 rounded-xl border-neutral-300 bg-white px-3.5 text-neutral-950 placeholder:text-neutral-500 focus-visible:border-[#ae1522] focus-visible:ring-[#ae1522] md:text-base";

export function PasswordInput({ id, label = "Password", ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return <div className="space-y-2">
    <Label className="font-semibold" htmlFor={id}>{label}</Label>
    <div className="relative">
      <Input id={id} type={visible ? "text" : "password"} className={inputStyle + " pr-12"} required {...props} />
      <Button type="button" variant="ghost" className="absolute inset-y-0 right-0 size-12 rounded-xl text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950" disabled={props.disabled}
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}>
        <Icon aria-hidden />
      </Button>
    </div>
  </div>;
}

export function AccessError({ message }) {
  return message ? <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm leading-relaxed text-red-900" role="alert" id="access-error">
    <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{message}
  </div> : null;
}
