"use client";

import type { Palette } from "@invest/db";
import { useOptimistic, useTransition } from "react";

const PALETTES: { value: Palette; name: string; detail: string }[] = [
  { value: "standard", name: "Green and red", detail: "The usual colors for gains and losses." },
  {
    value: "colorblind",
    name: "Blue and orange",
    detail: "Easier to tell apart with red-green color blindness.",
  },
];

interface PaletteFormProps {
  readonly current: Palette;
  readonly save: (form: FormData) => Promise<void>;
}

export function PaletteForm({ current, save }: PaletteFormProps) {
  const [, startSaving] = useTransition();
  const [chosen, setChosen] = useOptimistic(current);
  const choose = (palette: Palette) => {
    const form = new FormData();
    form.set("palette", palette);
    startSaving(async () => {
      setChosen(palette);
      await save(form);
    });
  };
  return (
    <fieldset>
      <legend className="sr-only">Colors for gains and losses</legend>
      {PALETTES.map(({ value, name, detail }) => (
        <label
          key={value}
          className="flex min-h-14 cursor-pointer items-center gap-3 border-b border-line py-2 text-sm hover:bg-raised"
        >
          <input
            type="radio"
            name="palette"
            value={value}
            checked={chosen === value}
            onChange={() => choose(value)}
            className="size-5 accent-accent"
          />
          <span className="min-w-0 flex-1">
            {name}
            <span className="block text-xs text-soft">{detail}</span>
          </span>
          <span aria-hidden="true" data-sample={value} className="flex gap-3 font-semibold">
            <span className="text-gain">+ Gain</span>
            <span className="text-loss">{"\u2212"} Loss</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
