// Eigene Datei ohne "use client": Server-Komponenten bekämen von dort nur Platzhalter.

/** Vom Treffpunkt in der Mitte an auf der Bahn der anderen Linie weiter. */
const BEYOND = "C9 16 9.5 27 16.5 27C23.5 27 27.5 19 27.5 5";
/** Von außerhalb des Bildschirms in einem Bogen zum äußeren Ende der Linie. */
const RUN_UP = "M-150 -14C-92 -14 -84 52 -30 52C-6 52 4.5 45 4.5 27";

/** Vom äußeren Ende bis zur Mitte. So steht die Linie auch in mark.svg. */
const CURVE = "C4.5 13 8.5 5 15.5 5C22.5 5 23 16 16 16";
export const STRAND = `M4.5 27${CURVE}`;

export const TRACK = STRAND + BEYOND;
export const ARRIVAL = RUN_UP + CURVE;

/** Um die Mitte gedreht ergibt dieselbe Bahn die zweite Linie. */
export const OPPOSITE = "rotate(180 16 16)";
