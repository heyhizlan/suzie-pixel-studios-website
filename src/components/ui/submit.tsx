"use client";
import { useFormStatus } from "react-dom";
export function Submit({ children, className = "btn btn-primary", pending: text = "One moment…", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { pending?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" {...rest} className={className} disabled={pending || rest.disabled}>{pending ? text : children}</button>;
}
