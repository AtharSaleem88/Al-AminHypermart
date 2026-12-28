import { ProductImageDirective } from '../product-image.directive';
import { WishlistButtonComponent } from '../wishlist-button/wishlist-button.component';
import { Component, ElementRef, Input, ViewChild, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogProduct, findCatalogProduct } from '../../data/catalog';
import { CartService } from '../../services/cart.service';
import { AlternativeSelectionService } from '../../services/alternative-selection.service';
import { StorefrontService } from '../../services/storefront.service';
@Component({ selector: 'app-stock-alternatives', standalone: true, imports: [ProductImageDirective, RouterLink, WishlistButtonComponent], template: `
  <div class="stock-options" (click)="$event.stopPropagation()">
    @if (showStockLabel) { <span class="stock-label">Out of stock</span> }
    @if (selected; as product) {
      <div class="selected-alternative" [title]="product.title"><button type="button" class="selected-alternative__edit" (click)="open()" aria-haspopup="dialog" [attr.aria-label]="'Change alternative: ' + product.title">Alternative selected <i class="ph ph-arrows-left-right" aria-hidden="true"></i></button>
      <div class="alternative-quantity" [attr.aria-label]="'Quantity for ' + product.title"><button type="button" (click)="cart.decreaseQuantity(product.id)" [attr.aria-label]="'Decrease ' + product.title">−</button><span>{{ quantity(product.id) }}</span><button type="button" (click)="cart.increaseQuantity(product.id)" [attr.aria-label]="'Increase ' + product.title">+</button></div></div>
    } @else {
    <button type="button" class="alternatives-toggle" [class.has-selection]="!!selected" (click)="open()" aria-haspopup="dialog" [attr.aria-label]="selected ? 'Edit alternative: ' + selected.title + ', quantity ' + quantity(selected.id) : 'See alternatives'" [title]="selected?.title || 'See alternatives'">
      <span class="alternatives-toggle__label">{{ selected ? 'Alternative selected' : 'See alternatives' }}</span>
      @if (selected; as product) { <span class="alternatives-toggle__count">{{ quantity(product.id) }}</span> }
      @else { <i class="ph ph-arrows-left-right" aria-hidden="true"></i> }
    </button>
    }
    <dialog #alternativesDialog class="alternatives" aria-label="In-stock alternatives" (close)="expanded = false" (click)="$event.target === alternativesDialog && alternativesDialog.close()">
      <div class="sheet-content"><div class="sheet-heading"><div><h2>Fresh alternatives.</h2><p>Available picks from the same category.</p></div><button type="button" class="close-sheet" (click)="alternativesDialog.close()" aria-label="Close alternatives"><i class="ph ph-x" aria-hidden="true"></i></button></div>
      @if (expanded) { <div class="alternatives-body" [attr.aria-busy]="loading">
        @if (loading) { <div class="alternative-grid loading-grid" role="status" aria-label="Loading alternatives">@for (slot of [0,1,2]; track slot) { <article class="alternative-placeholder" aria-hidden="true"><div class="placeholder-image"></div><div class="placeholder-copy"><span></span><span></span></div><div class="placeholder-button"></div></article> }</div> }
        @else if (error) { <p role="alert">{{ error }} <button type="button" (click)="loadAlternatives()">Try again</button></p> }
        @else { <div class="alternative-grid alternatives-ready">@for (alternative of alternatives; track alternative.id) { <article style="position:relative" [class.is-selected]="selected?.id === alternative.id">@if (selected?.id === alternative.id) { <span class="alternative-selected-label">Selected alternative</span> }<app-wishlist-button [itemId]="alternative.id" [itemName]="alternative.title" /><a [routerLink]="['/shop/product', alternative.id]" (click)="alternativesDialog.close()"><img [appProductImage]="alternative.image" [alt]="alternative.title" loading="eager" /><span>{{ alternative.title }}<strong>{{ cart.formatRs(alternative.price) }}</strong></span></a>@if (selected?.id === alternative.id) { <div class="alternative-quantity" [attr.aria-label]="'Quantity for ' + alternative.title"><button type="button" (click)="cart.decreaseQuantity(alternative.id)" [attr.aria-label]="'Decrease ' + alternative.title">−</button><span>{{ quantity(alternative.id) }}</span><button type="button" (click)="cart.increaseQuantity(alternative.id)" [attr.aria-label]="'Increase ' + alternative.title">+</button></div> } @else { <button type="button" class="choose-button" (click)="choose(alternative)">Choose alternative</button> }</article> }</div>
        @if (!loading && !error && !alternatives.length) { <p>No in-stock alternatives in this category right now. <a routerLink="/shop" (click)="alternativesDialog.close()">Explore the shop →</a></p> }
        } </div>
      }
      @if (added) { <p class="added-notice" role="status">{{ replaced ? 'Unavailable item replaced in your basket.' : 'Alternative added to your basket.' }}</p> }
      </div>
    </dialog>
  </div>`, styles: [`
  :host { display: block; min-width: 0; } .stock-label { display: block; color: #796C79; font-size: 11px; font-weight: 600; margin-bottom: 8px; }
  button { cursor: pointer; } .alternatives-toggle { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 40px; border: 1px solid #DCD1EB; border-radius: var(--corner-inner); background: #F1EBF6; color: #53174D; font-size: 12px; font-weight: 600; padding: 8px 10px; }
  dialog { inset: 0; margin: auto; width: min(720px, calc(100vw - 40px)); max-height: 85dvh; border: 0; border-radius: var(--corner-card); padding: 0; background: #FBFAFC; color: #290E28; }
  dialog::backdrop { background: #290E2877; backdrop-filter: blur(4px); }
  .sheet-content { padding: 28px; } .sheet-heading { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 24px; } .sheet-heading span { color: #9F85BD; font-size: 9px; letter-spacing: .1em; font-weight: 600; } h2 { font-size: 28px; color: #53174D; margin: 10px 0; } p { font-size: 13px; color: #796C79; line-height: 1.7; margin: 0; }
  .close-sheet { flex-shrink: 0; width: 40px; height: 40px; border: 0; border-radius: 50%; background: #F1EBF6; color: #53174D; font-size: 20px; }
  .alternative-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; } article { padding: 11px; border: 1px solid #E8E1EA; border-radius: var(--corner-card); background: #fff; display: flex; flex-direction: column; gap: 16px; } article a { color: #290E28; font-size: 12px; line-height: 1.6; } article img { display: block; width: 100%; height: 100px; object-fit: contain; margin-bottom: 14px; } strong { display: block; color: #53174D; font-size: 13px; margin-top: 8px; } .choose-button { margin-top: auto; min-height: 44px; padding: 8px 12px; border: 0; border-radius: 999px; background: #53174D; color: #fff; font-size: 11px; font-weight: 600; } .choose-button:disabled { background: #DCD1EB; color: #53174D; cursor: default; } .added-notice { margin-top: 20px; background: #F1EBF6; padding: 14px; border-radius: var(--corner-tight); color: #53174D; } .added-notice a { color: #53174D; font-weight: 600; text-decoration: underline; white-space: nowrap; } a:focus-visible, button:focus-visible { outline: 2px solid #F89C24; outline-offset: 3px; }
  @media(max-width: 575px) { dialog { inset: auto 0 0; margin: 0; width: 100%; max-width: 100%; max-height: 82dvh; border-radius: var(--corner-card) var(--corner-card) 0 0; } .sheet-content { padding: 24px 20px calc(24px + env(safe-area-inset-bottom, 0px)); } .alternative-grid { grid-template-columns: 1fr; gap: 12px; } article { display: grid; grid-template-columns: minmax(0, 1fr); align-items: center; gap: 12px; } article a { display: flex; align-items: center; gap: 12px; } article img { width: 54px; height: 64px; margin: 0; } .choose-button { margin: 0; max-width: none; width: 100%; } h2 { font-size: 25px; } }
  .alternatives-body { min-height:278px; }
  .alternative-grid article { min-height:278px; }
  article a > span { display:block; min-height:64px; }
  .alternative-placeholder { pointer-events:none; }
  .placeholder-image { height:100px; border-radius:var(--corner-tight); background:#F1EBF6; margin-bottom:14px; }
  .placeholder-copy { min-height:64px; }
  .placeholder-copy span { display:block; height:12px; margin-bottom:10px; border-radius:5px; background:#F1EBF6; }
  .placeholder-copy span:last-child { width:60%; }
  .placeholder-button { height:44px; border-radius:999px; background:#E9DEEE; margin-top:auto; }
  .alternatives-ready { animation:alternatives-reveal 220ms ease-out both; }
  @keyframes alternatives-reveal { from { opacity:0; } to { opacity:1; } }
  @media(max-width:575px) {
    .alternatives-body { min-height:504px; }
    .alternative-grid article { min-height:160px; }
    .alternative-placeholder { grid-template-columns:54px minmax(0,1fr); }
    .placeholder-image { width:54px; height:64px; margin:0; }
    .placeholder-copy { min-height:0; }
    .placeholder-button { grid-column:1 / -1; width:100%; }
    article a > span { min-height:0; }
  }
  @media(prefers-reduced-motion:reduce) { .alternatives-ready { animation:none; } }
  .alternatives-toggle { min-width:0; flex-wrap:nowrap; gap:6px; }
  .alternatives-toggle__label { min-width:0; font-size:clamp(10px, .75vw, 12px); line-height:1.2; }
  .alternatives-toggle__count { display:grid; place-items:center; min-width:22px; height:22px; padding:0 5px; flex-shrink:0; border-radius:50%; background:#53174D; color:#fff; font-size:11px; line-height:1; }
  .alternative-grid article.is-selected { border-color:#53174D; }
  .alternative-selected-label { color:#53174D; font-size:10px; font-weight:600; }
  .alternative-quantity { display:flex; align-items:center; justify-content:space-between; gap:8px; min-height:44px; margin-top:auto; border:1px solid #DCD1EB; border-radius:999px; padding:5px; background:#F7F0FA; color:#53174D; }
  .alternative-quantity button { display:grid; place-items:center; width:32px; height:32px; flex-shrink:0; border:1px solid #DCD1EB; border-radius:50%; background:#fff; color:#53174D; font-size:18px; }
  .alternative-quantity span { font-size:13px; font-weight:600; }
  .selected-alternative { display:grid; gap:6px; }
  .selected-alternative__edit { display:flex; justify-content:center; align-items:center; gap:6px; border:0; background:transparent; color:#53174D; font-size:10px; padding:0; }
`] })
export class StockAlternativesComponent {
  @Input() showStockLabel = true;
  @Input() itemId?: string | number;
  @Input() itemName = '';
  @ViewChild('alternativesDialog') dialog!: ElementRef<HTMLDialogElement>;
  readonly cart = inject(CartService);
  expanded = false;
  added = '';
  replaced = false;
  private storefront = inject(StorefrontService);
  private selections = inject(AlternativeSelectionService);
  private get sourceKey(): string { return String(this.itemId ?? this.itemName); }
  quantity(id:string): number { return this.cart.items().find(item=>item.id===id)?.quantity ?? 0; }
  get selected(): CatalogProduct | undefined {
    const product=this.selections.get(this.sourceKey);
    return product && this.quantity(product.id)>0 ? product : undefined;
  }
  alternatives: CatalogProduct[] = [];
  loading = false;
  error = '';
  private requestVersion = 0;
  async loadAlternatives(): Promise<void> {
    const version = ++this.requestVersion;
    this.loading = true; this.error = ''; this.alternatives = [];
    try {
      const source = findCatalogProduct(this.itemId, this.itemName) ?? await this.storefront.product(String(this.itemId));
      const products = await this.storefront.alternatives(source);
            if (version === this.requestVersion) {
        const selected=this.selected;
        this.alternatives = selected ? [selected,...products.filter(p=>p.id!==selected.id)].slice(0,3) : products;
      }
    } catch { if (version === this.requestVersion) this.error = 'Unable to load alternatives. Please try again.'; }
    finally { if (version === this.requestVersion) this.loading = false; }
  }
  open(): void { this.expanded = true; this.added = ''; this.replaced = false; this.dialog.nativeElement.showModal(); void this.loadAlternatives(); }
  choose(product: CatalogProduct): void {
    if (product.inStock === false) return;
    const previous=this.selected;
    const source = findCatalogProduct(this.itemId, this.itemName);
    const existing = this.cart.items().find(item => item.id === String(this.itemId) || item.id === source?.id || item.name === source?.title);
    if (!this.quantity(product.id)) this.cart.addItem({ id: product.id, name: product.title, price: product.price, image: product.image, category: product.department }, previous ? this.quantity(previous.id) : existing?.quantity ?? 1);
    if (previous && previous.id !== product.id) this.cart.removeItem(previous.id);
    if (existing && existing.id !== product.id) { this.cart.removeItem(existing.id); this.replaced = true; }
    this.selections.remember(this.sourceKey,product);
    this.added = product.id;
    this.expanded=false;
    this.dialog?.nativeElement.close();
  }
}

