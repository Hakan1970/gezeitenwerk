"""Welches Blender-Modell zu welcher Einheit oder welchem Gebäude gehört und welche Knochen das Spiel selbst bewegt.

lang: Länge im Spiel ohne Rohr (Fahrzeuge) bzw. Kantenlänge der Grundfläche (Gebäude); Soldaten bleiben in echten Metern
turm: Knochen, die sich zum Ziel drehen; rohr: die sich heben; mund: nur Mündung, die Bewegung hebt das Rohr; rueck: die zurückspringen; dreh: ständig drehend (Knochen: Achse, Tempo)
feld: Bewegungen aus Blender; Gebäude nehmen ohne Angabe idle_loop (läuft immer) und open (Tore)
"""


def turm(t='turret', r='barrel', k=None):
    return {'turm': [t] if isinstance(t, str) else t, 'rohr': [r] if isinstance(r, str) else r, 'rueck': ([r] if isinstance(r, str) else r) if k is None else k}


FAHRZEUGE = {
    'halmark': {
        'panzer': ('kampfpanzer', 5.0, turm()), 'bauwagen': ('baufahrzeug', 4.7, {'feld': ['deploy', 'work_loop']}),
        'belagerer': ('belagerungsgeschuetz', 6.8, {'mund': ['barrel'], 'rueck': ['recoil'], 'feld': ['deploy']}),
        'flak': ('flakpanzer', 4.4, {**turm('turret', ['barrel_L', 'barrel_R'], ['barrel_L_recoil', 'barrel_R_recoil']), 'dreh': {'radar': 'y'}}),
        'laster': ('foerderlaster', 5.3, {'ladung': ['cargo_salt'], 'feld': ['lid_open']}), 'jaeger': ('jagdpanzer', 4.7, {'turm': ['barrel'], 'rohr': ['barrel'], 'rueck': ['barrel_recoil']}),
        'lkw': ('lkw', 5.0, {}), 'haubitze': ('panzerhaubitze', 5.0, {**turm('turret', 'barrel', ['barrel_recoil']), 'feld': ['deploy']}),
        'werfer': ('raketenwerfer', 5.0, {'turm': ['launcher_yaw'], 'mund': ['launcher_pitch'], 'feld': ['deploy']}),
        'werkstatt': ('ruestwagen', 4.7, {'feld': ['deploy']}), 'spaeher': ('spaehwagen', 3.7, turm()),
    },
    'varnholt': {
        'panzer': ('kampfpanzer', 5.1, turm()), 'bauwagen': ('baufahrzeug', 4.4, {'feld': ['deploy', 'work_loop'], 'dreh': {'bucket_wheel': 'x'}}),
        'bastion': ('bastion', 8.6, turm(['turret_main', 'turret_01', 'turret_02'], ['barrel_main_L', 'barrel_main_R', 'barrel_01', 'barrel_02'])),
        'bohrer': ('bohrpanzer', 5.7, {'feld': ['deploy'], 'dreh': {'drill_01': 'z', 'drill_02': '-z', 'drill_03': 'z'}}),
        'flakburg': ('flakburg', 5.6, turm(['turret_01', 'turret_02', 'turret_03'], ['barrel_01', 'barrel_02', 'barrel_03'], ['barrel_01_L', 'barrel_01_R', 'barrel_02_L', 'barrel_02_R', 'barrel_03_L', 'barrel_03_R'])),
        'laster': ('foerderlaster', 5.1, {'ladung': ['cargo_salt'], 'feld': ['load']}), 'lkw': ('lkw', 5.2, {}),
        'werkstatt': ('ruestwagen', 4.8, {'feld': ['deploy']}), 'schlacke': ('schlackenwagen', 5.0, {'feld': ['deploy']}),
    },
    'thalvor': {
        'panzer': ('kampfpanzer', 5.05, turm()), 'bauwagen': ('baufahrzeug', 4.8, {'feld': ['deploy']}), 'flak': ('flakpanzer', 4.5, {**turm(), 'feld': ['deploy']}),
        'laster': ('foerderlaster', 4.8, {'ladung': ['cargo_salt_01', 'cargo_salt_02', 'cargo_salt_03'], 'feld': ['deploy']}), 'geleit': ('geleitwagen', 4.7, turm()),
        'lkw': ('lkw', 5.0, {}), 'werkstatt': ('ruestwagen', 4.7, {'feld': ['deploy']}), 'stoerer': ('stoerwagen', 4.7, {'feld': ['deploy']}),
        'heli': ('kampfhubschrauber', 6.6, {'feld': ['takeoff'], 'dreh': {'rotor_main': 'y', 'rotor_tail': 'x'}}),
        'abfang': ('abfangjaeger', 5.9, {'feld': ['takeoff']}), 'frachter': ('frachtflugzeug', 6.6, {'feld': ['takeoff'], 'dreh': {f'fan_0{i}': 'z' for i in (1, 2, 3, 4)}}),
    },
}
GEBAEUDE = {
    'halmark': {'kommando': ('zentrale', 8.4), 'kraftwerk': ('kraftwerk', 4.8), 'salzwerk': ('salzwerk', 6.8), 'kaserne': ('kaserne', 4.8), 'lage': ('lagezentrum', 4.8),
                'turm': ('geschuetzturm', 4.4, turm('turret', ['barrel_01', 'barrel_02'])), 'bunker': ('bunker', 5.0), 'hubplatz': ('hubschrauberplatz', 7.2),
                'geschuetz': ('geschuetzwerkstatt', 9.6), 'mast': ('radar', 4.0)},
    'varnholt': {'kommando': ('zentrale', 8.6), 'kraftwerk': ('kraftwerk', 5.0), 'salzwerk': ('salzwerk', 7.0), 'kaserne': ('kaserne', 5.0), 'lage': ('lagezentrum', 4.8),
                 'turm': ('geschuetzturm', 4.6, turm('turret', ['barrel_01', 'barrel_02', 'barrel_03'])), 'schmiede': ('grubenschmiede', 9.8), 'grubenkopf': ('foerderturm', 8.6),
                 'stollen': ('stolleneingang', 5.2)},
    'thalvor': {'kommando': ('zentrale', 8.4), 'kraftwerk': ('kraftwerk', 4.8), 'salzwerk': ('salzwerk', 6.8), 'kaserne': ('kaserne', 4.8), 'fabrik': ('fahrzeugwerk', 8.4),
                'lage': ('lagezentrum', 4.6), 'turm': ('geschuetzturm', 4.0, {'turm': ['turret'], 'rohr': ['barrel_pitch'], 'rueck': [], 'dreh': {'barrel_spin': 'z'}, 'feld': []}),
                'mast': ('stoermast', 2.9), 'schwarmhof': ('drohnenhof', 9.4), 'flugplatz': ('hangar', 10.4)},
}
SOLDATEN = {
    'halmark': {'schuetzen': ('gebirgsjaeger', 0, ['idle', 'fire', 'run', 'death']), 'scharf': ('scharfschuetze', 0, ['idle', 'fire', 'run', 'death', 'prone_down', 'prone', 'prone_fire'])},
    'varnholt': {'brand': ('brandtrupp', 0, ['idle', 'fire', 'run', 'death']), 'elite': ('steiger', 0, ['idle', 'fire', 'run', 'death'])},
    'thalvor': {'schuetzen': ('werkschutz', 0, ['idle', 'fire', 'run', 'death']), 'soeldner': ('soeldner', 0, ['idle', 'fire', 'run', 'death'])},
}
