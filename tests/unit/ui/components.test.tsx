// Shared components (UX-02): accessible name and role, keyboard operation, aria-pressed and aria-expanded,
// the 44 px target (asserted on the stylesheet), and that a Notice shows its word and not only its icon.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  Badge,
  Button,
  Menu,
  Notice,
  type NoticeKind,
  Select,
  Skeleton,
  StateMessage,
} from "@/ui";
import { renderWithI18n } from "../render";

const SRC = join(__dirname, "..", "..", "..", "src");
const UI_CSS = readFileSync(join(SRC, "ui", "ui.css"), "utf8");

/** The declarations of the first rule whose selector list contains `selector`. */
function rule(css: string, selector: string): string {
  const m = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((x) =>
    (x[1] as string).split(",").some((s) => s.trim() === selector),
  );
  if (!m) throw new Error(`no rule for ${selector}`);
  return m[2] as string;
}

describe("Button", () => {
  it("has the role and name of its label, and Enter and Space both press it", async () => {
    const onClick = vi.fn();
    renderWithI18n(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    button.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("is secondary by default and takes the primary and quiet variants", () => {
    renderWithI18n(
      <>
        <Button>One</Button>
        <Button variant="primary">Two</Button>
        <Button variant="quiet">Three</Button>
      </>,
    );
    expect(screen.getByText("One")).toHaveClass("btn", "btn--secondary");
    expect(screen.getByText("Two")).toHaveClass("btn--primary");
    expect(screen.getByText("Three")).toHaveClass("btn--quiet");
    expect(rule(UI_CSS, ".btn--primary")).toMatch(
      /color:\s*var\(--on-brand\)[\s\S]*background:\s*var\(--brand\)/,
    );
  });

  it("is a toggle only when `pressed` is given, and then reports it with aria-pressed", async () => {
    function Toggle() {
      const [on, setOn] = useState(false);
      return (
        <Button pressed={on} onClick={() => setOn(!on)}>
          Wide
        </Button>
      );
    }
    renderWithI18n(
      <>
        <Toggle />
        <Button>Plain</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Plain" })).not.toHaveAttribute(
      "aria-pressed",
    );
    const toggle = screen.getByRole("button", { name: "Wide" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  it("has a target at least 44 px tall", () => {
    expect(rule(UI_CSS, ".btn")).toMatch(/min-height:\s*2\.75rem/);
  });
});

describe("Select", () => {
  it("is a labelled combobox that keeps the native choice behaviour", async () => {
    const onChange = vi.fn();
    renderWithI18n(
      <label>
        Theme
        <Select onChange={onChange} defaultValue="a">
          <option value="a">First</option>
          <option value="b">Second</option>
        </Select>
      </label>,
    );
    const select = screen.getByRole("combobox", { name: "Theme" });
    expect(select).toHaveClass("select");
    await userEvent.selectOptions(select, "b");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(select).toHaveValue("b");
  });

  it("has a target at least 44 px tall", () => {
    expect(rule(UI_CSS, ".select")).toMatch(/min-height:\s*2\.75rem/);
  });
});

describe("Menu (disclosure)", () => {
  it("toggles aria-expanded with Enter and Space, and aria-controls names the panel", async () => {
    renderWithI18n(
      <Menu label="Options" panelId="opts">
        <button type="button">Inside</button>
      </Menu>,
    );
    const trigger = screen.getByRole("button", { name: "Options" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("aria-controls", "opts");
    expect(document.getElementById("opts")).not.toBeNull(); // the panel exists even when closed
    expect(screen.queryByRole("button", { name: "Inside" })).toBeNull();
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Inside" })).toBeInTheDocument();
    await userEvent.keyboard(" ");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Escape from the trigger or from inside the panel, and returns focus to the trigger", async () => {
    renderWithI18n(
      <Menu label="Options">
        <button type="button">Inside</button>
      </Menu>,
    );
    const trigger = screen.getByRole("button", { name: "Options" });
    await userEvent.click(trigger);
    screen.getByRole("button", { name: "Inside" }).focus();
    await userEvent.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("can be controlled, and reports each change", async () => {
    const onOpenChange = vi.fn();
    renderWithI18n(
      <Menu label="Options" open onOpenChange={onOpenChange}>
        <span>Shown</span>
      </Menu>,
    );
    expect(screen.getByText("Shown")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Options" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("Notice", () => {
  const kinds: Array<[NoticeKind, string, string]> = [
    ["info", "Information", "Information"],
    ["success", "Success", "Succès"],
    ["warning", "Warning", "Attention"],
    ["danger", "Problem", "Problème"],
  ];

  it.each(kinds)(
    "%s shows its word, in English and in French, and hides its icon from assistive technology",
    (kind, en, fr) => {
      const english = renderWithI18n(
        <Notice kind={kind}>Message</Notice>,
        "en",
      );
      expect(screen.getByText(en)).toBeVisible();
      expect(english.container.querySelector("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      english.unmount();
      renderWithI18n(<Notice kind={kind}>Message</Notice>, "fr");
      expect(screen.getByText(fr)).toBeVisible();
    },
  );

  it("keeps the live-region role and test id the caller gives it, and shows its actions", () => {
    renderWithI18n(
      <Notice
        kind="warning"
        role="alert"
        data-testid="n"
        actions={<Button>Dismiss</Button>}
      >
        <p>Ignored settings</p>
      </Notice>,
    );
    const notice = screen.getByRole("alert");
    expect(notice).toHaveAttribute("data-testid", "n");
    expect(notice).toHaveTextContent("Warning");
    expect(notice).toHaveTextContent("Ignored settings");
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
  });
});

describe("StateMessage", () => {
  it.each(["empty", "withheld", "error"] as const)(
    "%s keeps the caller’s words, role, and test id, with a hidden icon and no heading",
    (kind) => {
      const { container } = renderWithI18n(
        <StateMessage kind={kind} role="status" data-testid="s">
          No value here.
        </StateMessage>,
      );
      const message = screen.getByRole("status");
      expect(message).toHaveAttribute("data-testid", "s");
      expect(message).toHaveTextContent("No value here.");
      expect(message).toHaveClass(`state-message--${kind}`);
      expect(container.querySelector("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      expect(screen.queryByRole("heading")).toBeNull();
    },
  );
});

describe("Badge", () => {
  it("shows its text verbatim, flag letters and censored strings included", () => {
    renderWithI18n(
      <>
        <Badge>E, I</Badge>
        <Badge>&lt;2.5</Badge>
      </>,
    );
    expect(screen.getByText("E, I")).toHaveClass("badge");
    expect(screen.getByText("<2.5")).toBeInTheDocument();
  });

  it("is a neutral outline: no state colour", () => {
    const css = rule(UI_CSS, ".badge");
    expect(css).toMatch(/border:\s*1px solid var\(--border-strong\)/);
    expect(css).not.toMatch(/--(info|success|warning|danger)/);
  });
});

describe("Skeleton", () => {
  it("is hidden from assistive technology and draws the lines asked for", () => {
    const { container } = renderWithI18n(<Skeleton lines={3} />);
    const skeleton = container.querySelector(".skeleton");
    expect(skeleton).toHaveAttribute("aria-hidden", "true");
    expect(skeleton?.querySelectorAll(".skeleton__line")).toHaveLength(3);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("stops its shimmer under prefers-reduced-motion", () => {
    const reduced = UI_CSS.slice(
      UI_CSS.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(reduced).toMatch(/\.skeleton__line,[\s\S]*?\.skeleton--table\s*\{[^}]*animation:\s*none/);
  });

  it("shows the block shapes as outlines under forced colours (UX-09)", () => {
    const forced = UI_CSS.slice(UI_CSS.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/\.skeleton--map,[\s\S]*?\.skeleton--table\s*\{[^}]*background:\s*none;[^}]*outline-color:\s*GrayText/);
  });
});

describe("shell loading", () => {
  it("loads the shared component styles with the shell, so the Share button is styled on every route", () => {
    const main = readFileSync(join(SRC, "app", "main.tsx"), "utf8");
    expect(main).toMatch(/import '\.\.\/ui\/ui\.css'/);
  });

  it("the Share button is a Button", () => {
    const share = readFileSync(join(SRC, "ui", "ShareButton.tsx"), "utf8");
    expect(share).toMatch(
      /<Button variant="secondary" data-testid=\{testIdPrefix\}/,
    );
  });
});
