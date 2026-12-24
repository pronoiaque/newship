# NewShip — Tables musicales & paramètres de synthèse (Zero-Asset / Web Audio)

> Référence technique complémentaire à `docs/MUSIQUE-PROCEDURALE.md`.
> Toutes les valeurs sont pensées pour une synthèse temps réel en **Web Audio API** sans fichier audio externe.

---

## 1. Grille harmonique & fréquences (en Hz)

Centre tonal : **Ré (D)** — métrique **`6/8`** — tempérament égal `A4 = 440 Hz`.

### A. Les 3 accords fondateurs

| Rôle narratif | Accord | Mesure (cycle 3) | Notes (du grave à l'aigu) | Fréquences (Hz) |
| :--- | :--- | :--- | :--- | :--- |
| **I — Ancrage (Claie)** | `Dmaj9` | Mesure 1 | `D2, A2, D3, F#3, C#4, E4` | `73.42, 110.00, 146.83, 185.00, 277.18, 329.63` |
| **II — Dérive (Trajectoire)** | `Bm7` *(pivot A)* | Mesure 2 | `B1, F#2, B2, D3, A3, C#4` | `61.74, 92.50, 123.47, 146.83, 220.00, 277.18` |
| **II — Dérive (alt. lumineuse)** | `Gmaj7` *(pivot B)* | Mesure 2 | `G1, D2, G2, B2, F#3, A3` | `49.00, 73.42, 98.00, 123.47, 185.00, 220.00` |
| **III — Écho (Seuil)** | `A6sus4 -> A` | Mesure 3 | `A1, E2, A2, D3, F#3, E4` *(puis `C#4`)* | `55.00, 82.41, 110.00, 146.83, 185.00, 329.63` *(puis `277.18`)* |

### B. Échelle mélodique mère (D majeur pentatonique enrichi / sans tierce appuyée)

| Degré | Note | Fréquence octave 3 (Hz) | Fréquence octave 4 (Hz) | Fréquence octave 5 (Hz) | Poids de tirage par défaut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `1` | `D` | `146.83` | `293.66` | `587.33` | `1.00` (repos) |
| `2` | `E` | `164.81` | `329.63` | `659.25` | `0.85` (suspension) |
| `3` | `F#` | `185.00` | `369.99` | `739.99` | `0.40` (retenue) |
| `5` | `A` | `220.00` | `440.00` | `880.00` | `0.95` (pilier) |
| `6` | `B` | `246.94` | `493.88` | `987.77` | `0.70` (élan) |
| `7` | `C#` | `277.18` | `554.37` | `1108.73` | `0.55` (nostalgie) |

---

## 2. Motifs rythmiques sur grille `6/8` (6 croches par mesure)

Index des pas : `0` (temps fort 1), `1`, `2`, `3` (temps fort 2), `4`, `5`.
Valeurs : degré de l'échelle (`1..7`), `.` = silence, `~` = tenue de la note précédente.

| Contexte | Mesure 1 (I : `Dmaj9`) | Mesure 2 (II : `Bm7`/`Gmaj7`) | Mesure 3 (III : `A6sus4->A`) | BPM (à la noire pointée) |
| :--- | :--- | :--- | :--- | :--- |
| **Mélodie mère (Village)** | `1 . 5 6 ~ .` | `5 . 2 1 ~ .` | `2 . 5 7 5 .` | `52 BPM` (156 croches/min) |
| **Nacelle (Décollage / root)** | `1 1 . 5 1 .` | `1 . 5 1 5 .` | `5 5 . 7 5 .` | `64 -> 88 BPM` (lié à `thrust`) |
| **Jetpack (Espace)** | `1 ~ ~ . ~ 5` | `. ~ 2 ~ ~ .` | `~ . 5 ~ ~ .` | `46 BPM` |
| **Grottes (Cavités)** | `1 ~ . . 5 ~` | `. . 2 ~ . .` | `7 ~ . . 1 ~` | `38 BPM` |
| **Transition / Indice** | `1 5 2 ~ . .` | — | — | `60 BPM` (one-shot) |
| **Fin de boucle / Mort** | — | — | `5 ~ ~ 2 ~ .` *(fade out)* | `42 BPM` |

---

## 3. Probabilités d'ornementation & humanisation

| Paramètre | `village` | `nacelle` | `jetpack` | `grotte` |
| :--- | :--- | :--- | :--- | :--- |
| **Prob. note jouée (`playProb`)** | `0.90` | `0.85` | `0.45` | `0.35` |
| **Prob. octave supérieure (`octUpProb`)** | `0.15` | `0.05` | `0.35` | `0.05` |
| **Prob. octave inférieure (`octDownProb`)** | `0.10` | `0.30` | `0.10` | `0.45` |
| **Prob. note de passage (`graceProb`)** | `0.20` | `0.10` | `0.08` | `0.05` |
| **Prob. rétrograde mesure (`reverseProb`)** | `0.00` | `0.00` | `0.15` | `0.35` |
| **Jitter timing (ms)** | `±14` | `±6` | `±24` | `±32` |
| **Plage vélocité (`0..1`)** | `0.45–0.85` | `0.60–0.95` | `0.25–0.65` | `0.20–0.55` |

---

## 4. Paramètres de synthèse par voix (Web Audio API)

### A. Voix `motif` (corde pincée / résonateur bois)
* **Oscillateur** : `triangle` (corps) + `sine` à `+1 octave` (`gain: 0.18`).
* **Filtre** : `BiquadFilterNode` (`lowpass`), `Q = 1.2` à `2.5`.
  * `cutoffBase` : `900 Hz` (`grotte`), `1600 Hz` (`village`), `2200 Hz` (`jetpack`), `1400 Hz -> 3200 Hz` (`nacelle` selon `thrust`).
* **Enveloppe ADSR** : `attack = 0.008–0.03s`, `decay = 0.25–0.8s`, `sustain = 0.15`, `release = 0.4–1.8s`.

### B. Voix `drone` (pad harmonique)
* **Oscillateurs** : 3 `sawtooth`/`triangle` désaccordés (`-7`, `0`, `+7` cents).
* **Filtre** : `lowpass`, `Q = 0.8`, `cutoff` modulé par LFO `0.06–0.15 Hz` (`depth: ±120 Hz`).
* **Enveloppe** : `attack = 2.0–4.0s`, `release = 3.0–6.0s`.

### C. Voix `sub` (assise grave)
* **Oscillateur** : `sine` à l'octave `1` ou `2` (fondamentale de l'accord).
* **Gain max** : `0.12` (`village`), `0.22` (`grotte`), `0.26` (`nacelle`).

### D. Voix `texture` (gouttes, tôle, vannerie)
* **Source** : bruit rose/brun filtré en `bandpass` (`Q = 4–12`), impulsions courtes (`15–90 ms`).
* **Panoramique** : `StereoPannerNode` aléatoire entre `-0.8` et `+0.8` par impulsion.

---

## 5. Table de biais par monde (`worldId` — `docs/mondes/*.md`)

Permet de garder la même mélodie mère tout en donnant une couleur unique à chaque astre de **NewShip**.

| `worldId` | Décalage tonal (demi-tons) | Pivot II préféré | Cutoff bias (Hz) | Reverb wet | Densité (`×`) | Signature timbre |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `bourre` | `-2` (Do) | `Gmaj7` | `-350` | `0.35` | `0.85` | Feutré, mat, peu d'aigus |
| `carene` | `0` (Ré) | `Bm7` | `-100` | `0.40` | `1.00` | Bois creux, résonance médium |
| `cendre` | `-3` (Si) | `Bm7` | `-500` | `0.55` | `0.65` | Souffle sec, graves présents |
| `diapason` | `+2` (Mi) | `Gmaj7` | `+550` | `0.65` | `1.10` | Harmoniques pures, cloche |
| `frimas` | `+3` (Fa) | `Gmaj7` | `+400` | `0.60` | `0.75` | Cristallin, attaque fine |
| `graine` | `0` (Ré) | `Gmaj7` | `+100` | `0.30` | `1.15` | Organique, pincé vif |
| `lisiere` | `-1` (Do#) | `Bm7` | `+50` | `0.50` | `0.80` | Suspendu, délai large |
| `ombrelle` | `+1` (Ré#) | `Gmaj7` | `-150` | `0.45` | `0.90` | Doux, enveloppé |
| `ourlet` | `-2` (Do) | `Bm7` | `-50` | `0.45` | `0.95` | Équilibré, léger vibrato |
| `reflux` | `-4` (Sib) | `Bm7` | `-300` | `0.58` | `0.70` | Vagues lentes, sub accru |
| `soufflet` | `0` (Ré) | `Gmaj7` | `+200` | `0.32` | `1.20` | Pulses d'air, FM légère |

---

## 6. Matrice de mixage & ducking (bus `musicBus`)

| Bus / Effet | `village` | `nacelle` | `jetpack` | `grotte` |
| :--- | :--- | :--- | :--- | :--- |
| **`musicBus` gain cible** | `0.75` | `0.65` | `0.60` | `0.70` |
| **Delay temps (croche pointée / double)** | `3/8` | `1/4` | `3/4` | `3/8` |
| **Delay feedback** | `0.28` | `0.18` | `0.42` | `0.50` |
| **Delay LPF (Hz)** | `2400` | `1800` | `3000` | `1200` |
| **Reverb wet** | `0.30` | `0.20` | `0.55` | `0.70` |
| **Ducking sous SFX/voix (dB)** | `-4 dB` | `-6 dB` | `-5 dB` | `-3 dB` |
| **Crossfade transition (s)** | `2.5 s` | `1.2 s` | `3.0 s` | `3.5 s` |

---

## 7. Pseudo-code de mapping rapide (`worldId` + `seed`)

```ts
// Conversion simple : demi-tons -> multiplicateur de fréquence
export const semitoneRatio = (st: number): number => Math.pow(2, st / 12);

// PRNG déterministe (Mulberry32) pour variations stables par boucle
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```