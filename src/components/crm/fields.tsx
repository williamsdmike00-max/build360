import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
      {message}
    </p>
  );
}

type Common = { id: string; label: string; error?: string; className?: string };

export function TextField({ id, label, error, className, ...props }: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : undefined} {...props} />
      <FieldError id={id} message={error} />
    </div>
  );
}

export function SelectField({ id, label, error, className, children, ...props }: Common & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <Select id={id} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : undefined} {...props}>
        {children}
      </Select>
      <FieldError id={id} message={error} />
    </div>
  );
}

export function TextAreaField({ id, label, error, className, ...props }: Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : undefined} {...props} />
      <FieldError id={id} message={error} />
    </div>
  );
}
