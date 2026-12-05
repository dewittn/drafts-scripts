if (typeof FormLinkStore == "undefined") require("modules/bvr/storage/FormLinkStore.js");

class SeasonFormLinks {
  #season: Season;

  constructor(season: Season) {
    this.#season = season;
  }

  effective(formName: string, seasonURLs: FormURLs | undefined, term: string | undefined): EffectiveFormLink {
    const own = (seasonURLs || {})[formName];
    if (own) return { url: own, source: "season" };
    const shared = term == undefined ? undefined : this.#season.formLinks.link(term, formName);
    if (shared) return { url: shared, source: "term" };
    return { url: undefined, source: undefined };
  }

  place(term: string | undefined, seasonURLs: FormURLs | undefined, links: FormURLs): PlacedFormLinks {
    const placed: PlacedFormLinks = { season: {}, shared: [] };
    for (const [formName, url] of Object.entries(links)) {
      if (term == undefined || (seasonURLs || {})[formName]) {
        placed.season[formName] = url;
        continue;
      }
      this.#season.formLinks.setLink(term, formName, url);
      placed.shared.push(formName);
    }
    return placed;
  }

  liftSeasonLinks(seasonID: string | null): void {
    const term = FormLinkStore.termFor(seasonID);
    if (term == undefined) return;
    const store = this.#season.store;
    const seasonURLs = store.seasonFor(seasonID)?.formURLs || {};
    if (Object.keys(seasonURLs).length == 0) return;

    const formLinks = this.#season.formLinks;
    const lifted = Object.keys(seasonURLs).filter((formName) => {
      const shared = formLinks.link(term, formName);
      if (shared == undefined) formLinks.setLink(term, formName, seasonURLs[formName]);
      return shared == undefined || shared == seasonURLs[formName];
    });
    if (lifted.length == 0) return;

    const remaining = { ...seasonURLs };
    lifted.forEach((formName) => delete remaining[formName]);
    formLinks.save();
    store.updateSeason(seasonID, { formURLs: remaining });
    store.save();
  }
}
