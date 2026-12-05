if (typeof openCallback == "undefined") require("vendor/nr.js");

class ThingsProjects {
  static shortcutURL = "shortcuts://x-callback-url/run-shortcut";

  static fetch(shortcutName: string): ThingsProject[] | null {
    const response = openCallback(ThingsProjects.shortcutURL, { name: shortcutName }, true, `Ran ${shortcutName}`) as { result?: string } | undefined;
    return ThingsProjects.parse(response?.result);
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
