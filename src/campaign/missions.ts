import type { ChefId, FactionId, SpeakerId } from '../shared/types';
import { FINALE_MISSION } from './finale';
import { FLINZ } from './flinz';
import { HALMARK } from './halmark';
import { AYDAR } from './aydar';
import { EPILOG } from './epilog';
import { KRAHL } from './krahl';
import { LINDQVIST } from './lindqvist';
import { RABENAU } from './rabenau';
import { SERRANO } from './serrano';
import { STAHR } from './stahr';
import { THALVOR } from './thalvor';
import { THOMA } from './thoma';
import type { MissionDef } from './types';
import { VARNHOLT } from './varnholt';
import { VESSIN } from './vessin';

/** Eine Kampagne je Volk; alle drei sind von Anfang an offen, die Missionen darin bauen aufeinander auf */
export interface ChapterDef { id: string; player: FactionId; title: string; intro: string; outro: string; missions: MissionDef[]; /** eigene Kampagne eines Kommandanten und das Beweisstück, das er am Ende findet */ chef?: ChefId; beweis?: { titel: string; text: string } }

export const SPEAKERS: Record<SpeakerId, { name: string; role: string }> = {
  brandt: { name: 'Oberst Brandt', role: 'Kommando der Grenzgarnison, Halmark' },
  veit: { name: 'Leutnant Veit', role: 'Aufklärung, Halmark' },
  grat: { name: 'Major Grat', role: 'Schwere Brigade, Varnholt' },
  hedda: { name: 'Obersteigerin Hedda Rusk', role: 'Pioniere der Gruben, Varnholt' },
  arn: { name: 'Direktorin Arn', role: 'Leitung der Thalvor-Gruppe' },
  kolb: { name: 'Konvoiführer Kolb', role: 'Werkschutz der Thalvor-Gruppe' },
  marrek: { name: 'Generalin Marrek', role: 'Zweite Brigade, Halmark' },
  weller: { name: 'Kommissar Weller', role: 'Grubenaufsicht, Varnholt' },
  losch: { name: 'Silvan Losch', role: 'Leiter der Revision, Thalvor-Gruppe' },
  jaro: { name: 'Jaro Rusk', role: 'Lokführer von Zug 904, Varnholt' },
  vessin: { name: 'Edda Vessin', role: 'Artillerie der Zweiten Brigade, Halmark' },
  krahl: { name: 'Odo Krahl', role: 'Schrottmeister, Varnholt' },
  serrano: { name: 'Livia Serrano', role: 'Luftfracht der Thalvor-Gruppe' },
  thoma: { name: 'Ragna Thoma', role: 'Kommandantin am Eisentor, Halmark' },
  rabenau: { name: 'Till Rabenau', role: 'Gebirgsjäger und Aufklärung, Halmark' },
  stahr: { name: 'Gerold Stahr', role: 'Schmiedemeister der Panzerwerke, Varnholt' },
  flinz: { name: 'Mara Flinz', role: 'Markscheiderin der alten Stollen, Varnholt' },
  aydar: { name: 'Cem Aydar', role: 'Hauptmann im Werkschutz der Thalvor-Gruppe' },
  lindqvist: { name: 'Iva Lindqvist', role: 'Funküberwachung der Thalvor-Gruppe' },
};

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'halmark', player: 'halmark', title: 'Die Wacht am Kaltjoch', missions: HALMARK,
    intro: 'Der Staatenbund der drei Täler ist zerbrochen. Geblieben ist eine Bahnlinie, die einzige durch das Gebirge, und jeder braucht sie. Halmark hält die Pässe darüber. Oberst Brandt hat noch nie einen Befehl verweigert. Dann bleibt an einem Abend ein Zug zwischen den Fronten stehen, und bald darauf gibt es Befehle mit seiner Stimme, die er nie gegeben hat.',
    outro: 'Generalin Marrek sagt vor Gericht, sie habe nur auf einen Befehl gewartet, und man spielt ihr das Band vor. Es läutet eine Glocke. Oberst Brandt verliert sein Kommando und bekommt dafür Post aus Dreital, jeden Tag einen ganzen Sack. Nur eines weiß in Halmark niemand: wo Wagen 13 geblieben ist. Und wer darin sitzt.',
  },
  {
    id: 'varnholt', player: 'varnholt', title: 'Grubenluft', missions: VARNHOLT,
    intro: 'Varnholt lebt von seinen Gruben, und die Gruben leben von der Bahn. In Tiefenrod wird unter Tage die Luft knapp, und die bestellten Lüfter kommen nicht an. Der Zug steht zwischen zwei Armeen, der Lokführer ist verschwunden. Er heißt Jaro Rusk. Seine Schwester Hedda ist Obersteigerin und zählt jeden, der einfährt. Major Grat fährt mit ihr los.',
    outro: 'Zwölf Lüfter waren bestellt, die letzten kommen mit einem Zug ohne Bremsen. In Tiefenrod brennt jetzt über dem Schachttor eine weiße Lampe, auch am Tag. Hedda Rusk hat achthundertelf Namen abgestrichen, dazu den ihres Bruders. Hinter einem Namen steht noch kein Haken. Sie hat das Funkgerät mit in den Führerstand genommen und schaltet es nicht aus.',
  },
  {
    id: 'thalvor', player: 'thalvor', title: 'Nach Fahrplan', missions: THALVOR,
    intro: 'Zwei Länder streiten um das Gebirge, aber die Züge darin gehören der Thalvor-Gruppe. Direktorin Arn hält sie am Laufen, mit Verträgen, Signalen und einem eigenen Werkschutz. Konvoiführer Kolb fährt, was ihm aufgetragen wird, und fragt selten nach. Am Vorabend des Krieges hängt er einen Wagen an einen Zug, weil es auf einem Zettel ohne Absender steht. Es ist der dreizehnte.',
    outro: 'Silvan Losch hat an der Bahn verdienen wollen, indem sie untergeht. Die Versicherung zahlt nicht. Vor dem Ausschuss hat Arn als Erste ausgesagt, ohne Anwalt und mit allen Bändern. Kolb hat gesagt, wer Wagen 13 angehängt hat. Er selbst. Seitdem betreiben die Eisenbahner aller drei Länder die Strecke gemeinsam. Wenn ein Signal auf Rot steht, steigt Kolb aus und fragt nach.',
  },
];

/** Geschichten der Kommandanten. Sie spielen neben der Hauptgeschichte und sind von Anfang an offen; jede endet mit einem Beweisstück. */
export const GENERALE: ChapterDef[] = [
  {
    id: 'vessin', player: 'halmark', chef: 'vessin', title: 'Fernfeuer', missions: VESSIN,
    intro: 'Edda Vessin führt die Geschütze der Zweiten Brigade. Sie rechnet im Kopf, trifft auf zehn Kilometer einen Kochtopf und sieht selten, was danach davon übrig ist. Das hat sie nie gestört. In der neunten Nacht am Kaltjoch meldet sich über Funk eine Stimme, die sie kennt, und nennt ihr ein Planquadrat.',
    outro: 'Vessin hat dem Ausschuss einen Streifen Papier auf den Tisch gelegt und eine Stunde lang gerechnet, laut, an der Tafel. Am Ende hat niemand widersprochen. Wagen 13 steht in der Asservatenkammer. Er kann in jener Nacht nur an einem der beiden Orte gewesen sein.',
    beweis: { titel: 'Der Peilstreifen', text: 'Neunter Tag, zwei Uhr vierzehn: Zwei gefälschte Funksprüche in derselben Minute, aufgezeichnet an drei Stellen. Die Linien treffen sich zweimal, sechzig Kilometer voneinander entfernt. Es gab zwei Sender.' },
  },
  {
    id: 'krahl', player: 'varnholt', chef: 'krahl', title: 'Alteisen', missions: KRAHL,
    intro: 'Odo Krahl bekommt vom Krieg das, was übrig bleibt. Er fährt den Armeen hinterher, sammelt ein, was sie liegen lassen, und macht daraus etwas, das wieder fährt. Er kennt jede Schraube beider Seiten. Am Morgen nach der Lawine findet er am Kaltjoch ein Teil, das zu keiner von beiden gehört.',
    outro: 'Die Achslagerdeckel liegen bei Krahl auf der Werkbank, nebeneinander, blank geputzt. Auf dem einen steht dreizehn. Den hat ihm Konvoiführer Kolb geschickt, vom Krähenfels. Auf dem anderen steht vierzehn. Krahl hat noch nie zwei gleiche Wagen gesehen, von denen es nur einen gab.',
    beweis: { titel: 'Der Achslagerdeckel', text: 'Guss aus dem Ausbesserungswerk der Revision, dieselbe Form und dieselbe Woche wie bei Wagen 13. Eingeschlagen ist eine andere Nummer: 14.' },
  },
  {
    id: 'serrano', player: 'thalvor', chef: 'serrano', title: 'Eilzustellung', missions: SERRANO,
    intro: 'Livia Serrano leitet die Luftfracht der Thalvor-Gruppe. Sie fliegt, was im Auftrag steht, dorthin, wo es im Auftrag steht, und kommt nie zu spät. Was in den Kisten ist, geht sie nichts an. Am fünften Tag des Krieges nimmt ein Empfänger eine Kiste nicht an, und in der Kiste läutet es.',
    outro: 'Serrano hat den Lieferschein zweimal gelesen und dann rahmen lassen. Alles darauf ist doppelt: zwei Bandmaschinen, zwei Mikrofone, zwei Glocken. Und zwei Lieferadressen. Die eine war Wagen 13. Die andere hat jemand mit dickem Stift geschwärzt, und Serrano hat noch nie eine Sendung verloren.',
    beweis: { titel: 'Der Lieferschein', text: 'Bestellung der Revision, sechs Wochen vor dem Krieg: zwei Bandmaschinen, zwei Mikrofone, zwei Bahnglocken. Zugestellt an zwei Adressen. Die zweite ist geschwärzt.' },
  },
  {
    id: 'thoma', player: 'halmark', chef: 'thoma', title: 'Die Mauer', missions: THOMA,
    intro: 'Ragna Thoma bewacht das Eisentor, den höchsten Pass im Land. Sie hat dort elf Winter verbracht, drei Öfen verschlissen und ein Wachbuch geführt, in dem alles steht, was vorbeikam. Es hat nie jemand hineingesehen. Dann beginnt der Krieg, und auf einmal wollen alle durch ihr Tor.',
    outro: 'Thoma sitzt wieder am Eisentor, neben einem neuen Ofen. Das Wachbuch hat sie dem Ausschuss nicht gegeben, nur gezeigt. Dreimal steht darin ein schwarzer Wagen, der zur gesperrten Winterstrecke abbiegt. Zurückgekommen ist er nie. Am Ende der Zeile hat sie ein Fragezeichen gemacht, das erste in elf Jahren.',
    beweis: { titel: 'Das Wachbuch', text: 'Dritter, neunter und siebenundzwanzigster Tag, jeweils drei Uhr nachts: ein schwarzer Wagen ohne Nummer, Richtung Winterstrecke. Die Strecke ist seit neun Jahren gesperrt. Zurück kam er nie.' },
  },
  {
    id: 'rabenau', player: 'halmark', chef: 'rabenau', title: 'Der Jäger', missions: RABENAU,
    intro: 'Till Rabenau war Förster, bevor er Soldat wurde, und er sieht darin keinen großen Unterschied. Er führt aus der offenen Tür eines Hubschraubers, friert ohne Klage und liest im Schnee wie andere in der Zeitung. Am sechsten Tag fehlt ihm eine Streife. Sie hat etwas gesehen, das es nicht geben kann.',
    outro: 'Rabenau hat zwei Fotografien abgegeben und dazu einen Bleistift. Man möge bitte selbst den Schatten nachziehen. Hinter dem Ausschuss hängt jetzt ein Bild vom Rabenkar. Es zeigt eine Felswand, sechs Meter hoch, sauber gemalt. Und zwei Schienen, die daran nicht aufhören.',
    beweis: { titel: 'Das Luftbild', text: 'Rabenkar, siebenundzwanzigster Tag: Der Schatten der Felswand fällt zur falschen Seite. Es ist ein bemaltes Tor, sechs Meter hoch. Zwei Schienen der Winterstrecke führen hinein.' },
  },
  {
    id: 'stahr', player: 'varnholt', chef: 'stahr', title: 'Der Amboss', missions: STAHR,
    intro: 'Gerold Stahr hat dreißig Jahre am Schmiedehammer gestanden, bevor man ihm eine Uniform gab. Er baut Panzer, wie andere Tresore bauen, und redet mit ihnen freundlicher als mit den meisten Menschen. An einer Straßensperre findet er ein Stück Glocke im Graben. Und Stahr hört jedem Metall an, woher es kommt.',
    outro: 'Die Gussform steht jetzt in Stahrs Werkstatt, neben dem Kaffee. Zwei Kerben, zwei Glocken. Die eine hängt im Wagen 13 und läutet hell. Er hat dem Ausschuss vorgesummt, wie die andere klingen muss: einen halben Ton tiefer. Der Schriftführer hat gefragt, wie man das schreibt.',
    beweis: { titel: 'Die Gussform', text: 'Gießerei Sommerau: zwei Kerben, also zwei Güsse. Die zweite Bahnglocke enthält Blei und klingt einen halben Ton tiefer. Daran lässt sich der zweite Sender erkennen.' },
  },
  {
    id: 'flinz', player: 'varnholt', chef: 'flinz', title: 'Unter Tage', missions: FLINZ,
    intro: 'Mara Flinz ist Markscheiderin. Sie vermisst Stollen, auch solche, die seit sechzig Jahren keiner mehr betreten hat, und zeichnet Karten, auf die sich alle verlassen. Dem Himmel traut sie nicht. Am achten Tag bebt unter einem leeren Grubenfeld der Boden, und auf keiner ihrer Karten steht, warum.',
    outro: 'Flinz hat die gefundene Karte neben ihre eigenen gelegt, und sie passt genau. Ein Tunnel vom Rabenkar bis unter den Haltepunkt 47, gebaut im Sommer vor dem Krieg. Sie hat ihn eingezeichnet, mit roter Tinte. Es ist die erste Linie auf ihren Karten, die sie nicht selbst vermessen hat.',
    beweis: { titel: 'Die Grubenkarte', text: 'Ein Bahntunnel vom Rabenkar bis unter den Haltepunkt 47, gebaut im Sommer vor dem Krieg. In der Ecke steht ein Kürzel der Grubenaufsicht von Varnholt, der Name ist abgeschnitten.' },
  },
  {
    id: 'aydar', player: 'thalvor', chef: 'aydar', title: 'Werkschutz', missions: AYDAR,
    intro: 'Cem Aydar führt den Werkschutz der Thalvor-Gruppe. Er bezahlt gut, verlangt viel und kennt von jedem seiner Leute den Vornamen und den Kontostand. Am fünften Tag des Krieges wollen vier Männer seinen Lohn nicht haben. Sie sagen, sie hätten schon.',
    outro: 'Aydar hat dem Ausschuss die Liste vorgelesen, alle hundertvierzig Namen, und danach die Unterschrift. In Tiefenrod hat man sie sofort erkannt. Losch hat den Krieg bestellt. Aber einer hat ihn weiterbezahlt, als er längst vorbei war. Aydar hat allen auf der Liste eine Stelle angeboten. Neunzig haben angenommen.',
    beweis: { titel: 'Die Lohnliste', text: 'Hundertvierzig Söldner, bezahlt bis Wochen nach Kriegsende. Verwendungszweck: Begleitung Wagen 14. Unterschrieben von Kommissar Weller, der Tiefenrod verkauft hat und seitdem verschwunden ist.' },
  },
  {
    id: 'lindqvist', player: 'thalvor', chef: 'lindqvist', title: 'Rauschen', missions: LINDQVIST,
    intro: 'Iva Lindqvist sitzt in einem Raum ohne Fenster und hört. Jeder Funkspruch zwischen Halmark und Varnholt geht durch ihre Kopfhörer, und sie erkennt Menschen an der Art, wie sie schweigen. Am siebten Tag hört sie auf vier Frequenzen gar nichts mehr. Das macht sie misstrauischer als jeder Befehl.',
    outro: 'Lindqvist hat dem Ausschuss das Band vorgespielt. Oberst Brandt saß dabei und hat sich selbst einen Befehl geben hören, der erst in zwei Tagen fällig war. Danach war es lange still. Lindqvist hat die Stille aufgenommen. Sie sagt, sie sei sehr aufschlussreich gewesen.',
    beweis: { titel: 'Das Band von übermorgen', text: 'Ein fertiger Funkspruch mit Oberst Brandts Stimme, datiert auf den Tag der Friedensunterschrift am Haltepunkt 47: „Alle Geschütze auf den Haltepunkt. Feuer.“' },
  },
];
/** So viele Beweisstücke gibt es, wenn alle Kommandanten ihre Geschichte haben */
export const BEWEISE = 9;
/** Geheime letzte Mission: erscheint erst, wenn alle Beweisstücke gefunden sind */
export const FINALE: ChapterDef = {
  id: 'wagen-14', player: 'halmark', title: 'Wagen 14', missions: [FINALE_MISSION],
  intro: 'Neun Beweisstücke liegen auf einem Tisch, und um den Tisch sitzen neun Leute, die sich noch vor sechs Wochen beschossen haben. Es gab zwei Sender. Es gab zwei Wagen. Der zweite steht in einem Tunnel unter dem Haltepunkt 47, er läutet dunkel, und er gehört einem Mann, der sehr freundlich grüßt. Übermorgen wird dort oben der Friede unterschrieben.',
  outro: 'Der Friede wurde um elf Uhr unterschrieben, mit sechs Minuten Verspätung, weil ein Füller nicht schrieb. Niemand hat von der Nacht davor erzählt. Im Bahnmuseum stehen heute zwei schwarze Wagen nebeneinander, dreizehn und vierzehn. In jedem hängt eine Glocke, eine hell, eine dunkel. Kinder dürfen daran läuten. Es passiert nichts, wenn man es tut. Genau darum ging es.',
};
export const ALLE: ChapterDef[] = [...CHAPTERS, ...GENERALE, FINALE];

/** alle Missionen in Spielreihenfolge */
export const MISSIONS: MissionDef[] = ALLE.flatMap((c) => c.missions);
export const missionById = (id: string): MissionDef | undefined => (id === EPILOG.id ? EPILOG : MISSIONS.find((m) => m.id === id));
/** Nachfolger in derselben Kampagne oder undefined nach deren letzter Mission */
export const nextMission = (id: string): MissionDef | undefined => {
  const c = ALLE.find((k) => k.missions.some((m) => m.id === id));
  return c?.missions[c.missions.findIndex((m) => m.id === id) + 1];
};
