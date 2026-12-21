import type { SpeakerId } from '../shared/types';
import { CHAPTER1 } from './chapter1';
import { CHAPTER2 } from './chapter2';
import { CHAPTER3 } from './chapter3';
import type { MissionDef } from './types';

export interface ChapterDef { id: string; title: string; intro: string; outro: string; missions: MissionDef[] }

export const SPEAKERS: Record<SpeakerId, { name: string; role: string }> = {
  lumen: { name: 'Lumen', role: 'Ältestes Leuchtfeuer der Lotsen' },
  pricke: { name: 'Pricke', role: 'Strandläufer, Kundschaft' },
  grat: { name: 'Grat', role: 'Vormann im Rostbund' },
  chor: { name: 'Der Tiefenchor', role: 'Viele Stimmen, ein Wille' },
};

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'kapitel1', title: 'Das letzte Salz', missions: CHAPTER1,
    intro: 'Seit die Meere fallen, leben Maschinen auf ihrem Grund. Die Lotsen hüten die Leuchtfeuer, der Rostbund schürft Salz. Doch jede Flut steigt höher als die vorige.',
    outro: 'Unter dem Watt ist etwas erwacht. Die Lotsen und der Rostbund haben einen gemeinsamen Gegner.',
  },
  {
    id: 'kapitel2', title: 'Zwei Feuer', missions: CHAPTER2,
    intro: 'Lotsen und Rostbund kämpfen zum ersten Mal Seite an Seite. Das Vertrauen ist dünn, das Wasser steigt.',
    outro: 'Die Pumpwerke schweigen, doch das Meer hört nicht auf zu steigen. Das Herz schlägt hinter der Schleuse.',
  },
  {
    id: 'kapitel3', title: 'Die Große Schleuse', missions: CHAPTER3,
    intro: 'Der Weg zum Herz des Tiefenchors führt durch Land, das seit hundert Jahren niemand betreten hat.',
    outro: 'Die Große Schleuse steht offen, das Wasser findet wieder seinen Weg. Auf Harksand brennen zwei Feuer nebeneinander: ein türkises und ein rotes.',
  },
];

/** alle Missionen in Spielreihenfolge */
export const MISSIONS: MissionDef[] = CHAPTERS.flatMap((c) => c.missions);
export const missionById = (id: string): MissionDef | undefined => MISSIONS.find((m) => m.id === id);
/** Nachfolger oder undefined nach der letzten Mission */
export const nextMission = (id: string): MissionDef | undefined => MISSIONS[MISSIONS.findIndex((m) => m.id === id) + 1];
