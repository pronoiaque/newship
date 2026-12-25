import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { PBRBaseMaterial } from '@babylonjs/core/Materials/PBR/pbrBaseMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';

type Initialisation = (() => Promise<void>) | undefined;
interface OptionsEffet {
  attributes?: string[];
  extraInitializationsAsync?: Initialisation;
}

/** Ce que l'on demande à Babylon en ce moment : un objet jamais dessiné peut attendre, les autres non. */
let nouvelObjet = false;

/**
 * Un shader préparé par image. Babylon assemble le texte de chaque shader sur le fil principal (environ
 * 80 ms sur une HD 520) : à l'arrivée au village, vingt-huit d'un coup figeaient le jeu 2,5 s. Un objet
 * jamais dessiné attend donc son tour.
 *
 * Un objet déjà visible n'attend jamais : pendant l'attente, Babylon le dessine avec son ancien shader.
 * Si l'ordre des lumières vient de changer, leurs données n'ont plus la taille attendue, et WebGPU
 * refuse l'image entière (écran noir).
 */
export class FileShaders {
  /** Tours en attente, par effet, dans l'ordre des demandes. */
  private readonly attente = new Map<object, () => void>();
  /** Faux au chargement : la première image, sous l'écran-titre, prend tout d'un coup. */
  actif = false;

  get enAttente(): number {
    return this.attente.size;
  }

  /**
   * Crée un effet par `creer`, à qui l'on donne l'initialisation à attendre ; `null` : aucun changement.
   * Un effet déjà en file passe devant si un objet visible le réclame.
   */
  demander<T extends object>(
    peutAttendre: boolean,
    origine: Initialisation,
    creer: (init: Initialisation | null) => T,
  ): T {
    if (!this.actif || !peutAttendre) {
      const e = creer(null);
      this.liberer(e);
      return e;
    }
    let donner: () => void = () => {};
    let demande = false;
    const tour = new Promise<void>((r) => (donner = r));
    const e = creer(async () => {
      demande = true;
      await Promise.all([origine?.(), tour]);
    });
    // Un effet déjà connu du moteur ne redemande rien.
    if (demande) this.attente.set(e, donner);
    return e;
  }

  private liberer(e: object): void {
    this.attente.get(e)?.();
    this.attente.delete(e);
  }

  /** Une fois par image : au suivant. */
  avancer(): void {
    for (const e of this.attente.keys()) return this.liberer(e);
  }
}

/** Note, pendant qu'un matériau se prépare, si l'objet a déjà un shader. */
function reconnaitreNouveaux(proto: {
  isReadyForSubMesh: (m: never, s: SubMesh, i?: boolean) => boolean;
}): void {
  const pret = proto.isReadyForSubMesh as (...a: unknown[]) => boolean;
  proto.isReadyForSubMesh = function (this: unknown, ...a: unknown[]): boolean {
    nouvelObjet = !(a[1] as SubMesh).effect;
    try {
      return pret.apply(this, a);
    } finally {
      nouvelObjet = false;
    }
  } as typeof proto.isReadyForSubMesh;
}

/** Branche la file sur le moteur (WebGPU comme WebGL2). À appeler une fois. */
export function etalerShaders(engine: AbstractEngine): FileShaders {
  const file = new FileShaders();
  reconnaitreNouveaux(StandardMaterial.prototype);
  reconnaitreNouveaux(PBRBaseMaterial.prototype);
  const creer = engine.createEffect.bind(engine) as (...a: unknown[]) => object;
  const enveloppe = (...a: unknown[]): object => {
    const o = a[1] as OptionsEffet | undefined;
    const attend = nouvelObjet && o?.attributes !== undefined;
    return file.demander(attend, o?.extraInitializationsAsync, (init) => {
      if (init) a[1] = { ...o, extraInitializationsAsync: init };
      return creer(...a);
    });
  };
  engine.createEffect = enveloppe as unknown as typeof engine.createEffect;
  engine.onBeginFrameObservable.add(() => file.avancer());
  return file;
}
