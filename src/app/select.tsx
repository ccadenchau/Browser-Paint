import { createPortal } from "preact/compat";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";

type Option = { value: string; label: string; icon?: ComponentChildren };

export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
    maxHeight: 0,
  });
  const selected = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  const show = () => {
    const box = trigger.current!.getBoundingClientRect();
    const width = Math.max(box.width, 150);
    const maxHeight = Math.min(260, window.innerHeight - 16);
    const below = window.innerHeight - box.bottom - 8;
    const above = box.top - 8;
    const height = Math.min(maxHeight, options.length * 32 + 8);
    const upward = below < height && above > below;
    setPosition({
      top: upward ? Math.max(8, box.top - Math.min(height, above)) : box.bottom,
      left: Math.max(8, Math.min(box.left, window.innerWidth - width - 8)),
      width,
      maxHeight: Math.max(32, Math.min(maxHeight, upward ? above : below)),
    });
    setOpen(true);
  };
  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
    trigger.current?.focus();
  };
  useLayoutEffect(() => {
    if (!open) return;
    menu.current
      ?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      ?.focus();
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !menu.current?.contains(target))
        setOpen(false);
    };
    const scroll = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const resize = () => setOpen(false);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  const keyDown = (event: KeyboardEvent) => {
    const key = event.key;
    event.stopPropagation();
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    if (key === "Escape" || key === "Tab") {
      if (key === "Escape") event.preventDefault();
      setOpen(false);
      if (key === "Escape") trigger.current?.focus();
      return;
    }
    const items = [
      ...(menu.current?.querySelectorAll<HTMLButtonElement>(
        '[role="option"]',
      ) ?? []),
    ];
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = current;
    if (key === "ArrowDown") next = (current + 1) % items.length;
    else if (key === "ArrowUp")
      next = (current - 1 + items.length) % items.length;
    else if (key === "Home") next = 0;
    else if (key === "End") next = items.length - 1;
    else return;
    event.preventDefault();
    items[next]?.focus();
  };

  const portal = trigger.current?.closest("dialog") ?? document.body;
  return (
    <>
      <button
        ref={trigger}
        type="button"
        class="app-select"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={keyDown}
      >
        <span class="app-select-value">
          {options[selected]?.icon}
          {options[selected]?.label}
        </span>
        <svg class="app-select-chevron" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m3 6 5 5 5-5" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            class="app-select-menu"
            role="listbox"
            aria-label={label}
            onKeyDown={keyDown}
            style={{
              top: position.top,
              left: position.left,
              minWidth: position.width,
              maxHeight: position.maxHeight,
            }}
          >
            {options.map((option) => (
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={() => choose(option.value)}
              >
                {option.icon}
                {option.label}
              </button>
            ))}
          </div>,
          portal,
        )}
    </>
  );
}
