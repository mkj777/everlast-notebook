/**
 * Ein Handbuch mit 300 Seiten, das bei jedem Aufruf gleich aussieht. Die Seiten ähneln sich absichtlich: Nur
 * die Nummer der Baugruppe und ihre Werte unterscheiden sie, so wie in echten Teilekatalogen.
 */
const PARTS = [
  ["Hinterradnabe", "Sie trägt das Hinterrad und nimmt den Freilauf auf"],
  ["Vorderradnabe", "Sie trägt das Vorderrad und die Bremsscheibe"],
  ["Tretlager", "Es verbindet die Kurbeln und läuft in zwei Lagern"],
  ["Steuersatz", "Er lagert die Gabel im Rahmen"],
  ["Scheibenbremse", "Sie verzögert das Rad über zwei Beläge"],
  ["Mittelmotor", "Er unterstützt beim Treten bis 25 km/h"],
  ["Akkuhalterung", "Sie hält den Akku und führt den Strom zum Motor"],
  ["Gepäckträger", "Er trägt Taschen und einen Kindersitz"],
  ["Kettenspanner", "Er hält die Kette auf Zug"],
  ["Seitenständer", "Er stützt das beladene Rad"],
] as const;
const MODELS = ["Kontor", "Förde", "Kaimauer", "Lotse", "Bake", "Priel"];
const SIZES = ["S", "M", "L", "XL", "Cargo"];
const TOOLS = ["Innensechskant 5", "Innensechskant 6", "Torx 25", "Torx 30"];
const PLACES = ["Regal A", "Regal B", "Regal C", "Schublade 4", "Kiste 7"];

export const HANDBOOK_PAGES = 300;

/** Die Werte einer Baugruppe, damit Fragen und Antworten zusammenpassen. */
export function assembly(page: number) {
  const index = page - 1;
  const [part, purpose] = PARTS[index % PARTS.length]!;
  const model = MODELS[Math.floor(index / PARTS.length) % MODELS.length]!;
  const size = SIZES[Math.floor(index / 60)]!;
  return {
    id: `BG-${String(page).padStart(3, "0")}`,
    name: `${part} ${model} ${size}`,
    purpose,
    torque: 6 + ((index * 17) % 49),
    interval: 500 + ((index * 23) % 40) * 50,
    number: `RH-${20_000 + index * 137}`,
    tool: TOOLS[(index * 3) % TOOLS.length]!,
    place: PLACES[(index * 7) % PLACES.length]!,
    minutes: 10 + ((index * 11) % 50),
  };
}

export const handbook = (): string[] =>
  Array.from({ length: HANDBOOK_PAGES }, (_, index) => {
    const a = assembly(index + 1);
    return [
      `Werkstatthandbuch Radwerk Hafen. Baugruppe ${a.id}: ${a.name}.`,
      `Zweck: ${a.purpose}. Die Baugruppe passt nur zum Modell mit derselben Bezeichnung und wird nicht mit anderen Größen gemischt.`,
      `Teilenummer: ${a.number}. Ersatzteile liegen in ${a.place}. Fehlt ein Teil, wird es mit der Teilenummer bestellt und nicht mit dem Namen.`,
      `Montage: Alle Flächen reinigen und leicht fetten. Schrauben über Kreuz ansetzen und mit ${a.torque} Newtonmetern anziehen. Dafür wird das Werkzeug ${a.tool} benutzt. Nach der Montage das Spiel prüfen. Die Baugruppe darf sich ohne Druck bewegen und nicht schleifen.`,
      `Wartung: Die Baugruppe wird alle ${a.interval} Kilometer geprüft, bei täglicher Nutzung im Winter doppelt so oft. Die Prüfung dauert etwa ${a.minutes} Minuten. Dabei werden Risse, lose Schrauben und Rost gesucht. Beschädigte Teile werden immer getauscht und nie gerichtet.`,
      `Fehlersuche: Knackt es beim Fahren, zuerst das Drehmoment kontrollieren, danach die Lager. Bei Geräuschen unter Last hilft oft neues Fett. Bleibt der Fehler, wird die Baugruppe ausgebaut und auf der Werkbank zerlegt. Jede Reparatur wird mit Datum und Kilometerstand in die Radkarte eingetragen.`,
    ].join(" ");
  });
