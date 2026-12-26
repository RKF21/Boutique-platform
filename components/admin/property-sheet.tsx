"use client";

import { useId, useState, useTransition } from "react";
import { CheckField, Field, FormSection, collectErrors, describedBy, pickError, toNumber } from "@/components/admin/form-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { saveProperty } from "@/lib/actions/admin";
import type { AdminExperience, AdminProperty } from "@/lib/data/admin";
import { tone } from "@/lib/design";
import { CATEGORY_LABEL } from "@/lib/format";
import { PROPERTY_CATEGORIES, propertyInputSchema } from "@/lib/validation/admin";

type FormState = {
  name: string;
  tagline: string;
  description: string;
  category: string;
  destination: string;
  country: string;
  nightlyRateUsd: string;
  maxGuests: string;
  bedrooms: string;
  bathrooms: string;
  sizeSqm: string;
  architect: string;
  yearBuilt: string;
  amenities: string;
  heroImage: string;
  gallery: string;
  freeCancellationDays: string;
  isActive: boolean;
  isFeatured: boolean;
  experienceIds: string[];
};

function initialState(property: AdminProperty | null): FormState {
  if (!property) {
    return {
      name: "",
      tagline: "",
      description: "",
      category: "BOUTIQUE_HOTEL",
      destination: "",
      country: "",
      nightlyRateUsd: "",
      maxGuests: "2",
      bedrooms: "1",
      bathrooms: "1",
      sizeSqm: "60",
      architect: "",
      yearBuilt: "",
      amenities: "",
      heroImage: "",
      gallery: "",
      freeCancellationDays: "7",
      isActive: true,
      isFeatured: false,
      experienceIds: [],
    };
  }
  return {
    name: property.name,
    tagline: property.tagline,
    description: property.description,
    category: property.category,
    destination: property.destination,
    country: property.country,
    nightlyRateUsd: String(property.nightlyRateCents / 100),
    maxGuests: String(property.maxGuests),
    bedrooms: String(property.bedrooms),
    bathrooms: String(property.bathrooms),
    sizeSqm: String(property.sizeSqm),
    architect: property.architect ?? "",
    yearBuilt: property.yearBuilt ? String(property.yearBuilt) : "",
    amenities: property.amenities.join("\n"),
    heroImage: property.heroImage,
    gallery: property.gallery.join("\n"),
    freeCancellationDays: String(property.freeCancellationDays),
    isActive: property.isActive,
    isFeatured: property.isFeatured,
    experienceIds: property.experienceIds,
  };
}

const splitLines = (value: string): string[] =>
  value
    .split(/\r?\n|,/)
    .map((v) => v.trim())
    .filter(Boolean);

const splitUrls = (value: string): string[] => value.split(/\s+/).map((v) => v.trim()).filter(Boolean);

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = create a new stay. */
  property: AdminProperty | null;
  experiences: AdminExperience[];
  onSaved: (message: string) => void;
};

export function PropertySheet({ open, onOpenChange, property, experiences, onSaved }: SheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        {/* Base UI unmounts the popup on close, so the form re-initialises on every open. */}
        <PropertyForm
          key={property?.id ?? "new"}
          property={property}
          experiences={experiences}
          onClose={() => onOpenChange(false)}
          onSaved={onSaved}
        />
      </SheetContent>
    </Sheet>
  );
}

function PropertyForm({
  property,
  experiences,
  onClose,
  onSaved,
}: {
  property: AdminProperty | null;
  experiences: AdminExperience[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const uid = useId();
  const [form, setForm] = useState<FormState>(() => initialState(property));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((prev) => ({ ...prev, [key]: value }));
  const fid = (name: string) => `${uid}-${name}`;
  const err = (name: string) => pickError(errors, name);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const payload = {
      id: property?.id,
      name: form.name,
      tagline: form.tagline,
      description: form.description,
      category: form.category,
      destination: form.destination,
      country: form.country,
      nightlyRateUsd: toNumber(form.nightlyRateUsd),
      maxGuests: toNumber(form.maxGuests),
      bedrooms: toNumber(form.bedrooms),
      bathrooms: toNumber(form.bathrooms),
      sizeSqm: toNumber(form.sizeSqm),
      architect: form.architect,
      yearBuilt: form.yearBuilt.trim() === "" ? undefined : toNumber(form.yearBuilt),
      amenities: splitLines(form.amenities),
      heroImage: form.heroImage,
      gallery: splitUrls(form.gallery),
      freeCancellationDays: toNumber(form.freeCancellationDays),
      isActive: form.isActive,
      isFeatured: form.isFeatured,
      experienceIds: form.experienceIds,
    };

    const parsed = propertyInputSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(collectErrors(parsed.error.issues));
      setFormError("Please check the highlighted fields.");
      return;
    }
    setErrors({});

    startTransition(async () => {
      try {
        const result = await saveProperty(parsed.data);
        if (result.ok) {
          onSaved(property ? `${parsed.data.name} was updated.` : `${parsed.data.name} was added at /stays/${result.slug}.`);
          onClose();
          return;
        }
        if (result.fieldErrors) setErrors(result.fieldErrors);
        setFormError(result.message);
      } catch {
        setFormError("Could not reach the server. Please try again.");
      }
    });
  };

  const text = (name: keyof FormState & string, label: string, extra?: { hint?: string; placeholder?: string; className?: string }) => (
    <Field id={fid(name)} label={label} hint={extra?.hint} error={err(name)} className={extra?.className}>
      <Input
        id={fid(name)}
        className="h-10"
        value={form[name] as string}
        placeholder={extra?.placeholder}
        onChange={(event) => set(name, event.target.value as never)}
        aria-invalid={Boolean(err(name))}
        aria-describedby={describedBy(fid(name), Boolean(extra?.hint), err(name))}
      />
    </Field>
  );

  const number = (name: keyof FormState & string, label: string, extra?: { hint?: string }) => (
    <Field id={fid(name)} label={label} hint={extra?.hint} error={err(name)}>
      <Input
        id={fid(name)}
        className="h-10"
        type="number"
        inputMode="numeric"
        min={0}
        value={form[name] as string}
        onChange={(event) => set(name, event.target.value as never)}
        aria-invalid={Boolean(err(name))}
        aria-describedby={describedBy(fid(name), Boolean(extra?.hint), err(name))}
      />
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{property ? "Edit stay" : "Add a stay"}</SheetTitle>
        <SheetDescription>
          {property
            ? `Its address, /stays/${property.slug}, never changes, so shared links keep working.`
            : "A new stay gets its address from its name and appears on the public site as soon as it is live."}
        </SheetDescription>
      </SheetHeader>

      <SheetBody className="space-y-10">
        <FormSection title="The house">
          {text("name", "Name")}
          {text("tagline", "Tagline", { hint: "One sentence under the name." })}
          <Field id={fid("description")} label="Description" hint="Separate paragraphs with a blank line." error={err("description")}>
            <Textarea
              id={fid("description")}
              rows={7}
              value={form.description}
              onChange={(event) => set("description", event.target.value)}
              aria-invalid={Boolean(err("description"))}
              aria-describedby={describedBy(fid("description"), true, err("description"))}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={fid("category")} label="Type" error={err("category")}>
              <NativeSelect id={fid("category")} value={form.category} onChange={(event) => set("category", event.target.value)}>
                {PROPERTY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {text("architect", "Architect (optional)")}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {text("destination", "Destination")}
            {text("country", "Country")}
          </div>
        </FormSection>

        <FormSection title="Capacity and price">
          <div className="grid gap-5 sm:grid-cols-2">
            {number("nightlyRateUsd", "Nightly rate (USD)", { hint: "Whole dollars. Existing bookings keep the price they were made at." })}
            {number("freeCancellationDays", "Free cancellation (days before)")}
          </div>
          <div className="grid gap-5 sm:grid-cols-4">
            {number("maxGuests", "Sleeps")}
            {number("bedrooms", "Bedrooms")}
            {number("bathrooms", "Bathrooms")}
            {number("sizeSqm", "Size (m²)")}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">{number("yearBuilt", "Year built (optional)")}</div>
        </FormSection>

        <FormSection title="Amenities">
          <Field id={fid("amenities")} label="Amenities" hint="One per line. Guests can filter stays by these." error={err("amenities")}>
            <Textarea
              id={fid("amenities")}
              rows={6}
              value={form.amenities}
              onChange={(event) => set("amenities", event.target.value)}
              aria-invalid={Boolean(err("amenities"))}
              aria-describedby={describedBy(fid("amenities"), true, err("amenities"))}
            />
          </Field>
        </FormSection>

        <FormSection title="Images">
          {text("heroImage", "Hero image URL", { hint: "https only, from images.unsplash.com." })}
          <Field id={fid("gallery")} label="Gallery (optional)" hint="One URL per line, up to 12." error={err("gallery")}>
            <Textarea
              id={fid("gallery")}
              rows={4}
              value={form.gallery}
              onChange={(event) => set("gallery", event.target.value)}
              aria-invalid={Boolean(err("gallery"))}
              aria-describedby={describedBy(fid("gallery"), true, err("gallery"))}
            />
          </Field>
        </FormSection>

        <FormSection title="Experiences guests can add">
          {experiences.length === 0 ? (
            <p className={`text-sm ${tone.muted}`}>No experiences exist yet. Add some in the Experiences tab.</p>
          ) : (
            <div data-lenis-prevent className={`max-h-60 space-y-3 overflow-y-auto rounded-sm border p-4 ${tone.line}`}>
              {experiences.map((experience) => (
                <CheckField
                  key={experience.id}
                  id={fid(`exp-${experience.id}`)}
                  label={experience.title}
                  hint={`${experience.destination}${experience.isActive ? "" : " (hidden)"}`}
                  checked={form.experienceIds.includes(experience.id)}
                  onChange={(checked) =>
                    set(
                      "experienceIds",
                      checked ? [...form.experienceIds, experience.id] : form.experienceIds.filter((id) => id !== experience.id),
                    )
                  }
                />
              ))}
            </div>
          )}
          {err("experienceIds") ? (
            <p role="alert" className="text-xs text-destructive">
              {err("experienceIds")}
            </p>
          ) : null}
        </FormSection>

        <FormSection title="Visibility">
          <CheckField
            id={fid("isActive")}
            checked={form.isActive}
            onChange={(checked) => set("isActive", checked)}
            label="Live"
            hint="Hidden stays disappear from search and cannot be booked. Existing reservations are unaffected."
          />
          <CheckField
            id={fid("isFeatured")}
            checked={form.isFeatured}
            onChange={(checked) => set("isFeatured", checked)}
            label="Featured"
            hint="Shown on the home page and listed first on /stays."
          />
        </FormSection>
      </SheetBody>

      <SheetFooter>
        {formError ? (
          <p role="alert" className="mr-auto self-center text-sm text-destructive">
            {formError}
          </p>
        ) : null}
        <Button type="button" variant="outline" className="h-10 px-5" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 px-6" disabled={pending}>
          {pending ? "Saving…" : property ? "Save changes" : "Add stay"}
        </Button>
      </SheetFooter>
    </form>
  );
}
