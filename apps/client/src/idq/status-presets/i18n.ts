import { addTranslations } from "@/idq/core/i18n";

// Italian translations of the status presets (see addTranslations).
const it: Record<string, string> = {
  "Ready-made statuses": "Stati pronti",
  Idea: "Idea",
  "Script ready": "Script pronto",
  Filmed: "Girato",
  "Being edited": "In montaggio",
  "Ready to publish": "Pronto",
  Published: "Pubblicato",
};

addTranslations("it-IT", it);
