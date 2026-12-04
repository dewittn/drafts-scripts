if (typeof openCallback == "undefined") require("vendor/nr.js");

class ThingsProjects {
  static shortcutURL = "shortcuts://x-callback-url/run-shortcut";

  static fetch(shortcutName) {
    const response = /** @type {{ result?: string } | undefined} */ (
      openCallback(ThingsProjects.shortcutURL, { name: shortcutName }, true, `Ran ${shortcutName}`)
    );
    return ThingsProjects.parse(response?.result);
  }

  static parse(output) {
    try {
      const { projects } = JSON.parse(output);
      return Array.isArray(projects) ? projects.filter((project) => project.title) : null;
    } catch {
      return null;
    }
  }

  static labels(projects) {
    const seen = {};
    return projects.map(({ title }) => {
      seen[title] = (seen[title] ?? 0) + 1;
      return seen[title] == 1 ? title : `${title} (${seen[title]})`;
    });
  }
}
