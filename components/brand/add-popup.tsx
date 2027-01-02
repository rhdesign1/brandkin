"use client";

import { useState } from "react";
import { Button, FormField, Popup, TextInput } from "@wideset/react";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";

const AddIcon = hi(Add01Icon);

/** A header button that asks for one line of text. `onAdd` throws what went wrong; the field then says it. */
export function AddPopup({ id, button, label, placeholder, helper, onAdd }: {
  id: string;
  button: string;
  label: string;
  placeholder: string;
  helper?: string;
  onAdd: (value: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!value.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onAdd(value.trim());
      setValue("");
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popup open={open} onOpenChange={(next) => { setOpen(next); if (next) setError(null); }}>
      <Popup.Trigger asChild>
        <Button type="button" size="sm" preset="border" variant="secondary">
          <Button.Icon icon={AddIcon} />
          {button}
        </Button>
      </Popup.Trigger>
      <Popup.Container align="end" aria-label={button} className="w-[20rem] max-w-[calc(100vw-2rem)] p-ws-9">
        <form className="grid gap-ws-9" onSubmit={(event) => { event.preventDefault(); void add(); }}>
          <FormField label={label} htmlFor={id} helperText={helper} errorText={error ?? undefined}>
            <TextInput id={id} autoComplete="off" placeholder={placeholder} value={value} variant={error ? "danger" : "primary"} onChange={(event) => { setValue(event.target.value); setError(null); }} />
          </FormField>
          <div className="flex justify-end gap-ws-5">
            <Popup.Close asChild><Button type="button" size="sm" preset="border" variant="secondary" className="px-ws-7">Cancel</Button></Popup.Close>
            <Button type="submit" size="sm" className="px-ws-7" disabled={!value.trim() || busy}>{busy ? "Adding…" : "Add"}</Button>
          </div>
        </form>
      </Popup.Container>
    </Popup>
  );
}
