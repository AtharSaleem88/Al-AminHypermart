import { isProductAvailable } from '../data/catalog';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CustomerApiService } from './customer-api.service';

export interface CartItem {
  id: string;
  name: string;
  category: string;
  unitPrice: number;
  quantity: number;
  image: string;
  rating?: number;
  reviewsCount?: number;
}

export interface AddCartItemInput {
  id?: string | number;
  name: string;
  category?: string;
  price?: string | number;
  image?: string;
  rating?: number;
  reviewsCount?: number;
}

export interface CartToast {
  title: string;
  image: string;
  unitPrice: number;
}

const STORAGE_KEY = 'al_amin_cart_v1';

@Injectable({
  providedIn: 'root',
})
export class CartService {
  readonly MINIMUM_ORDER_RS = 3000;

  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly api = inject(CustomerApiService);
  private imageRequest?:Promise<void>;
  private imageKey='';
  private imageUpdatedAt=0;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly _items = signal<CartItem[]>(this.loadInitialItems());
  readonly items = this._items.asReadonly();

  readonly isDrawerOpen = signal<boolean>(false);
  readonly checkoutInProgress = signal(false);
  private mobileBasketOpener?:()=>void;
  setMobileBasketOpener(opener:(()=>void)|undefined):void {this.mobileBasketOpener=opener;}
  beginCheckout():boolean {
    if(this.checkoutInProgress())return false;
    this.checkoutInProgress.set(true);this.dismissToast();this.closeDrawer();return true;
  }
  endCheckout():void {this.closeDrawer();this.checkoutInProgress.set(false);}
  readonly toast = signal<CartToast | null>(null);

  readonly itemCount = computed(() =>
    this._items().reduce((total, item) => total + item.quantity, 0)
  );

  readonly subtotal = computed(() =>
    this._items().reduce((total, item) => total + item.unitPrice * item.quantity, 0)
  );

  readonly remainingAmount = computed(() =>
    Math.max(0, this.MINIMUM_ORDER_RS - this.subtotal())
  );

  readonly progressPercent = computed(() => {
    const pct = (this.subtotal() / this.MINIMUM_ORDER_RS) * 100;
    return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
  });

  readonly unavailableItems = computed(() => this._items().filter(item => !isProductAvailable(item.id, item.name)));
  readonly isMinimumMet = computed(() => this.subtotal() >= this.MINIMUM_ORDER_RS);

  addItem(input: AddCartItemInput, quantity: number = 1): void {
    if (!isProductAvailable(input.id, input.name)) return;
    const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
    const unitPrice = this.parsePriceToRs(input.price);
    if (!unitPrice) return;
    const id = this.resolveItemId(input.id, input.name);
    const image = input.image || 'assets/images/logo/brand-smile-clean.svg';

    this._items.update((current) => {
      const existingIndex = current.findIndex((item) => item.id === id);
      if (existingIndex > -1) {
        return current.map((item, idx) =>
          idx === existingIndex
            ? { ...item, name: input.name, unitPrice, image, quantity: item.quantity + safeQty }
            : item
        );
      }

      return [
        ...current,
        {
          id,
          name: input.name,
          category: input.category || 'Al-Amin Fresh',
          unitPrice,
          quantity: safeQty,
          image,
          rating: input.rating,
          reviewsCount: input.reviewsCount,
        },
      ];
    });

    this.persistItems();
    this.showToast({
      title: input.name,
      image,
      unitPrice,
    });
  }

  increaseQuantity(id: string): void {
    const currentItem = this._items().find(item => item.id === id);
    if (currentItem && !isProductAvailable(id, currentItem.name)) return;
    this._items.update((current) =>
      current.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity + 1 } : item
      )
    );
    this.persistItems();
    const item = this._items().find((entry) => entry.id === id);
    if (item) {
      this.showToast({ title: item.name, image: item.image, unitPrice: item.unitPrice });
    }
  }

  decreaseQuantity(id: string): void {
    this._items.update((current) => {
      const target = current.find((item) => item.id === id);
      if (!target) {
        return current;
      }
      if (target.quantity <= 1) {
        return current.filter((item) => item.id !== id);
      }
      return current.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity - 1 } : item
      );
    });
    this.persistItems();
  }

  updateQuantity(id: string, quantity: number): void {
    const parsed = Math.floor(Number(quantity));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      this.removeItem(id);
      return;
    }

    this._items.update((current) =>
      current.map((item) =>
        item.id === id ? { ...item, quantity: parsed } : item
      )
    );
    this.persistItems();
  }

  removeItem(id: string): void {
    this._items.update((current) => current.filter((item) => item.id !== id));
    this.persistItems();
  }

  clearCart(): void {
    this._items.set([]);
    this.dismissToast();
    this.persistItems();
  }

  resetCart(): void {
    this._items.set([]);
    this.persistItems();
  }

  openDrawer(): void {
    if(this.checkoutInProgress())return;
    if(this.isBrowser&&this.mobileBasketOpener&&window.matchMedia('(max-width:991px)').matches){this.closeDrawer();this.mobileBasketOpener();return;}
    void this.refreshImages();
    this.isDrawerOpen.set(true);
    if (this.isBrowser) {
      document.body.classList.add('overflow-hidden');
    }
  }

  refreshImages():Promise<void>{
    if(!this.isBrowser)return Promise.resolve();
    if(this.imageRequest)return this.imageRequest;
    const ids=this.items().map(i=>i.id).filter(id=>/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)).slice(0,100);
    const key=[...ids].sort().join(',');
    if(!ids.length || (key===this.imageKey && Date.now()-this.imageUpdatedAt<60000))return Promise.resolve();
    this.imageRequest=this.api.request<Record<string,string>>('ProductImages',{ids},undefined,'POST','Storefront').then(urls=>{
      this._items.update(items=>items.map(item=>urls[item.id]?{...item,image:urls[item.id]}:item));
      this.imageKey=key;this.imageUpdatedAt=Date.now();this.persistItems();
    }).catch(()=>{/* Keep saved images and the basket usable when offline. */}).finally(()=>this.imageRequest=undefined);
    return this.imageRequest;
  }

  closeDrawer(): void {
    this.isDrawerOpen.set(false);
    if (this.isBrowser) {
      document.body.classList.remove('overflow-hidden');
    }
  }

  dismissToast(): void {
    this.toast.set(null);
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  parsePriceToRs(value:string|number|undefined):number {
    const price=typeof value==='number'?value:Number(String(value??'').replace(/,/g,'').match(/\d+(?:\.\d+)?/)?.[0]??0);
    return Number.isFinite(price)&&price>0?price:0;
  }
  formatRs(amount: number): string {
    return `Rs. ${Math.round(amount).toLocaleString('en-US')}`;
  }

  getItemQuantity(id?: string | number, name: string = ''): number {
    const resolvedId = this.resolveItemId(id, name);
    if (!resolvedId) {
      return 0;
    }
    return this._items().find((item) => item.id === resolvedId)?.quantity ?? 0;
  }

  resolveItemId(id: string | number | undefined, name: string): string {
    if (id !== undefined && id !== null && String(id).trim() !== '') {
      return String(id).trim();
    }
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  private showToast(toast: CartToast): void {
    this.toast.set(toast);
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    if (this.isBrowser) {
      this.toastTimer = setTimeout(() => {
        this.toast.set(null);
        this.toastTimer = null;
      }, 4000);
    }
  }

  private loadInitialItems(): CartItem[] {
    if (!this.isBrowser) {
      return [];
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed
        .filter(
          (entry) =>
            entry &&
            typeof entry.id === 'string' && /^[a-f0-9-]{36}$/i.test(entry.id) &&
            typeof entry.name === 'string' &&
            Number.isFinite(Number(entry.unitPrice)) &&
            Number(entry.quantity) > 0
        )
        .map((entry) => ({
          id: entry.id,
          name: entry.name,
          category: typeof entry.category === 'string' ? entry.category : 'Al-Amin Fresh',
          unitPrice: Number(entry.unitPrice),
          quantity: Math.max(1, Math.floor(Number(entry.quantity))),
          image:
            typeof entry.image === 'string' && entry.image
              ? entry.image
              : 'assets/images/thumbs/product-img1.png',
          rating: typeof entry.rating === 'number' ? entry.rating : undefined,
          reviewsCount: typeof entry.reviewsCount === 'number' ? entry.reviewsCount : undefined,
        }));
    } catch {
      return [];
    }
  }

  private persistItems(): void {
    if (!this.isBrowser) {
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this._items()));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }
}
