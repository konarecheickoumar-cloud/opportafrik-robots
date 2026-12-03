"""Voix off des vidéos automatiques : Piper « fr_FR-siwis-medium », vitesse 1,0.

C'est la voix de la vidéo « Flash info : 3 395 offres » (30/11/2026), que le
propriétaire a choisie le 02/12/2026 comme voix de TOUTES les vidéos : la plus
claire et la plus compréhensible (gratuite, sans compte : pip piper-tts).
Écrire « Opportafrique » (et non « Opportafrik ») pour la bonne prononciation.

Usage : python3 src/voix.py <dossier_modele> <textes.json> <dossier_sortie>
<dossier_modele> contient fr_FR-siwis-medium.onnx + .onnx.json (archive
vits-piper-fr_FR-siwis-medium des « releases » k2-fsa/sherpa-onnx).
Écrit 0.wav, 1.wav… (un par écran) et affiche leurs durées en JSON.
"""
import json
import sys
import wave

from piper import PiperVoice, SynthesisConfig

modele, textes, sortie = sys.argv[1], sys.argv[2], sys.argv[3]
voix = PiperVoice.load(f"{modele}/fr_FR-siwis-medium.onnx")
reglage = SynthesisConfig(length_scale=1.0)
durees = []
for i, t in enumerate(json.load(open(textes, encoding="utf-8"))):
    with wave.open(f"{sortie}/{i}.wav", "wb") as w:
        voix.synthesize_wav(t, w, syn_config=reglage)
    with wave.open(f"{sortie}/{i}.wav", "rb") as w:
        durees.append(round(w.getnframes() / w.getframerate(), 2))
print(json.dumps(durees))
