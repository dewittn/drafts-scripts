if (typeof FormLinkStore == "undefined") require("modules/bvr/storage/FormLinkStore.js");

class SeasonFormLinks {
  /** @type {Season} */
  #season;

  /**
   * @param {Season} season
   */
  constructor(season) {
    this.#season = season;
  }

  /**
   * @param {string} formName
   * @param {FormURLs | undefined} seasonURLs
   * @param {string | undefined} term
   * @returns {{ url: string | undefined, source: "season" | "term" | undefined }}
   */
  effective(formName, seasonURLs, term) {
    const own = (seasonURLs || {})[formName];
    if (own) return { url: own, source: "season" };
    const shared = term == undefined ? undefined : this.#season.formLinks.link(term, formName);
    if (shared) return { url: shared, source: "term" };
    return { url: undefined, source: undefined };
  }

  /**
   * @param {string | undefined} term
   * @param {FormURLs | undefined} seasonURLs
   * @param {FormURLs} links
   * @returns {{ season: FormURLs, shared: string[] }}
   */
  place(term, seasonURLs, links) {
    const placed = { season: {}, shared: [] };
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

  /**
   * @param {string | number | null} seasonID
   * @returns {void}
   */
  liftSeasonLinks(seasonID) {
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
