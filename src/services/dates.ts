const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Baku",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function date(time: number, clock = true) {
  const { day, month, year, hour, minute } = Object.fromEntries(
    fmt.formatToParts(time).map((p) => [p.type, p.value]),
  );
  return (
    [day, month, year].join(".") + (clock ? ", " + hour + ":" + minute : "")
  );
}
export function calendar(s: string) {
  return /^\d{4}-\d\d-\d\d$/.test(s) ? s.split("-").reverse().join(".") : s;
}
export function validDate(s: string) {
  if (!/^\d\d\.\d\d\.\d{4}$/.test(s)) return false;
  const iso = s.split(".").reverse().join("-");
  return (
    iso >= "1900-01-01" &&
    iso <= date(Date.now(), false).split(".").reverse().join("-") &&
    Number.isFinite(Date.parse(iso)) &&
    new Date(iso).toISOString().startsWith(iso)
  );
}

const months = {
  az: "yanvar fevral mart aprel may iyun iyul avqust sentyabr oktyabr noyabr dekabr",
  en: "January February March April May June July August September October November December",
  ru: "января февраля марта апреля мая июня июля августа сентября октября ноября декабря",
};
export function deadlineDate(time: number, language: string) {
  const lang = language === "ru" || language === "en" ? language : "az";
  const [day, month, year, hour, minute] = date(time).split(/[.,: ]+/);
  const value =
    Number(day) + " " + months[lang].split(" ")[Number(month) - 1] + " " + year;
  if (lang === "az") return value + ", saat " + hour + ":" + minute + "-dək";
  return (lang === "ru" ? "До " : "By ") + value + ", " + hour + ":" + minute;
}
