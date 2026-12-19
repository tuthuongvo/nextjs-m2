"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AccountAddress, CountryOption } from "@/lib/account";
import { Field } from "@/components/auth-form";
import { SaveForm } from "@/components/save-form";

type Props = {
  countries: CountryOption[];
  /** The address being edited; omit to add a new one */
  address?: AccountAddress;
  defaults: { firstname: string; lastname: string; country: string };
};

export function AddressForm(props: Props) {
  const router = useRouter();
  // Next.js keeps visited pages mounted: a new key clears the saved values
  const [version, setVersion] = useState(0);

  function leave() {
    setVersion((v) => v + 1);
    router.push("/account/addresses");
  }

  return (
    <div className="max-w-xl">
      <SaveForm
        key={version}
        url="/api/account/addresses"
        method={props.address ? "PATCH" : "POST"}
        submitLabel="Save address"
        onCancel={leave}
        onSaved={() => {
          leave();
          router.refresh();
        }}
      >
        <AddressFields {...props} />
      </SaveForm>
    </div>
  );
}

function AddressFields({ countries, address: a, defaults }: Props) {
  const [country, setCountry] = useState(a?.country_code ?? defaults.country);
  const selected = countries.find((c) => c.id === country);
  const regions = selected?.regions ?? [];
  const postcodeRequired = selected?.postcodeRequired ?? true;

  return (
    <>
      {a && <input type="hidden" name="uid" value={a.uid} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="First name"
          name="firstname"
          autoComplete="given-name"
          required
          maxLength={255}
          defaultValue={a?.firstname ?? defaults.firstname}
        />
        <Field
          label="Last name"
          name="lastname"
          autoComplete="family-name"
          required
          maxLength={255}
          defaultValue={a?.lastname ?? defaults.lastname}
        />
      </div>
      <Field
        label="Company (optional)"
        name="company"
        autoComplete="organization"
        maxLength={255}
        defaultValue={a?.company ?? ""}
      />
      <Select
        label="Country"
        name="country"
        autoComplete="country"
        value={country}
        onChange={setCountry}
        placeholder="Choose a country"
        options={countries.map((c) => ({ value: c.id, label: c.name }))}
      />
      <Field
        label="Street address"
        name="street1"
        autoComplete="address-line1"
        required
        maxLength={255}
        defaultValue={a?.street[0] ?? ""}
      />
      <Field
        label="Apartment, floor (optional)"
        name="street2"
        autoComplete="address-line2"
        maxLength={255}
        defaultValue={a?.street.slice(1).join(", ") ?? ""}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="City"
          name="city"
          autoComplete="address-level2"
          required
          maxLength={255}
          defaultValue={a?.city ?? ""}
        />
        <Field
          label={postcodeRequired ? "Postal code" : "Postal code (optional)"}
          name="postcode"
          autoComplete="postal-code"
          required={postcodeRequired}
          maxLength={255}
          defaultValue={a?.postcode ?? ""}
        />
      </div>
      {regions.length > 0 ? (
        <Select
          key={country}
          label="State or province"
          name="regionId"
          autoComplete="address-level1"
          defaultValue={String(
            regions.find((r) => r.id === a?.region?.region_id)?.id ?? ""
          )}
          placeholder="Choose one"
          options={regions.map((r) => ({
            value: String(r.id),
            label: r.name,
          }))}
        />
      ) : (
        <Field
          key={country}
          label="State or province (optional)"
          name="region"
          autoComplete="address-level1"
          maxLength={255}
          defaultValue={
            country === a?.country_code ? (a.region?.region ?? "") : ""
          }
        />
      )}
      <Field
        label="Phone number"
        name="telephone"
        type="tel"
        autoComplete="tel"
        required
        maxLength={255}
        defaultValue={a?.telephone ?? ""}
      />
      <div>
        <DefaultChoice use="Shipping" current={a?.default_shipping} />
        <DefaultChoice use="Billing" current={a?.default_billing} />
      </div>
    </>
  );
}

function DefaultChoice({
  use,
  current,
}: {
  use: "Shipping" | "Billing";
  current?: boolean;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        name={`default${use}`}
        defaultChecked={current}
        className="size-5 accent-ink"
      />
      Use as my default {use.toLowerCase()} address
    </label>
  );
}

function Select({
  label,
  name,
  autoComplete,
  value,
  defaultValue,
  onChange,
  placeholder,
  options,
}: {
  label: string;
  name: string;
  autoComplete: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <select
        name={name}
        autoComplete={autoComplete}
        required
        value={value}
        defaultValue={defaultValue}
        onChange={onChange && ((e) => onChange(e.target.value))}
        className="field"
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
