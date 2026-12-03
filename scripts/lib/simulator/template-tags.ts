import type { EventLog, Failures } from "./event-log";
import { strftime } from "./strftime";

const builtInTag =
  /^(draft|content|title|safe_title|display_title|body|body_preview|selection|selection_only|selection_start|selection_length|uuid|tags|date|time|created|modified|clipboard|line|draft_open_url|draft_url|created_latitude|created_longitude|modified_latitude|modified_longitude|latitude|longitude)(\|.*)?$/;

const tagPattern = /\[\[([^\]]+)\]\]/g;

const datePattern = /^date\|(.+)$/;

type TemplateDeps = { log: EventLog; failures: Failures; now: () => Date };

export function processTemplate(template: string, tags: Record<string, string>, { log, failures, now }: TemplateDeps): string {
  const leftAsTyped: string[] = [];
  const fail = (message: string) => failures.record(message);
  const text = `${template}`.replace(tagPattern, (whole, name: string) => {
    if (name in tags) return tags[name];
    const dateFormat = datePattern.exec(name)?.[1];
    if (dateFormat != undefined) return strftime(now(), dateFormat, fail);
    if (builtInTag.test(name)) {
      throw failures.record(`draft.processTemplate() met ${whole}, a Drafts tag the simulator does not fill in. Add it to scripts/lib/simulator/template-tags.ts.`);
    }
    leftAsTyped.push(whole);
    return whole;
  });
  if (leftAsTyped.length > 0) log.addUnverified("template", `left ${[...new Set(leftAsTyped)].join(", ")} as typed`);
  return text;
}
