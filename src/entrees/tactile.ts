import type { Action, Entrees } from './entrees';

/**
 * Commandes tactiles (mobile, tablette) : manche virtuel à gauche (déplacement / poussée),
 * glisser à droite (regard / attitude), boutons d'action. Activé seulement sur pointeur grossier.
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
        if (t.clientX < innerWidth * 0.45 && idManche === null) {
          idManche = t.identifier;
          ox = t.clientX;
          oy = t.clientY;
          manche.style.left = `${ox - 60}px`;
          manche.style.top = `${oy - 60}px`;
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
          const dx = Math.max(-50, Math.min(50, t.clientX - ox));
          const dy = Math.max(-50, Math.min(50, t.clientY - oy));
          e.tactile.x = dx / 50;
          e.tactile.y = -dy / 50;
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
  /** Seuls les boutons du niveau choisi sont là. */
  const trier = (): void =>
    zone.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach((b) => {
      b.hidden = !e.permise(b.dataset.a as Action);
    });
  trier();
  e.surReglage = trier;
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
