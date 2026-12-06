if (typeof openCallback == "undefined") require("vendor/nr.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class ThingsProjects {
  static shortcutURL = "shortcuts://x-callback-url/run-shortcut";

  static fetch(shortcutName: string): ThingsProject[] | null {
    const failMessage = `${shortcutName} did not return the projects`;
    const response = openCallback(ThingsProjects.shortcutURL, { name: shortcutName }, true, `Ran ${shortcutName}`, failMessage) as { result?: string } | undefined;
    if (response == undefined) return null;

    const projects = ThingsProjects.parse(response.result);
    if (projects == null) DraftsRuntime.fail(failMessage);
    return projects;
  }

  static parse(output: string | undefined): ThingsProject[] | null {
    try {
      const { projects }: { projects?: ThingsProject[] } = JSON.parse(output ?? "");
      return Array.isArray(projects) ? projects.filter((project) => project.title) : null;
    } catch {
      return null;
    }
  }

  static labels(projects: ThingsProject[]): string[] {
    const seen: Record<string, number> = {};
    return projects.map(({ title }) => {
      seen[title] = (seen[title] ?? 0) + 1;
      return seen[title] == 1 ? title : `${title} (${seen[title]})`;
    });
  }
}
