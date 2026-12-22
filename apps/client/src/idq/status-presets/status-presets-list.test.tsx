import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { StatusPresetsList } from "./status-presets-list";

const italian: Record<string, string> = {
  "Script ready": "Script pronto",
  Filmed: "Girato",
};
vi.mock("./i18n", () => ({}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => italian[key] ?? key }),
}));

// jsdom has no matchMedia, which MantineProvider reads for the color scheme
vi.stubGlobal("matchMedia", () => ({
  matches: false,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

function renderList(current = "") {
  const onSelect = vi.fn();
  render(
    <MantineProvider>
      <StatusPresetsList current={current} onSelect={onSelect} />
    </MantineProvider>,
  );
  return onSelect;
}

describe("StatusPresetsList", () => {
  afterEach(cleanup);

  it("picks text and color together, in the user's language", () => {
    const onSelect = renderList();
    fireEvent.click(screen.getByRole("button", { name: "SCRIPT PRONTO" }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({
      text: "SCRIPT PRONTO",
      color: "blue",
    });
  });

  it("marks only the current status", () => {
    renderList("GIRATO");
    const pressed = screen
      .getAllByRole("button")
      .filter((b) => b.getAttribute("aria-pressed") === "true");
    expect(pressed.map((b) => b.textContent)).toEqual(["GIRATO"]);
  });

  it("marks nothing for a status typed by hand", () => {
    renderList("DA RIVEDERE");
    expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  });
});
