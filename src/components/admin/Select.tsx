"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { inputClass } from "./ui";

export type SelectOption = { value: string; label: string; disabled?: boolean };

/** Next enabled index from `from` going `dir` (±1), clamped at the ends; `from` = -1 starts before the first. */
export function step(options: readonly SelectOption[], from: number, dir: 1 | -1) {
  for (let i = from + dir; i >= 0 && i < options.length; i += dir) if (!options[i].disabled) return i;
  return from;
}

/** First enabled option after `from` whose label starts with `text` (wraps around), or -1. */
export function typeahead(options: readonly SelectOption[], from: number, text: string) {
  const t = text.toLocaleLowerCase("es");
  for (let k = 1; k <= options.length; k++) {
    const i = (((from + k) % options.length) + options.length) % options.length;
    if (!options[i].disabled && options[i].label.toLocaleLowerCase("es").startsWith(t)) return i;
  }
  return -1;
}

type Props = {
  options: readonly SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Submits as a form field under this name. */
  name?: string;
  /** Shown when the value matches no option (the old `<option value="" disabled>`). */
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** Inside a GET form: applies the filter on change, so it needs no "Filtrar" button. */
  autoSubmit?: boolean;
  /** Classes for the closed box; defaults to the panel's input look. */
  className?: string;
  "aria-label"?: string;
};

/**
 * The panel's select: a button that opens a listbox in the top layer (APG "select-only combobox").
 * Wrap it in a <label> like a native select; focus stays on the button while the list is open.
 */
export function Select({ options, value, defaultValue = "", onChange, name, placeholder, required, disabled, autoSubmit, className = inputClass, ...aria }: Props) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const selected = options.findIndex((o) => o.value === current);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", at: 0 });

  // Runs just before the list shows, so it never flashes elsewhere; the right-edge clamp needs it shown (see toggle).
  const place = () => {
    const b = button.current!.getBoundingClientRect();
    const l = list.current!;
    const below = innerHeight - b.bottom - 8;
    const up = below < 200 && b.top > below;
    l.style.minWidth = `${b.width}px`;
    l.style.left = `${b.left}px`;
    l.style.maxHeight = `${Math.min(288, (up ? b.top : below) - 8)}px`;
    l.style.top = up ? "" : `${b.bottom + 4}px`;
    l.style.bottom = up ? `${innerHeight - b.top + 4}px` : "";
  };

  const show = () => {
    if (disabled) return;
    list.current?.showPopover();
  };
  const hide = () => list.current?.hidePopover();

  const pick = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    hide();
    if (o.value === current) return;
    flushSync(() => {
      setInner(o.value);
      onChange?.(o.value);
    });
    if (autoSubmit) field.current?.form?.requestSubmit();
  };

  // The popover tells us when it opens or closes (button, Esc, a click outside).
  useEffect(() => {
    const l = list.current!;
    const before = (e: Event) => {
      const isOpen = (e as ToggleEvent).newState === "open";
      setOpen(isOpen);
      if (isOpen) {
        place();
        setActive(selected >= 0 && !options[selected].disabled ? selected : step(options, -1, 1));
      }
    };
    const after = (e: Event) => {
      const over = l.getBoundingClientRect().right - (innerWidth - 8);
      if ((e as ToggleEvent).newState === "open" && over > 0) l.style.left = `${Math.max(8, l.offsetLeft - over)}px`;
    };
    l.addEventListener("beforetoggle", before);
    l.addEventListener("toggle", after);
    return () => {
      l.removeEventListener("beforetoggle", before);
      l.removeEventListener("toggle", after);
    };
  });

  // The list is fixed to where the button was: close it rather than let it drift.
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => e.target !== list.current && hide();
    addEventListener("scroll", close, true);
    addEventListener("resize", close);
    return () => {
      removeEventListener("scroll", close, true);
      removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const k = e.key;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(k)) {
        e.preventDefault();
        show();
      } else if (k.length === 1) jump(k, selected);
      return;
    }
    if (k === "ArrowDown" || k === "ArrowUp") setActive((a) => step(options, a, k === "ArrowDown" ? 1 : -1));
    else if (k === "Home") setActive(step(options, -1, 1));
    else if (k === "End") setActive(step(options, options.length, -1));
    else if (k === "Enter" || k === " ") pick(active);
    else if (k === "Tab") return hide();
    else if (k.length === 1) return jump(k, active);
    else return;
    e.preventDefault();
  };

  // Typing letters jumps to the option that starts with them, like a native select.
  const jump = (key: string, from: number) => {
    const t = typed.current;
    t.text = Date.now() - t.at < 600 ? t.text + key : key;
    t.at = Date.now();
    const i = typeahead(options, t.text.length > 1 ? from - 1 : from, t.text);
    if (i < 0) return;
    if (open) setActive(i);
    else pick(i);
  };

  const label = selected >= 0 ? options[selected].label : (placeholder ?? "");

  return (
    <>
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        aria-required={required || undefined}
        popoverTarget={`${id}-list`}
        disabled={disabled}
        onKeyDown={onKeyDown}
        // A button fires its click on Space's keyup, which would toggle the list right back.
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
        className={`${className} flex cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-50`}
        {...aria}
      >
        {/* Every label stacked invisibly in one cell, so the box is as wide as the longest one and never jumps. */}
        <span className="grid min-w-0 overflow-hidden">
          {options.map((o) => (
            <span key={o.value} aria-hidden className="invisible col-start-1 row-start-1 whitespace-nowrap">
              {o.label}
            </span>
          ))}
          <span className={`col-start-1 row-start-1 truncate ${selected < 0 ? "text-apagado" : ""}`}>{label}</span>
        </span>
        <ChevronDown size={16} aria-hidden className={`shrink-0 text-tinta-2 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>
      {name && required ? (
        // Takes part in the form's required check; if it fails, the browser focuses it and we hand focus to the button.
        <input
          ref={field}
          name={name}
          value={selected >= 0 ? current : ""}
          required
          onChange={() => {}}
          onFocus={() => button.current?.focus()}
          tabIndex={-1}
          aria-hidden
          className="pointer-events-none absolute h-px w-px opacity-0"
        />
      ) : (
        <input ref={field} type="hidden" name={name} value={current} disabled={!name} />
      )}
      <ul
        ref={list}
        id={`${id}-list`}
        popover="auto"
        role="listbox"
        aria-label={aria["aria-label"]}
        // Inside a <label>, a click would also re-activate the button; preventDefault stops that.
        onClick={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        className="fixed inset-auto m-0 overflow-y-auto overscroll-contain rounded-lg border border-borde bg-white p-1 text-sm text-tinta"
      >
        {options.map((o, i) => (
          <li
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === selected}
            aria-disabled={o.disabled || undefined}
            onClick={() => pick(i)}
            onMouseMove={() => !o.disabled && active !== i && setActive(i)}
            className={`flex min-h-10 items-center justify-between gap-4 rounded-md px-3 py-2 ${
              o.disabled ? "cursor-not-allowed text-apagado" : "cursor-pointer"
            } ${i === active ? "bg-niebla" : ""} ${i === selected ? "font-semibold" : ""}`}
          >
            <span className="whitespace-nowrap">{o.label}</span>
            {i === selected && <Check size={16} aria-hidden className="shrink-0 text-hoja" />}
          </li>
        ))}
      </ul>
    </>
  );
}
