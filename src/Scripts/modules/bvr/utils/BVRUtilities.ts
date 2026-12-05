class BVRUtilities {
  constructor() {}

  formatDateYMD(date: Date): string {
    const { day, month, year } = this.#deconstructDate(date);

    return `${year}-${month}-${day}`;
  }

  static parseDateYMD(value: string | null | undefined): Date | undefined {
    if (!value) return undefined;
    const [year, month, day] = `${value}`.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  static yearCount(startDate: string | undefined, today: Date = new Date()): number | undefined {
    const start = BVRUtilities.parseDateYMD(startDate);
    if (start == undefined) return undefined;
    const beforeAnniversary =
      today.getMonth() < start.getMonth() ||
      (today.getMonth() == start.getMonth() && today.getDate() < start.getDate());
    const fullYears = today.getFullYear() - start.getFullYear() - (beforeAnniversary ? 1 : 0);
    return fullYears < 0 ? undefined : fullYears + 1;
  }

  static fill(text: string, values: FillValues): string {
    return `${text}`.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
  }

  static ordinal(number: number): string {
    const lastTwo = number % 100;
    if (lastTwo >= 11 && lastTwo <= 13) return `${number}th`;
    const suffixes: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
    return `${number}${suffixes[number % 10] || "th"}`;
  }

  formatDateMDY(date: Date): string {
    const { day, month, year } = this.#deconstructDate(date);

    return `${month}-${day}-${year}`;
  }

  cleanUpName(text: string): string {
    const regex = /(?<=\]).*?(?=\(|$)/;

    const textToClean = text.match(regex)[0];
    return textToClean.replace(/\*/g, "").trim();
  }

  getMonth(d: Date = new Date()): string | number {
    const month = d.getMonth() + 1;
    if (month < 10) return `0${month}`;
    return month;
  }

  getDay(d: Date = new Date()): string | number {
    const day = d.getDate();
    if (day < 10) return `0${day}`;
    return day;
  }

  getYear(d: Date = new Date()): number {
    return d.getFullYear();
  }

  #deconstructDate(date: Date): { day: string | number; month: string | number; year: number } {
    return { day: this.getDay(date), month: this.getMonth(date), year: this.getYear(date) };
  }
}
