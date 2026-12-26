import type { Action, Entrees } from './entrees';

/** Filtre le déplacement du manche virtuel (zone morte et normalisation dans [−1, 1]). */
export function filtrerMancheTactile(
  dx: number,
  dy: number,
  rayon: number,
  zoneMorte: number,
): { x: number; y: number } {
  const nx = Math.max(-1, Math.min(1, dx / rayon));
  const ny = Math.max(-1, Math.min(1, -dy / rayon));
  const norme = Math.hypot(nx, ny);
  if (norme <= zoneMorte || zoneMorte >= 1) return { x: 0, y: 0 };
  const s = Math.min(1, (norme - zoneMorte) / (1 - zoneMorte)) / norme;
  return { x: nx * s, y: ny * s };
}

/**
 * Commandes tactiles (mobile, tablette) : manche virtuel à gauche ou à droite (déplacement / poussée),
 * glisser de l'autre côté (regard / attitude), boutons d'action. Activé seulement sur pointeur grossier.
 */
export function installerTactile(parent: HTMLElement, e: Entrees): void {
  if (!matchMedia('(pointer: coarse)').matches) return;
  const zone = document.createElement('div');
  zone.className = 'ns-tactile';
  e.peripherique = 'tactile';
  zone.innerHTML = `<div class="ns-manche"><i></i></div>
    <div class="ns-boutons-t">
      <button data-a="interagir">F</button><button data-a="sauter">⤒</button>
      <button data-a="carte">🗺</button><button data-a="journal">📖</button>
      <button data-a="cornet">📡</button><button data-a="bracelet">⌚</button>
      <button data-a="menu">☰</button>
      <button class="ns-siege" data-a="vue">👁</button>
      <button class="ns-siege" data-a="verrou">◇</button><button class="ns-siege" data-a="rejoindre">➤</button>
    </div>`;
  parent.appendChild(zone);
  const manche = zone.querySelector<HTMLElement>('.ns-manche')!;
  const bouton = manche.querySelector('i')!;
  let idManche: number | null = null;
  let idRegard: number | null = null;
  let ox = 0;
  let oy = 0;
  let rx = 0;
  let ry = 0;
  window.addEventListener(
    'touchstart',
    (ev) => {
      for (const t of Array.from(ev.changedTouches)) {
        if ((t.target as HTMLElement).closest('button')) continue;
        const coteManche =
          e.reglages.tactile.mancheCote === 'droite'
            ? t.clientX > innerWidth * 0.55
            : t.clientX < innerWidth * 0.45;
        if (coteManche && idManche === null) {
          idManche = t.identifier;
          ox = t.clientX;
          oy = t.clientY;
          const demi = 60 * e.reglages.tactile.tailleBoutons;
          manche.style.left = `${ox - demi}px`;
          manche.style.top = `${oy - demi}px`;
          manche.style.right = 'auto';
          manche.style.bottom = 'auto';
          manche.classList.add('actif');
        } else if (idRegard === null) {
          idRegard = t.identifier;
          rx = t.clientX;
          ry = t.clientY;
        }
      }
    },
    { passive: true },
  );
  window.addEventListener(
    'touchmove',
    (ev) => {
      for (const t of Array.from(ev.changedTouches)) {
        if (t.identifier === idManche) {
          const rayon = 50 * e.reglages.tactile.tailleBoutons;
          const dx = Math.max(-rayon, Math.min(rayon, t.clientX - ox));
          const dy = Math.max(-rayon, Math.min(rayon, t.clientY - oy));
          const f = filtrerMancheTactile(dx, dy, rayon, e.reglages.tactile.zoneMorte);
          e.tactile.x = f.x;
          e.tactile.y = f.y;
          bouton.style.transform = `translate(${dx}px, ${dy}px)`;
        } else if (t.identifier === idRegard) {
          e.tactile.rx += (t.clientX - rx) * 0.005;
          e.tactile.ry += (t.clientY - ry) * 0.005;
          rx = t.clientX;
          ry = t.clientY;
        }
      }
    },
    { passive: true },
  );
  const fin = (ev: TouchEvent) => {
    for (const t of Array.from(ev.changedTouches)) {
      if (t.identifier === idManche) {
        idManche = null;
        e.tactile.x = 0;
        e.tactile.y = 0;
        bouton.style.transform = '';
        manche.classList.remove('actif');
      } else if (t.identifier === idRegard) idRegard = null;
    }
  };
  window.addEventListener('touchend', fin);
  window.addEventListener('touchcancel', fin);
  /** Applique le niveau choisi et les réglages tactiles (côté, taille, opacité). */
  const appliquer = (): void => {
    const rt = e.reglages.tactile;
    zone.classList.toggle('ns-tactile-droite', rt.mancheCote === 'droite');
    zone.style.setProperty('--ns-t-echelle', String(rt.tailleBoutons));
    zone.style.setProperty('--ns-t-opacite', String(rt.opacite));
    manche.style.left = '';
    manche.style.top = '';
    manche.style.right = '';
    manche.style.bottom = '';
    zone.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach((b) => {
      b.hidden = !e.permise(b.dataset.a as Action);
    });
  };
  appliquer();
  e.surReglage = appliquer;
  zone.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach((b) => {
    const a = b.dataset.a as Action;
    b.addEventListener('touchstart', (ev) => {
      ev.preventDefault();
      e.appuyer(a);
      e.actionsTactiles.add(a);
      if (a === 'sauter') e.tactile.monter = true;
    });
    const relacher = (): void => {
      e.actionsTactiles.delete(a);
      if (a === 'sauter') e.tactile.monter = false;
    };
    b.addEventListener('touchend', relacher);
    b.addEventListener('touchcancel', relacher);
  });
}
