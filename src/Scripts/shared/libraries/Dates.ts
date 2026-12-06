class Dates {
  static formatYMD(date: Date): string {
    return [date.getFullYear(), Dates.#twoDigits(date.getMonth() + 1), Dates.#twoDigits(date.getDate())].join("-");
  }

  static formatMDY(date: Date): string {
    return [Dates.#twoDigits(date.getMonth() + 1), Dates.#twoDigits(date.getDate()), date.getFullYear()].join("-");
  }

  static #twoDigits(number: number): string {
    return `${number}`.padStart(2, "0");
  }
}
