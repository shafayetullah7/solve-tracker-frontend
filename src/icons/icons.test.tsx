import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import {
  IconClose,
  IconSun,
  IconMoon,
  IconMonitor,
  IconChevronDown,
  IconChevronRight,
  IconCheck,
  IconCircle,
  IconLock,
  IconGlobe,
  IconFlame,
  IconDashboard,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconGoogle,
  IconLibrary,
  IconLogOut,
  IconMenu,
  IconPlus,
  IconTopics,
  IconTrash,
  IconCopy,
  IconUser,
  IconExternalLink,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconArrowDown,
  IconIndent,
  IconOutdent,
  IconArchive,
  IconDownload,
  IconMore,
  IconCode,
  IconPanelLeft,
} from "./index";

afterEach(cleanup);

const icons = [
  ["IconDashboard", IconDashboard],
  ["IconEdit", IconEdit],
  ["IconEye", IconEye],
  ["IconEyeOff", IconEyeOff],
  ["IconGoogle", IconGoogle],
  ["IconLibrary", IconLibrary],
  ["IconTopics", IconTopics],
  ["IconPlus", IconPlus],
  ["IconUser", IconUser],
  ["IconExternalLink", IconExternalLink],
  ["IconArrowLeft", IconArrowLeft],
  ["IconArrowRight", IconArrowRight],
  ["IconArrowUp", IconArrowUp],
  ["IconArrowDown", IconArrowDown],
  ["IconIndent", IconIndent],
  ["IconOutdent", IconOutdent],
  ["IconArchive", IconArchive],
  ["IconDownload", IconDownload],
  ["IconMore", IconMore],
  ["IconCode", IconCode],
  ["IconPanelLeft", IconPanelLeft],
  ["IconLogOut", IconLogOut],
  ["IconMenu", IconMenu],
  ["IconClose", IconClose],
  ["IconSun", IconSun],
  ["IconMoon", IconMoon],
  ["IconMonitor", IconMonitor],
  ["IconChevronDown", IconChevronDown],
  ["IconChevronRight", IconChevronRight],
  ["IconCheck", IconCheck],
  ["IconCircle", IconCircle],
  ["IconLock", IconLock],
  ["IconGlobe", IconGlobe],
  ["IconFlame", IconFlame],
  ["IconTrash", IconTrash],
  ["IconCopy", IconCopy],
] as const;

describe("icons barrel", () => {
  test.each(icons)("%s renders an svg", (_name, Icon) => {
    const view = render(() => <Icon />);
    const svg = view.container.querySelector("svg");
    expect(svg).toBeTruthy();
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
  });
});