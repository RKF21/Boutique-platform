"use client";

import { useId, useState, useTransition } from "react";
import { CheckField, Field, FormSection, collectErrors, describedBy, pickError, toNumber } from "@/components/admin/form-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { saveExperience } from "@/lib/actions/admin";
import type { AdminExperience, AdminProperty } from "@/lib/data/admin";
import { tone } from "@/lib/design";
import { EXPERIENCE_LABEL } from "@/lib/format";
import { EXPERIENCE_CATEGORIES, experienceInputSchema } from "@/lib/validation/admin";

type FormState = {
  title: string;
  summary: string;
  description: string;
  category: string;
  destination: string;
  durationMinutes: string;
  pricePerGuestUsd: string;
  maxGuests: string;
  image: string;
  isActive: boolean;
  propertyIds: string[];
};

function initialState(experience: AdminExperience | null): FormState {
  if (!experience) {
    return {
      title: "",
      summary: "",
      description: "",
      category: "CULINARY",
      destination: "",
      durationMinutes: "120",
      pricePerGuestUsd: "",
      maxGuests: "6",
      image: "",
      isActive: true,
      propertyIds: [],
    };
  }
  return {
    title: experience.title,
    summary: experience.summary,
    description: experience.description,
    category: experience.category,
    destination: experience.destination,
    durationMinutes: String(experience.durationMinutes),
    pricePerGuestUsd: String(experience.pricePerGuestCents / 100),
    maxGuests: String(experience.maxGuests),
    image: experience.image,
    isActive: experience.isActive,
    propertyIds: experience.propertyIds,
  };
}

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = create a new experience. */
  experience: AdminExperience | null;
  properties: AdminProperty[];
  onSaved: (message: string) => void;
};

export function ExperienceSheet({ open, onOpenChange, experience, properties, onSaved }: SheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <ExperienceForm
          key={experience?.id ?? "new"}
          experience={experience}
          properties={properties}
          onClose={() => onOpenChange(false)}
          onSaved={onSaved}
        />
      </SheetContent>
    </Sheet>
  );
}

function ExperienceForm({
  experience,
  properties,
  onClose,
  onSaved,
}: {
  experience: AdminExperience | null;
  properties: AdminProperty[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const uid = useId();
  const [form, setForm] = useState<FormState>(() => initialState(experience));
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
      id: experience?.id,
      title: form.title,
      summary: form.summary,
      description: form.description,
      category: form.category,
      destination: form.destination,
      durationMinutes: toNumber(form.durationMinutes),
      pricePerGuestUsd: toNumber(form.pricePerGuestUsd),
      maxGuests: toNumber(form.maxGuests),
      image: form.image,
      isActive: form.isActive,
      propertyIds: form.propertyIds,
    };

    const parsed = experienceInputSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(collectErrors(parsed.error.issues));
      setFormError("Please check the highlighted fields.");
      return;
    }
    setErrors({});

    startTransition(async () => {
      try {
        const result = await saveExperience(parsed.data);
        if (result.ok) {
          onSaved(experience ? `${parsed.data.title} was updated.` : `${parsed.data.title} was added.`);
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

  const text = (name: keyof FormState & string, label: string, extra?: { hint?: string }) => (
    <Field id={fid(name)} label={label} hint={extra?.hint} error={err(name)}>
      <Input
        id={fid(name)}
        className="h-10"
        value={form[name] as string}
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
        <SheetTitle>{experience ? "Edit experience" : "Add an experience"}</SheetTitle>
        <SheetDescription>
          Experiences are priced per guest and offered on the stays you attach them to.
        </SheetDescription>
      </SheetHeader>

      <SheetBody className="space-y-10">
        <FormSection title="The experience">
          {text("title", "Title")}
          {text("summary", "Summary", { hint: "One line shown on cards." })}
          <Field id={fid("description")} label="Description" hint="Separate paragraphs with a blank line." error={err("description")}>
            <Textarea
              id={fid("description")}
              rows={6}
              value={form.description}
              onChange={(event) => set("description", event.target.value)}
              aria-invalid={Boolean(err("description"))}
              aria-describedby={describedBy(fid("description"), true, err("description"))}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={fid("category")} label="Category" error={err("category")}>
              <NativeSelect id={fid("category")} value={form.category} onChange={(event) => set("category", event.target.value)}>
                {EXPERIENCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {EXPERIENCE_LABEL[c]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {text("destination", "Destination")}
          </div>
        </FormSection>

        <FormSection title="Price and capacity">
          <div className="grid gap-5 sm:grid-cols-3">
            {number("pricePerGuestUsd", "Per guest (USD)")}
            {number("durationMinutes", "Duration (minutes)")}
            {number("maxGuests", "Up to guests")}
          </div>
        </FormSection>

        <FormSection title="Image">
          {text("image", "Image URL", { hint: "https only, from images.unsplash.com." })}
        </FormSection>

        <FormSection title="Available on these stays">
          {properties.length === 0 ? (
            <p className={`text-sm ${tone.muted}`}>No stays exist yet.</p>
          ) : (
            <div data-lenis-prevent className={`max-h-60 space-y-3 overflow-y-auto rounded-sm border p-4 ${tone.line}`}>
              {properties.map((property) => (
                <CheckField
                  key={property.id}
                  id={fid(`stay-${property.id}`)}
                  label={property.name}
                  hint={`${property.destination}${property.isActive ? "" : " (hidden)"}`}
                  checked={form.propertyIds.includes(property.id)}
                  onChange={(checked) =>
                    set(
                      "propertyIds",
                      checked ? [...form.propertyIds, property.id] : form.propertyIds.filter((id) => id !== property.id),
                    )
                  }
                />
              ))}
            </div>
          )}
          {err("propertyIds") ? (
            <p role="alert" className="text-xs text-destructive">
              {err("propertyIds")}
            </p>
          ) : null}
        </FormSection>

        <FormSection title="Visibility">
          <CheckField
            id={fid("isActive")}
            checked={form.isActive}
            onChange={(checked) => set("isActive", checked)}
            label="Live"
            hint="Hidden experiences cannot be added to new bookings. Existing reservations keep them."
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
          {pending ? "Saving…" : experience ? "Save changes" : "Add experience"}
        </Button>
      </SheetFooter>
    </form>
  );
}
