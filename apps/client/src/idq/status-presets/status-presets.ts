import type { TFunction } from "i18next";
import type { StatusColor } from "@docmost/editor-ext";

export type StatusPreset = { text: string; color: StatusColor };

/**
 * Steps of a piece of content, in order, with the color of each badge.
 * English names; translations live in i18n.ts.
 */
const PRESETS: Array<{ name: string; color: StatusColor }> = [
  { name: "Idea", color: "gray" },
  { name: "Script ready", color: "blue" },
  { name: "Filmed", color: "purple" },
  { name: "Being edited", color: "yellow" },
  { name: "Ready to publish", color: "red" },
  { name: "Published", color: "green" },
];

/**
 * The presets as badges. The text is saved in the page in the language of
 * whoever picks it, in capitals like the text typed in Docmost's field.
 */
export function statusPresets(t: TFunction): StatusPreset[] {
  return PRESETS.map(({ name, color }) => ({
    text: t(name).toUpperCase(),
    color,
  }));
}
