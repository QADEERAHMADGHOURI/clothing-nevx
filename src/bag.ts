import { ALLOWED_SHOP_HOST, NATIVE_CATALOG, type NativeCatalog } from './catalog';
import {
  addItemsToBag,
  BAG_STORAGE_KEY,
  buildVariantIndex,
  computeBagCount,
  computeBagSubtotal,
  formatMoneyUSD,
  formatShortlistText,
  sanitizeBagEntries,
  validateCatalog,
  type BagEntry,
  type ResolvedBagItem,
} from './runway-logic';

export interface StylingBagController {
  add(items: Array<{ id: number; quantity: number }>): Promise<void>;
  toast(message: string): void;
  getCount(): number;
  render(): void;
}

function loadEntries(): BagEntry[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeBagEntries(JSON.parse(raw));
  } catch {
    return [];
  }
}

function saveEntries(entries: BagEntry[]): void {
  try {
    window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota/access errors
  }
}

function isAllowedShopUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname === ALLOWED_SHOP_HOST;
  } catch {
    return false;
  }
}

export function initStylingBag(): StylingBagController {
  let entries: BagEntry[] = loadEntries();
  let catalogPromise: Promise<NativeCatalog> | null = null;
  let toastTimer: number | null = null;

  const dialog = document.getElementById('bag-dialog') as HTMLDialogElement | null;
  const openBtn = document.getElementById('open-bag') as HTMLButtonElement | null;
  const closeBtn = document.getElementById('close-bag') as HTMLButtonElement | null;
  const itemsEl = document.getElementById('bag-items') as HTMLElement | null;
  const totalEl = document.getElementById('bag-total') as HTMLElement | null;
  const exportBtn = document.getElementById('export-bag') as HTMLButtonElement | null;
  const statusEl = document.getElementById('bag-status') as HTMLElement | null;

  const getCatalog = (): Promise<NativeCatalog> => {
    if (!catalogPromise) {
      catalogPromise = Promise.resolve()
        .then(() => validateCatalog(NATIVE_CATALOG))
        .catch((err) => {
          catalogPromise = null;
          if (err instanceof Error && err.message === 'The product list is unavailable.') {
            throw err;
          }
          throw new Error('The product list could not load.');
        });
    }
    return catalogPromise;
  };

  const updateCounters = (): void => {
    const count = String(computeBagCount(entries));
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = count;
    });
  };

  const toast = (message: string): void => {
    if (!statusEl) return;
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    statusEl.textContent = message;
    statusEl.classList.add('is-on');
    toastTimer = window.setTimeout(() => {
      statusEl.classList.remove('is-on');
      toastTimer = null;
    }, 2500);
  };

  const resolveEntries = async (): Promise<ResolvedBagItem[]> => {
    const catalog = await getCatalog();
    const index = buildVariantIndex(catalog);
    const out: ResolvedBagItem[] = [];
    for (const entry of entries) {
      const match = index.get(entry.id);
      if (!match) continue;
      if (!isAllowedShopUrl(match.item.url)) {
        throw new Error('The product list is unavailable.');
      }
      out.push({
        entry,
        item: match.item,
        variant: match.variant,
        size: match.variant.o[0] ?? '',
      });
    }
    return out;
  };

  const render = async (): Promise<void> => {
    updateCounters();
    if (!itemsEl || !totalEl || !exportBtn) return;

    if (entries.length === 0) {
      itemsEl.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'bag-note';
      empty.textContent = 'Your styling bag is empty. Choose a size beside a piece to save it.';
      itemsEl.appendChild(empty);
      totalEl.textContent = '';
      exportBtn.disabled = true;
      return;
    }

    let resolved: ResolvedBagItem[];
    try {
      resolved = await resolveEntries();
    } catch (err) {
      itemsEl.textContent = '';
      const msg = document.createElement('p');
      msg.className = 'bag-note';
      msg.textContent = err instanceof Error ? err.message : 'The product list is unavailable.';
      itemsEl.appendChild(msg);
      totalEl.textContent = '';
      exportBtn.disabled = true;
      return;
    }

    if (resolved.length === 0) {
      entries = [];
      saveEntries(entries);
      updateCounters();
      itemsEl.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'bag-note';
      empty.textContent = 'Your styling bag is empty. Choose a size beside a piece to save it.';
      itemsEl.appendChild(empty);
      totalEl.textContent = '';
      exportBtn.disabled = true;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const r of resolved) {
      const row = document.createElement('div');
      row.className = 'bag-row';

      const img = document.createElement('img');
      img.src = r.item.image;
      img.alt = r.item.name;
      img.width = 60;
      img.height = 80;
      img.loading = 'lazy';
      img.decoding = 'async';

      const details = document.createElement('div');
      details.className = 'bag-row-details';

      const title = document.createElement('h3');
      title.textContent = r.item.name;

      const meta = document.createElement('p');
      meta.textContent = `Size ${r.size} · Quantity ${r.entry.quantity} · ${formatMoneyUSD(r.item.price)}`;

      const link = document.createElement('a');
      link.href = r.item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'View original piece ↗';

      details.append(title, meta, link);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'bag-remove';
      removeBtn.setAttribute('aria-label', `Remove ${r.item.name}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        entries = entries.filter((e) => e.id !== r.entry.id);
        saveEntries(entries);
        void render();
      });

      row.append(img, details, removeBtn);
      frag.appendChild(row);
    }

    itemsEl.textContent = '';
    itemsEl.appendChild(frag);
    totalEl.textContent = `Reference subtotal ${formatMoneyUSD(computeBagSubtotal(resolved))}`;
    exportBtn.disabled = false;
  };

  const add = async (toAdd: Array<{ id: number; quantity: number }>): Promise<void> => {
    const catalog = await getCatalog();
    const index = buildVariantIndex(catalog);
    entries = addItemsToBag(entries, toAdd, index);
    saveEntries(entries);
    await render();
    const totalAdded = toAdd.length;
    toast(
      totalAdded > 1
        ? 'Look saved to your styling bag'
        : 'Piece saved to your styling bag'
    );
  };

  openBtn?.addEventListener('click', () => {
    void render().then(() => {
      if (dialog && typeof dialog.showModal === 'function' && !dialog.open) {
        dialog.showModal();
      }
    });
  });

  closeBtn?.addEventListener('click', () => {
    dialog?.close();
  });

  dialog?.addEventListener('click', (event) => {
    const rect = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!inside) {
      dialog.close();
    }
  });

  exportBtn?.addEventListener('click', () => {
    void resolveEntries().then((resolved) => {
      if (resolved.length === 0) return;
      const content = formatShortlistText(resolved);
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'runway-outfit-shortlist.txt';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });

  updateCounters();

  return {
    add,
    toast,
    getCount: () => computeBagCount(entries),
    render: () => {
      void render();
    },
  };
}
