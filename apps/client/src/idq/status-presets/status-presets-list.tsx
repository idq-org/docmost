import { Group, Stack, UnstyledButton } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { statusPresets, type StatusPreset } from "./status-presets";
import classes from "./status-presets.module.css";
import "./i18n";

type StatusPresetsListProps = {
  /** Text of the badge being edited */
  current: string;
  onSelect: (preset: StatusPreset) => void;
};

/** Ready-made statuses in the popover of a status badge, one per row. */
export function StatusPresetsList({
  current,
  onSelect,
}: StatusPresetsListProps) {
  const { t } = useTranslation();

  return (
    <Stack gap={2} mt="xs" role="group" aria-label={t("Ready-made statuses")}>
      {statusPresets(t).map((preset) => (
        <UnstyledButton
          key={preset.text}
          className={classes.item}
          aria-pressed={preset.text === current}
          onClick={() => onSelect(preset)}
        >
          <Group gap="xs" wrap="nowrap" component="span">
            <span
              className={classes.dot}
              style={{
                background: `var(--mantine-color-${preset.color === "purple" ? "violet" : preset.color}-4)`,
              }}
            />
            {preset.text}
          </Group>
          {preset.text === current && <IconCheck size={14} />}
        </UnstyledButton>
      ))}
    </Stack>
  );
}
