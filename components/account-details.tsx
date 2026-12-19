"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Field } from "@/components/auth-form";
import { SaveForm } from "@/components/save-form";
import { customerChanged } from "@/lib/customer";

type Props = { firstname: string; lastname: string; email: string };
type Editing = "name" | "email" | "password" | null;

export function AccountDetails({ firstname, lastname, email }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const [notice, setNotice] = useState("");

  function open(form: Editing) {
    setNotice("");
    setEditing(form);
  }

  function done(message: string) {
    setEditing(null);
    setNotice(message);
    customerChanged();
    router.refresh();
  }

  const currentPassword = (
    <Field
      label="Current password"
      name="currentPassword"
      type="password"
      autoComplete="current-password"
      required
    />
  );

  return (
    <div className="max-w-xl">
      <p
        aria-live="polite"
        className={notice ? "mb-4 bg-surface px-4 py-3 text-sm" : "sr-only"}
      >
        {notice}
      </p>
      <div className="divide-y divide-line border-y border-line">
        <Row
          label="Name"
          value={`${firstname} ${lastname}`}
          action="Edit name"
          onClick={() => open("name")}
        >
          {editing === "name" && (
            <SaveForm
              url="/api/account"
              method="PATCH"
              submitLabel="Save name"
              onCancel={() => setEditing(null)}
              onSaved={() => done("Your name is saved.")}
            >
              <Field
                label="First name"
                name="firstname"
                autoComplete="given-name"
                required
                maxLength={100}
                defaultValue={firstname}
              />
              <Field
                label="Last name"
                name="lastname"
                autoComplete="family-name"
                required
                maxLength={100}
                defaultValue={lastname}
              />
            </SaveForm>
          )}
        </Row>

        <Row
          label="Email"
          value={email}
          action="Change email"
          onClick={() => open("email")}
        >
          {editing === "email" && (
            <SaveForm
              url="/api/account/email"
              method="POST"
              submitLabel="Change email"
              onCancel={() => setEditing(null)}
              onSaved={() =>
                done("Your email is changed. Use it the next time you sign in.")
              }
            >
              <Field
                label="New email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
              />
              {currentPassword}
            </SaveForm>
          )}
        </Row>

        <Row
          label="Password"
          value="••••••••"
          action="Change password"
          onClick={() => open("password")}
        >
          {editing === "password" && (
            <SaveForm
              url="/api/account/password"
              method="POST"
              submitLabel="Change password"
              onCancel={() => setEditing(null)}
              onSaved={() => done("Your password is changed.")}
            >
              {currentPassword}
              <Field
                label="New password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                hint="At least 8 characters, mixing three of: lowercase, uppercase, numbers, symbols."
                required
                minLength={8}
                maxLength={128}
              />
            </SaveForm>
          )}
        </Row>
      </div>
    </div>
  );
}

/** Shows the value with an edit button, or the form in their place. */
function Row({
  label,
  value,
  action,
  onClick,
  children,
}: {
  label: string;
  value: string;
  action: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <div className="py-5">
      {children || (
        <div className="flex flex-wrap items-center justify-between gap-x-6">
          <div className="min-w-0">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-0.5 font-medium [overflow-wrap:anywhere]">
              {value}
            </p>
          </div>
          <button
            type="button"
            onClick={onClick}
            className="text-link min-h-11 text-sm font-medium"
          >
            {action}
          </button>
        </div>
      )}
    </div>
  );
}
