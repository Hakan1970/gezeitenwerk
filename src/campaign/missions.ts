import type { FactionId, SpeakerId } from '../shared/types';
import { HALMARK } from './halmark';
import { THALVOR } from './thalvor';
import type { MissionDef } from './types';
import { VARNHOLT } from './varnholt';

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
    id: 'halmark', player: 'halmark', title: 'Die Wacht am Kaltjoch', missions: HALMARK,
    intro: 'Der Staatenbund der drei Täler ist zerbrochen. Geblieben ist eine Bahnlinie, die einzige durch das Gebirge, und jeder braucht sie. Halmark hält die Pässe darüber. Oberst Brandt hat den Auftrag, niemanden durchzulassen. Dann bleibt an einem Abend mitten auf der Weißen Pfanne ein Zug stehen, und niemand kann sagen, warum.',
    outro: 'Vier Wochen später hält am Haltepunkt 47 wieder ein Zug. Diesmal steht er im Fahrplan. Oberst Brandt ist versetzt worden, auf einen Posten ohne Telefon, und hat sich nicht beschwert. Das Kaltjoch bleibt besetzt. Nur an der Schranke steht jetzt ein Funkgerät, und Leutnant Veit prüft es jede Stunde. Es antwortet immer jemand.',
  },
  {
    id: 'varnholt', player: 'varnholt', title: 'Grubenluft', missions: VARNHOLT,
    intro: 'Varnholt lebt von seinen Gruben, und die Gruben leben von der Bahn. Seit der Staatenbund zerbrochen ist, kommen die Züge seltener und die Rechnungen öfter. In Tiefenrod wird unter Tage die Luft knapp. Zwölf Lüfter sind unterwegs. Als der Zug nicht ankommt, fahren Major Grat und Obersteigerin Hedda Rusk ihm entgegen.',
    outro: 'In Tiefenrod laufen jetzt zwölf Lüfter. Man hört sie bis auf den Marktplatz, und niemand beschwert sich. Major Grat wird wegen eines nicht ausgeführten Befehls verhört. Er hat achthundertzwölf Zeugen benannt, und alle sind erschienen. Hedda Rusk hat eine weiße Lampe über das Schachttor gehängt. Sie brennt auch am Tag.',
  },
  {
    id: 'thalvor', player: 'thalvor', title: 'Nach Fahrplan', missions: THALVOR,
    intro: 'Zwei Länder streiten um das Gebirge, aber die Züge darin gehören der Thalvor-Gruppe. Direktorin Arn hält sie am Laufen, mit Verträgen, Signalen und einem eigenen Werkschutz. Konvoiführer Kolb fährt, was ihm aufgetragen wird, und fragt selten nach. Das wird sich in dreißig Tagen ändern.',
    outro: 'Die Thalvor-Gruppe hat die Bahn abgeschrieben. Seitdem gehört sie niemandem und fährt pünktlicher als zuvor. Betrieben wird sie von den Eisenbahnern aller drei Länder. Vor dem Untersuchungsausschuss hat Arn als Erste ausgesagt, ohne Anwalt und mit allen Bändern. Kolb fährt wieder Zug 904. Wenn ein Signal auf Rot steht, steigt er aus und fragt nach.',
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
