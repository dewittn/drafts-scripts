class TmplSettings {
  declare templateFile?: string;
  declare draftTags?: string[];
  declare templateTags: TemplateTags;

  constructor(gblTmplSettings: GlobalTemplateSettings, settings: TmplSettingsSource | undefined, game: TemplateGame = {}) {
    const templateSettings = {
      ...settings,
      templateTags: {
        ...gblTmplSettings.globalTemplateTags,
        ...gblTmplSettings.teamTemplateTags,
        team_name: gblTmplSettings.teamName,
        current_year: `${new Date().getFullYear()}`,
        team_abbr: gblTmplSettings.teamAbbr,
        ...TmplSettings.#levelTag(gblTmplSettings.teamLevel),
        current_season: `${gblTmplSettings.currentSeasonID ?? ""}`,
        current_season_label: `${gblTmplSettings.currentSeasonLabel ?? gblTmplSettings.currentSeasonID ?? ""}`,
        game_date: game.formattedDate,
        game_report_due_date: game.reportDueDate,
        game_location: game.location,
        game_isHome: game.isHome,
        game_opponent: game.opponent,
        game_result: game.result,
        game_score: game.fullScore,
        game_score_us: game.scoreUs,
        game_score_them: game.scoreThem,
        game_description: game.description,
        game_summary: game.summary,
        game_highlights: game.highlights,
        game_comments: game.comments,
      },
    };
    templateSettings.draftTags =
      templateSettings.draftTags == undefined
        ? gblTmplSettings.defaultDraftTags
        : [...gblTmplSettings.defaultDraftTags, ...templateSettings.draftTags];
    return templateSettings;
  }

  static #levelTag(teamLevel: TeamLevel | undefined): Record<string, boolean> {
    return teamLevel == undefined ? {} : { [`level_${teamLevel}`]: true };
  }
}
