class BVRUtilities {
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
    return `${text}`.replace(/\{(\w+)\}/g, (match, key) => `${values[key] ?? match}`);
  }

  static ordinal(number: number): string {
    const lastTwo = number % 100;
    if (lastTwo >= 11 && lastTwo <= 13) return `${number}th`;
    const suffixes: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
    return `${number}${suffixes[number % 10] || "th"}`;
  }
}
