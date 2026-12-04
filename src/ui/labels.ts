import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';

/** Étiquettes DOM des corps, projetées à l'écran à chaque frame. Basculées par L. */
export class Labels {
  private readonly couche: HTMLElement;
  private readonly items = new Map<string, HTMLElement>();
  visible = true;
  private readonly tmp = new Vector3();

  constructor(
    parent: HTMLElement,
    noms: ReadonlyMap<string, string>,
    private readonly principaux: ReadonlySet<string>,
  ) {
    this.couche = document.createElement('div');
    this.couche.id = 'labels';
    parent.appendChild(this.couche);
    for (const [id, nom] of noms) {
      const el = document.createElement('span');
      el.className = 'label';
      el.textContent = nom;
      this.couche.appendChild(el);
      this.items.set(id, el);
    }
  }

  basculer(): void {
    this.visible = !this.visible;
    this.couche.style.display = this.visible ? '' : 'none';
  }

  /** Affiche les corps principaux, plus les enfants de la cible (ses lunes). */
  update(
    scene: Scene,
    camera: Camera,
    meshes: ReadonlyMap<string, AbstractMesh>,
    cible: string,
    enfantsCible: ReadonlySet<string>,
  ): void {
    if (!this.visible) return;
    const engine = scene.getEngine();
    const w = engine.getRenderWidth();
    const h = engine.getRenderHeight();
    const vue = camera.viewport.toGlobal(w, h);
    const transform = scene.getTransformMatrix();
    const avant = camera.getDirection(Vector3.Forward());
    const ratioX = engine.getRenderingCanvasClientRect()!.width / w;
    const ratioY = engine.getRenderingCanvasClientRect()!.height / h;
    for (const [id, el] of this.items) {
      const mesh = meshes.get(id);
      const montre = this.principaux.has(id) || enfantsCible.has(id) || id === cible;
      if (!mesh || !montre) {
        el.style.display = 'none';
        continue;
      }
      const vers = mesh.position.subtract(camera.position);
      if (Vector3.Dot(vers, avant) <= 0) {
        el.style.display = 'none';
        continue;
      }
      Vector3.ProjectToRef(mesh.position, Matrix.IdentityReadOnly, transform, vue, this.tmp);
      el.style.display = '';
      el.classList.toggle('cible', id === cible);
      el.style.transform = `translate(${(this.tmp.x * ratioX).toFixed(1)}px, ${(this.tmp.y * ratioY).toFixed(1)}px)`;
    }
  }
}
