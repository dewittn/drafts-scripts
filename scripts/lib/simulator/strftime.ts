const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const twoDigits = (value: number) => `${value}`.padStart(2, "0");

const specifiers: Record<string, (date: Date) => string> = {
  Y: (date) => `${date.getFullYear()}`,
  y: (date) => twoDigits(date.getFullYear() % 100),
  m: (date) => twoDigits(date.getMonth() + 1),
  d: (date) => twoDigits(date.getDate()),
  e: (date) => `${date.getDate()}`.padStart(2, " "),
  H: (date) => twoDigits(date.getHours()),
  I: (date) => twoDigits(date.getHours() % 12 || 12),
  M: (date) => twoDigits(date.getMinutes()),
  S: (date) => twoDigits(date.getSeconds()),
  p: (date) => (date.getHours() < 12 ? "AM" : "PM"),
  B: (date) => monthNames[date.getMonth()],
  b: (date) => monthNames[date.getMonth()].slice(0, 3),
  A: (date) => dayNames[date.getDay()],
  a: (date) => dayNames[date.getDay()].slice(0, 3),
  "%": () => "%",
};

export function strftime(date: Date, format: string, fail: (message: string) => Error): string {
  return format.replace(/%(.)/g, (whole, specifier: string) => {
    const part = specifiers[specifier];
    if (part == undefined) throw fail(`strftime ${whole} is not simulated. Add it to scripts/lib/simulator/strftime.ts.`);
    return part(date);
  });
}
