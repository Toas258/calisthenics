// URL, die den iPhone-Kurzbefehl mit der Weckzeit als Text-Eingabe startet.
export function shortcutUrl(name, hhmm) {
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}&input=text&text=${encodeURIComponent(hhmm)}`;
}
