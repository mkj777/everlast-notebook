import * as icons from "@/components/icons";
import type { IconRule } from "./icon-doc";
import { Group } from "./specimens";

/** Jedes Icon der App mit seiner Bedeutung. */
export function Icons({ rules }: { rules: IconRule[] }) {
  return (
    <Group title="Icons">
      <ul className="grid grid-cols-1 gap-2 tablet:grid-cols-2 desktop:grid-cols-3">
        {rules.map(({ name, meaning, text }) => {
          const Icon = icons[name as keyof typeof icons];
          return (
            <li
              key={name}
              className="flex gap-4 rounded-control bg-surface-raised p-4"
            >
              <Icon />
              <div className="grid min-w-0 content-start gap-1">
                <span className="text-label font-medium">{meaning}</span>
                <span className="text-caption text-ink-muted">{text}</span>
                <span className="text-caption wrap-anywhere text-ink-muted">
                  {name}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </Group>
  );
}
