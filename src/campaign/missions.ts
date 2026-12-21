import type { FactionId, SpeakerId } from '../shared/types';
import { CHAPTER1 } from './chapter1';
import { CHAPTER2 } from './chapter2';
import { CHAPTER3 } from './chapter3';
import type { MissionDef } from './types';

/** Eine Kampagne je Volk; alle drei sind von Anfang an offen, die Missionen darin bauen aufeinander auf */
export interface ChapterDef { id: string; player: FactionId; title: string; intro: string; outro: string; missions: MissionDef[] }

export const SPEAKERS: Record<SpeakerId, { name: string; role: string }> = {
  brandt: { name: 'Oberst Brandt', role: 'Kommando der Grenzgarnison, Halmark' },
  veit: { name: 'Leutnant Veit', role: 'Aufklärung, Halmark' },
  grat: { name: 'Major Grat', role: 'Schwere Brigade, Varnholt' },
  hedda: { name: 'Obersteigerin Hedda Rusk', role: 'Pioniere der Gruben, Varnholt' },
  arn: { name: 'Direktorin Arn', role: 'Leitung der Thalvor-Gruppe' },
  kolb: { name: 'Konvoiführer Kolb', role: 'Werkschutz der Thalvor-Gruppe' },
};

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'halmark', player: 'halmark', title: 'Nasse Grenzen', missions: CHAPTER1,
    intro: 'Zweimal am Tag gibt das Meer vor Halmark den Boden frei. Darin liegt Salz mit einem Metall, von dem die ganze Küste lebt. Jetzt laufen im Nachbarland Varnholt die Gruben voll, und seine Grenztruppen rücken ins Watt vor. Auf Harksand hält ein kleiner Posten der Küstenwehr die Stellung.',
    outro: 'Die Pegel lügen nicht. Das Große Sperrwerk der Thalvor-Gruppe treibt die Fluten höher, gegen Halmark und Varnholt zugleich. Wer beide vom Salz vertreibt, bekommt am Ende die Förderrechte. Zwei Gegner müssen sich an einen Tisch setzen.',
  },
  {
    id: 'varnholt', player: 'varnholt', title: 'Geliehenes Vertrauen', missions: CHAPTER2,
    intro: 'Oberst Brandt und Major Grat haben ein Abkommen geschlossen. Es passt auf einen Bierdeckel und hält etwa so viel aus. Während die Soldaten beider Länder lernen, nicht aufeinander zu schießen, bestellt Thalvor die nächste Flut.',
    outro: 'Der Deich hält und die Lange Rinne ist still. Major Grat hat sich gegen den Befehl aus Varnholt gestellt und ist geblieben. Vor der Küste steht das Große Sperrwerk, und seine vierzig Pumpen warten auf ein Zeichen.',
  },
  {
    id: 'thalvor', player: 'thalvor', title: 'Hochwasser', missions: CHAPTER3,
    intro: 'Der Weg zum Sperrwerk führt über Eisgrund, vorbei an Batterien, Türmen und Thalvors Vorwerk. Halmark und Varnholt schicken alles, was noch fährt. Viel Zeit bleibt nicht, denn das Meer steht schon höher als je zuvor.',
    outro: 'Die Tore des Großen Sperrwerks stehen offen und das Watt fällt wieder trocken, zweimal am Tag, wie es sich gehört. Halmark und Varnholt teilen sich das Salz. Gestritten wird weiterhin, aber jetzt mit einer Waage. Auf Harksand ist der Kaffee noch immer dünn.',
  },
];

/** alle Missionen in Spielreihenfolge */
export const MISSIONS: MissionDef[] = CHAPTERS.flatMap((c) => c.missions);
export const missionById = (id: string): MissionDef | undefined => MISSIONS.find((m) => m.id === id);
/** Nachfolger in derselben Kampagne oder undefined nach deren letzter Mission */
export const nextMission = (id: string): MissionDef | undefined => {
  const c = CHAPTERS.find((k) => k.missions.some((m) => m.id === id));
  return c?.missions[c.missions.findIndex((m) => m.id === id) + 1];
};
