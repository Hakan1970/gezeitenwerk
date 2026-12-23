"""Alle Funksprüche von Kaltjoch, je Volk mit eigenen Stimmen. Eigene Texte.

Aufbau: VOLK -> Rolle -> Einheit -> Anlass -> Zeilen. Der Anlass entspricht Funk in src/shared/types.ts, dazu
'beschuss' (unter Feuer). 'lage' ist die Meldestelle des Volks.

  python3 tools/ton/funksprueche.py    zählt die Zeichen, ein Zeichen kostet bei ElevenLabs einen Credit
"""
# Besetzung: Stimme aus der ElevenLabs-Bibliothek je Rolle, (Name, voice_id). Keine Nachahmung echter Personen.
MODELL = 'eleven_v4'
STIMMEN = {
    'halmark': {
        'wache': ('Florian', '9v1srkyhLnnvaPTvSZ4z'), 'auge': ('Christoph', 'ndyktyz9kUWVz5ifOP2H'), 'jaeger': ('Philipp', 'FFxOzjvwsscARJlhbn9n'),
        'pionier': ('Bob', 'VyTD35PiSzuJT9snRWkx'), 'bau': ('Joerg', '4LGl9vcIlBA26XGSPOpo'), 'fahrer': ('Christian', 'crSbS9ABBBabUbnpWzT3'),
        'panzer': ('Leonard Berger', 'Lpl4mdZ3QP3R1V6iShDZ'), 'geschuetz': ('Erich Steiner', 'FZI9WIiKSX4Tc340NLfq'), 'pilot': ('Annika', '4iNvKTplcvykAhCiMnqz'), 'elite': ('Konrad', 'NlRO8ABjJNJNYaRaLiPJ'), 'leitstelle': ('Clara West', 'p3PXBllUMbQE3CpehWbA'),
    },
    'varnholt': {
        'kumpel': ('Kalle', 'LvlM6UD7pLIgPGDeuuxU'), 'brecher': ('Ragnar', '09BJBPASOGbr1evokbCu'), 'geschuetz': ('Sascha', 'YODngxkEJz04zlzfimkg'),
        'pionier': ('Dr.zerK', 'okzH9UkgTIRGZ8GLsj40'), 'bau': ('Willy Lübke', 'U2swAVvmpE98PJAkPUMP'), 'fahrer': ('Darius', 'GPj7TWARaf5fPNhxhOI6'),
        'panzer': ('Hans', '43H9TfBpRZiNdzjX9Acg'), 'koloss': ('Bob Stone', '7117nLVxWojWGtjKLEHz'), 'pilot': ('Lola, Action', 'KzAyD2tTf9r77ytc2bYC'), 'elite': ('Wolf Spencer', '2OcnG4mH3jIMtWz3vKus'), 'leitstelle': ('Tessa Dorn', 'oc0M07Py5aq6uqLaDMew'),
    },
    'thalvor': {
        'werkschutz': ('Alexander', 'A4Yn8VXRxdefW577r0SK'), 'soeldner': ('Tim Talker', 'nNYsW9btUgH3ncgkfzdY'), 'schatten': ('Eva Noir', '4MuEX3QivfST6ceCzwHf'),
        'pionier': ('Kerstin', 'P2ygBICzuOljdRNfs7RT'), 'bau': ('Arne', 'h3fJkmTyJWLly2vQcTOA'), 'fahrer': ('Benni', 'phYFnUf42IOdIU4OIa1X'),
        'panzer': ('Tobias', 'eXhTUjcG8xueVRISdiBv'), 'pilot': ('Evelyn Frost', 'UgLbI8Rx0pbkhjxOi143'), 'elite': ('Leo', 'czb8zR3V35utWZxvKd9a'), 'leitstelle': ('Nina Berg', 'zLd785CYtzW2Wndqs0Wx'),
    },
}

SPRUECHE = {
    # Gebirgstruppe: knapp, ruhig, genau. Denkt in Pässen, Wachen und Entfernungen.
    'halmark': {
        'wache': {
            'schuetzen': {'wahl': ['Passwache hört.', 'Gewehre sind trocken.', 'Trupp vollzählig.'], 'los': ['Seil fest, wir gehen.', 'Abstand halten, Marsch.', 'Wir nehmen den oberen Weg.'], 'feuer': ['Gezielt feuern!', 'Hier kommt keiner durch!', 'Feind im Hang, Feuer!'], 'beschuss': ['Wir liegen unter Feuer!', 'In Deckung, hinter den Fels!']},
            'raketen': {'wahl': ['Panzerabwehr hört.', 'Rohr ist geladen.'], 'los': ['Wir tragen das Rohr rüber.', 'Neue Stellung, verstanden.'], 'feuer': ['Auf die Kette zielen!', 'Rakete raus!', 'Der kommt nicht über den Pass.']},
        },
        'auge': {
            'scharf': {'wahl': ['Ich sehe Sie.', 'Wind von links, wenig.'], 'los': ['Ich suche mir einen Grat.', 'Bin gleich nicht mehr da.'], 'feuer': ['Ausatmen. Schuss.', 'Achthundert Meter, das reicht.', 'Hab ihn im Glas.']},
            'spaeher': {'wahl': ['Spähwagen hört.', 'Was soll ich ansehen?'], 'los': ['Ich fahre voraus.', 'Serpentinen, meine Strecke.'], 'feuer': ['Feind gesehen, ich halte ihn auf!', 'Kurzer Stoß, dann weg.']},
        },
        'jaeger': {
            'jaeger': {'wahl': ['Jagdpanzer liegt still.', 'Motor aus, Augen offen.'], 'los': ['Wir wechseln das Versteck.', 'Leise anfahren.'], 'feuer': ['Aus der Deckung, Schuss!', 'Den haben wir kommen sehen!']},
        },
        'pionier': {
            'pioniere': {'wahl': ['Pioniere, wo klemmt es?', 'Werkzeug ist gepackt.'], 'los': ['Wir kommen zu Fuß.', 'Rucksack auf, los.'], 'werkzeug': ['Das hält noch einen Winter.', 'Gleich läuft es wieder.'], 'bergen': ['Davon nehmen wir das Beste mit.'], 'erobern': ['Neue Wache für dieses Haus.', 'Wir wechseln das Schloss.']},
            'sanitaeter': {'wahl': ['Sanitäter, wer ist verletzt?'], 'los': ['Trage mitnehmen, los.'], 'werkzeug': ['Ruhig atmen, ich bin da.', 'Verband sitzt.']},
        },
        'bau': {
            'bauwagen': {'wahl': ['Bautrupp hört.', 'Wo soll es stehen?'], 'los': ['Wir verlegen die Baustelle.', 'Fahre an, langsam.'], 'bau': ['Erst der Sockel, dann der Rest.', 'Das baue ich lawinensicher.', 'Baustelle wird eingerichtet.'], 'werkzeug': ['Risse werden ausgebessert.']},
        },
        'fahrer': {
            'laster': {'wahl': ['Förderlaster hört.', 'Ladefläche ist leer.'], 'los': ['Kleiner Gang, ich komme.', 'Bin unterwegs.'], 'salz': ['Ich hole die nächste Ladung.', 'Salz für die Pässe.', 'Fahre zum Salzfeld.'], 'beschuss': ['Laster unter Beschuss, ich brauche Hilfe!']},
            'werkstatt': {'wahl': ['Rüstwagen hier.'], 'los': ['Ersatzteile sind unterwegs.'], 'werkzeug': ['Haube auf, wir sehen nach.', 'Dichtung neu, weiter geht es.']},
            'lkw': {'wahl': ['Lastwagen hört.', 'Pritsche ist frei.'], 'los': ['Aufsitzen, wir fahren.', 'Festhalten, es wird steil.'], 'feuer': ['Feuert von der Pritsche!']},
        },
        'elite': {
            'elite': {'wahl': ['Elitetrupp steht.', 'Vier Mann, kein Wort zu viel.', 'Zeigen Sie uns die schwere Seite.'], 'los': ['Wir sind schon halb oben.', 'Niemand hört uns kommen.'], 'feuer': ['Zwei links, zwei rechts, Feuer!', 'Kein Schuss daneben!'], 'erobern': ['Den Wagen nehmen wir mit.', 'Fahrer raus, wir übernehmen.']},
        },
        'panzer': {
            'panzer': {'wahl': ['Panzer steht bereit.', 'Turm besetzt, Luke zu.'], 'los': ['Kette läuft.', 'Wir fahren in Stellung.'], 'feuer': ['Ziel erfasst, Schuss!', 'Laden, richten, Feuer!', 'Stellung halten und schießen!'], 'beschuss': ['Treffer an der Wanne!', 'Die Panzerung hält, noch.']},
        },
        'geschuetz': {
            'haubitze': {'wahl': ['Haubitze, ich brauche Koordinaten.', 'Karte liegt auf dem Tisch.'], 'los': ['Sporne hoch, Stellungswechsel.', 'Das dauert, aber wir kommen.'], 'feuer': ['Über den Berg, Schuss!', 'Einschlag in zwölf Sekunden.', 'Zwei Grad höher. Feuer!']},
            'flak': {'wahl': ['Flugabwehr, Radar dreht.', 'Himmel ist leer.'], 'los': ['Wir sichern den Weg nach oben.', 'Flakpanzer rollt.'], 'feuer': ['Flieger im Tal, Feuer!', 'Holt ihn vom Himmel!']},
            'werfer': {'wahl': ['Acht Rohre geladen.'], 'los': ['Werfer rollt.'], 'feuer': ['Salve, los!']},
            'belagerer': {'wahl': ['Großes Rohr hört.'], 'los': ['Schritt für Schritt.'], 'feuer': ['Mauern weg, Schuss!']},
        },
        'pilot': {
            'heli': {'wahl': ['Bergflieger hört.', 'Rotor läuft warm.'], 'los': ['Ich fliege durch die Schlucht.', 'Aufwind ist gut, ich komme.'], 'feuer': ['Anflug aus der Sonne!', 'Raketen frei!']},
            'jet': {'wahl': ['Jagdbomber startklar.', 'Welches Tal?'], 'los': ['Über den Wolken, verstanden.', 'Ich drehe ein.'], 'feuer': ['Ziel liegt im Kreuz.', 'Zwei Raketen, ein Anflug.']},
            'transport': {'wahl': ['Tür ist offen.'], 'los': ['Drei Trupps, ein Flug.'], 'feuer': ['Türschütze, Feuer!']},
            'kundschafter': {'wahl': ['Späher in der Luft.'], 'los': ['Ich sehe nach.']},
        },
        'leitstelle': {
            'lage': {'fertig': ['Gebäude steht.', 'Bau abgeschlossen.'], 'forschung': ['Neue Technik freigegeben.'], 'einheit': ['Verstärkung ist am Pass.'], 'angriff': ['Unsere Truppen werden angegriffen!', 'Feindkontakt!'], 'basis': ['Angriff auf unser Lager!', 'Feind an den Mauern!'], 'verloren': ['Wir haben ein Gebäude verloren.'], 'erobert': ['Das Gebäude gehört jetzt uns.'], 'weg': ['Der Feind hat ein Gebäude besetzt!'], 'sieg': ['Der Pass ist gehalten. Gute Arbeit.'], 'niederlage': ['Der Pass ist gefallen. Rückzug.']},
        },
    },
    # Bergleute: rau, trocken, kameradschaftlich. Denkt in Schichten, Stollen und Schrott.
    'varnholt': {
        'kumpel': {
            'schuetzen': {'wahl': ['Glück auf, was gibt es?', 'Schicht hat begonnen.', 'Helm sitzt, Lampe brennt.'], 'los': ['Auf geht es, Kumpel.', 'Wir sind schon weiter unten gewesen.', 'Nicht trödeln, Leute.'], 'feuer': ['Gebt ihnen Zunder!', 'Drauf, die Schicht ist lang!', 'Hier haben die nichts verloren!'], 'beschuss': ['Die schießen auf uns!', 'Köpfe runter, Kumpel!']},
            'raketen': {'wahl': ['Sprengmeister hört.', 'Schweres Rohr, breite Schulter.'], 'los': ['Wir schleppen es hin.', 'Schon Schlimmeres getragen.'], 'feuer': ['Achtung, Sprengung!', 'Der wird Altmetall!', 'Zünder ist drin, weg damit!']},
        },
        'brecher': {
            'sturm': {'wahl': ['Sturmtrupp, wo ist die Wand?', 'Wir warten ungern.'], 'los': ['Vorwärts, mitten durch!', 'Stiefel in den Dreck!'], 'feuer': ['Wand auf und rein!', 'Dynamit liegt bereit!', 'Jetzt klopfen wir an!']},
            'brand': {'wahl': ['Brandtrupp, wem ist kalt?', 'Kessel steht unter Druck.'], 'los': ['Abstand halten, wir sind geladen.', 'Wir bringen die Glut.'], 'feuer': ['Feuer, und zwar wörtlich!', 'Heiz ein!']},
        },
        'geschuetz': {
            'moerser': {'wahl': ['Mörserwagen steht krumm, trifft aber.', 'Granaten sind warm.'], 'los': ['Festhalten, es holpert.', 'Wir rumpeln rüber.'], 'feuer': ['Schön steil, Feuer!', 'Es hagelt gleich!']},
            'sprenger': {'wahl': ['Sprengkarren am Draht.'], 'los': ['Karren rollt, keiner sitzt drin.', 'Ich lenke von hier.'], 'feuer': ['Letzte Fahrt, volle Ladung!', 'Weg vom Karren!']},
            'flak': {'wahl': ['Flak hört, alles ruhig oben.', 'Vier Rohre, frisch geölt.'], 'los': ['Wir kommen mit.', 'Blick nach oben, Fuß aufs Gas.'], 'feuer': ['Komm runter da!', 'Vögel in Sicht, Feuer!']},
            'flakburg': {'wahl': ['Flakburg hört.'], 'los': ['Die Burg zieht um.'], 'feuer': ['Himmel zu, Feuer!']},
        },
        'pionier': {
            'pioniere': {'wahl': ['Pioniere, was ist kaputt?', 'Hammer dabei, Draht dabei.'], 'los': ['Kiste zu, wir laufen.', 'Kommen schon.'], 'werkzeug': ['Ein Schlag, dann läuft es.', 'Das flicken wir mit Schrott.'], 'bergen': ['Schrott ist bares Geld.', 'Alles muss raus aus dem Wrack.'], 'erobern': ['Die Bude gehört jetzt uns.', 'Rein da und Sicherung raus.']},
            'sanitaeter': {'wahl': ['Grubenrettung hört.'], 'los': ['Wir holen euch da raus.'], 'werkzeug': ['Zähne zusammen, gleich vorbei.', 'Du fährst heute noch Schicht.']},
        },
        'bau': {
            'bauwagen': {'wahl': ['Bauwagen hört.', 'Schaufel ist scharf.'], 'los': ['Ich rolle schon mal hin.', 'Platz da, breite Ladung.'], 'bau': ['Ich grabe das Fundament.', 'Schief ist auch gebaut.', 'Stahl drauf, fertig.'], 'werkzeug': ['Da schweiße ich was drüber.']},
        },
        'fahrer': {
            'laster': {'wahl': ['Laster hört, was brauchst du?', 'Der Diesel läuft.', 'Kipper ist leer.'], 'los': ['Ich fahre los.', 'Bin gleich da.', 'Die Straße kenne ich.'], 'salz': ['Ich hole neues Salz.', 'Das wird eine volle Fuhre.', 'Zur Salzpfanne, alles klar.'], 'beschuss': ['Hilfe, die schießen auf meinen Laster!', 'Ich habe nur Salz geladen!']},
            'werkstatt': {'wahl': ['Rüstwagen hier, zeig her.'], 'los': ['Ich komme mit dem großen Kasten.'], 'werkzeug': ['Haben wir nicht, bauen wir.', 'Noch eine Schraube, dann rollt er.']},
            'lkw': {'wahl': ['Mannschaftswagen, wer will mit?', 'Hinten ist noch Platz.'], 'los': ['Festhalten da hinten!', 'Ich fahre, ihr schiebt.'], 'feuer': ['Schießt von der Ladefläche, Jungs!']},
        },
        'elite': {
            'elite': {'wahl': ['Die alte Garde hört.', 'Wir haben schon Schlimmeres ausgegraben.', 'Vier Mann, vier Dickschädel.'], 'los': ['Aus dem Weg, wir machen das.', 'Das erledigen wir vor der Pause.'], 'feuer': ['Zeigt ihnen, wie man arbeitet!', 'Drauf, bis nichts mehr wackelt!'], 'erobern': ['Der gehört jetzt der Grube.', 'Schlüssel steckt, prima.']},
        },
        'panzer': {
            'panzer': {'wahl': ['Panzer hört.', 'Vierzig Tonnen, gut gelaunt.'], 'los': ['Aus dem Weg, wir rollen.', 'Ketten durch den Schotter.'], 'feuer': ['Dicke Granate, Feuer!', 'Den drücken wir platt!', 'Rohr heiß, weiter!'], 'beschuss': ['Hat da wer geklopft?', 'Das gibt eine Beule!']},
            'bohrer': {'wahl': ['Bohrer ist warm.'], 'los': ['Immer geradeaus.'], 'feuer': ['Mitten durch!']},
            'schlacke': {'wahl': ['Schlacke glüht.'], 'los': ['Heiße Ladung rollt.'], 'feuer': ['Da, heiße Suppe!']},
        },
        'koloss': {
            'bastion': {'wahl': ['Bastion. Sprich.', 'Der Berg ist wach.'], 'los': ['Der Berg bewegt sich.', 'Wir brauchen keine Straße.'], 'feuer': ['Alle Rohre, jetzt!', 'Danach steht hier nichts mehr.'], 'beschuss': ['Das kitzelt.']},
        },
        'pilot': {
            'heli': {'wahl': ['Hubschrauber hört. Zugig hier.', 'Ich vermisse den Stollen.'], 'los': ['Hebe ab, haltet die Helme fest.', 'Ich fliege tief.'], 'feuer': ['Raketen, abwärts!', 'Ich räume von oben auf!']},
            'jet': {'wahl': ['Jagdbomber, Tank ist voll.', 'Wen soll ich wecken?'], 'los': ['Ich bin schneller als mein Lärm.', 'Drehe ab, bin unterwegs.'], 'feuer': ['Zwei Stück, frei Haus!', 'Anflug, Ohren zu!']},
        },
        'leitstelle': {
            'lage': {'fertig': ['Der Bau steht.', 'Fertig gebaut, Glück auf.'], 'forschung': ['Die Werkstatt hat etwas Neues.'], 'einheit': ['Neue Leute sind eingefahren.'], 'angriff': ['Unsere Leute stecken im Gefecht!', 'Da draußen wird geschossen!'], 'basis': ['Die sind in unserem Werk!', 'Angriff auf die Grube!'], 'verloren': ['Ein Gebäude ist eingestürzt.'], 'erobert': ['Das Gebäude ist jetzt unseres.'], 'weg': ['Die haben uns ein Gebäude weggenommen!'], 'sieg': ['Feierabend. Wir haben gewonnen.'], 'niederlage': ['Die Grube ist verloren. Alle raus.']},
        },
    },
    # Bahnkonzern: höflich, schnell, geschäftlich. Denkt in Fahrplänen, Fracht und Rechnungen.
    'thalvor': {
        'werkschutz': {
            'schuetzen': {'wahl': ['Werkschutz, guten Tag.', 'Ausweis ist gültig.', 'Team ist pünktlich.'], 'los': ['Wir sind im Zeitplan.', 'Route bestätigt.', 'Zügig, bitte.'], 'feuer': ['Das ist Betriebsgelände!', 'Platzverweis, Feuer!', 'Störung wird beseitigt!'], 'beschuss': ['Wir werden beschossen!', 'Das melde ich der Versicherung!']},
            'raketen': {'wahl': ['Fahrzeugabwehr, bitte.', 'Sendung ist abholbereit.'], 'los': ['Wir liefern vor Ort.', 'Umleitung verstanden.'], 'feuer': ['Express, ohne Rückgabe!', 'Zustellung läuft!', 'Dieses Fahrzeug fällt heute aus.']},
        },
        'soeldner': {
            'soeldner': {'wahl': ['Erst der Vertrag, dann der Krieg.', 'Wir sind nicht billig.'], 'los': ['Anfahrt wird berechnet.', 'Schon oft gemacht.'], 'feuer': ['Dafür werden wir bezahlt!', 'Saubere Arbeit, wie bestellt!']},
        },
        'schatten': {
            'saboteure': {'wahl': ['Kein Name, bitte.', 'Diese Leitung gibt es nicht.'], 'los': ['Wir nehmen den Lieferanteneingang.', 'Niemand hat uns gesehen.'], 'feuer': ['Paket liegt vor der Tür.', 'Noch zehn Sekunden.', 'Leise rein, laut raus.']},
            'stoerer': {'wahl': ['Störwagen, ich höre alle.', 'Frequenz ist frei.'], 'los': ['Ich suche besseren Empfang.', 'Antenne ein, wir fahren.'], 'feuer': ['Kein Anschluss mehr für die da.', 'Jetzt hören sie nur Rauschen.']},
            'drohne': {'wahl': ['Drohne auf Empfang.', 'Bild ist scharf.'], 'los': ['Ich verlege die Kamera.', 'Flugroute geändert.'], 'feuer': ['Ziel ist markiert.', 'Ich habe ihn im Bild.']},
        },
        'pionier': {
            'pioniere': {'wahl': ['Technischer Dienst.', 'Haben Sie einen Auftrag?'], 'los': ['Wir sind auf dem Weg.', 'Ankunft in Kürze.'], 'werkzeug': ['Wartung läuft.', 'Fällt noch unter Garantie.'], 'bergen': ['Wir verwerten das.'], 'erobern': ['Sie haben einen neuen Eigentümer.', 'Übernahme wird abgeschlossen.']},
            'sanitaeter': {'wahl': ['Betriebsarzt, bitte sehr.'], 'los': ['Ich mache einen Hausbesuch.'], 'werkzeug': ['Sie sind bald wieder diensttauglich.', 'Das übernimmt die Kasse.']},
        },
        'bau': {
            'bauwagen': {'wahl': ['Bauabteilung hört.', 'Die Genehmigung liegt vor.'], 'los': ['Fahre zum nächsten Termin.', 'Bauzug setzt um.'], 'bau': ['Fertigteile werden geliefert.', 'Wir bauen nach Plan.', 'Baubeginn, sofort.'], 'werkzeug': ['Schaden wird behoben.']},
        },
        'fahrer': {
            'laster': {'wahl': ['Frachtdienst hört.', 'Laderaum ist frei.'], 'los': ['Ich nehme die Schnellstraße.', 'Fahrt ist eingetragen.'], 'salz': ['Eine Ladung Salz, notiert.', 'Ich fahre die Salztour.', 'Fracht wird abgeholt.'], 'beschuss': ['Überfall auf den Frachtdienst!']},
            'werkstatt': {'wahl': ['Rüstwagen, Pannendienst.'], 'los': ['Hilfe ist in Kürze vor Ort.'], 'werkzeug': ['Ersatzteil ist auf Lager.', 'Inspektion läuft.']},
            'lkw': {'wahl': ['Personentransport, bitte einsteigen.', 'Vier Plätze, alle versichert.'], 'los': ['Nächster Halt: vorne.', 'Bitte während der Fahrt nicht aussteigen.'], 'feuer': ['Alle Fahrgäste, Feuer!']},
        },
        'elite': {
            'elite': {'wahl': ['Sonderabteilung, wir hören.', 'Unser Stundensatz ist geheim.', 'Vier Spezialisten, eine Rechnung.'], 'los': ['Termin ist bestätigt.', 'Wir waren nie hier.'], 'feuer': ['Auftrag wird ausgeführt!', 'Vertrag gekündigt, Feuer!'], 'erobern': ['Fahrzeug geht in Firmenbesitz über.', 'Leasing übernommen.']},
        },
        'panzer': {
            'panzer': {'wahl': ['Schwerer Werkschutz.', 'Panzer ist frisch gewartet.'], 'los': ['Schwertransport rollt.', 'Fahrspur räumen.'], 'feuer': ['Rechnung kommt sofort!', 'Hindernis voraus, Feuer!', 'Letzte Mahnung!'], 'beschuss': ['Lackschaden!', 'Wir nehmen Treffer!']},
            'geleit': {'wahl': ['Geleitschutz, wen bringen wir?', 'Motor läuft, Gurt sitzt.'], 'los': ['Überholspur, wir kommen.', 'Kolonne, dranbleiben.'], 'feuer': ['Runter von der Strecke!', 'Den holen wir ein!']},
        },
        'pilot': {
            'flak': {'wahl': ['Luftraumkontrolle.', 'Keine Flüge gemeldet.'], 'los': ['Kontrollpunkt wird verlegt.', 'Wir begleiten Sie.'], 'feuer': ['Ihr Flug ist gestrichen!', 'Keine Landeerlaubnis!']},
            'heli': {'wahl': ['Luftfracht, wohin?', 'Bitte anschnallen.'], 'los': ['Direktflug, ohne Halt.', 'Wir heben pünktlich ab.'], 'feuer': ['Abwurf über dem Ziel!', 'Lieferung von oben!']},
            'jet': {'wahl': ['Expressflug ist startklar.', 'Nennen Sie mir das Ziel.'], 'los': ['Ankunft früher als geplant.', 'Kurs ist gesetzt.'], 'feuer': ['Zwei Sendungen, ein Empfänger.', 'Ziel bestätigt, Abwurf!']},
            'abfang': {'wahl': ['Abfangdienst.'], 'los': ['Vor dem Schall da.'], 'feuer': ['Flug storniert!']},
            'raketer': {'wahl': ['Sechs Pakete.'], 'los': ['Eilflug läuft.'], 'feuer': ['Sechsmal Express!']},
            'frachter': {'wahl': ['Frachtflug hört.'], 'los': ['Fallschirme gepackt.']},
        },
        'leitstelle': {
            'lage': {'fertig': ['Gebäude betriebsbereit.', 'Bauabnahme erfolgt.'], 'forschung': ['Entwicklung abgeschlossen.'], 'einheit': ['Neues Personal eingetroffen.'], 'angriff': ['Unser Personal wird angegriffen!', 'Störung im Betriebsablauf!'], 'basis': ['Angriff auf das Betriebsgelände!', 'Unbefugte im Depot!'], 'verloren': ['Ein Standort wurde aufgegeben.'], 'erobert': ['Übernahme abgeschlossen.'], 'weg': ['Ein Standort wurde feindlich übernommen!'], 'sieg': ['Auftrag erfüllt. Der Vorstand dankt.'], 'niederlage': ['Der Betrieb wird eingestellt.']},
        },
    },
}


def zeilen(volk, stimme):
    """(Schlüssel, Text) in Aufnahmereihenfolge, zum Beispiel ('laster_salz1', 'Ich hole neues Salz.')"""
    for wer, anlass in SPRUECHE[volk][stimme].items():
        for was, texte in anlass.items():
            for i, t in enumerate(texte): yield f'{wer}_{was}{i + 1}', t


# Regie für den lauten Teil; Leise rufen nicht
REGIE = {('halmark', 'auge'): '[softly] ', ('thalvor', 'schatten'): '[whispers] '}
LAUT = ('feuer', 'beschuss', 'angriff', 'basis', 'weg')


def aufnahme(volk, stimme):
    """Reihenfolge der Aufnahme: erst alles Ruhige, dann alles Gerufene, so reicht eine Regieanweisung"""
    alle = list(zeilen(volk, stimme))
    laut = lambda z: z[0].split('_')[1].rstrip('0123456789') in LAUT
    return [z for z in alle if not laut(z)], [z for z in alle if laut(z)]


def text(volk, stimme):
    """Eine Aufnahme je Stimme: Leerzeilen erzeugen die Pausen, an denen später geschnitten wird"""
    ruhig, laut = aufnahme(volk, stimme)
    return '\n\n'.join([t for _, t in ruhig] + [(REGIE.get((volk, stimme), '[shouting] ') if i == 0 else '') + t for i, (_, t) in enumerate(laut)])


if __name__ == '__main__':
    assert all(SPRUECHE[v].keys() == STIMMEN[v].keys() for v in SPRUECHE)
    summe = 0
    for volk, stimmen in SPRUECHE.items():
        for s in stimmen:
            n = len(text(volk, s)); summe += n
            print(f'{volk:9} {s:11} {len(list(zeilen(volk, s))):3} Sprüche {n:5} Zeichen')
    print('zusammen', sum(len(list(zeilen(v, s))) for v in SPRUECHE for s in SPRUECHE[v]), 'Sprüche', summe, 'Zeichen')
