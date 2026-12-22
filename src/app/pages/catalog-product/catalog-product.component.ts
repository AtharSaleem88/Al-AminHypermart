import { CustomerApiError, loadErrorMessage } from '../../services/customer-api.service';
import { LoadErrorComponent } from '../../component/load-error.component';
import { ProductImageDirective } from '../../component/product-image.directive';
import { StorefrontService } from '../../services/storefront.service';
import { Component, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CATALOG, CatalogProduct } from '../../data/catalog';
import { SmileAddBtnComponent } from '../../component/smile-add-btn/smile-add-btn.component';
import { WishlistButtonComponent } from '../../component/wishlist-button/wishlist-button.component';
import { CartService } from '../../services/cart.service';

@Component({
  standalone: true,
  imports: [LoadErrorComponent, ProductImageDirective, RouterLink, SmileAddBtnComponent, WishlistButtonComponent],
  template: `
    <section class="container container-lg product-page">
      @if (product; as p) {
        <nav aria-label="Breadcrumb">
          <a routerLink="/">Home</a><span aria-hidden="true">/</span>
          <a routerLink="/shop" [queryParams]="{category: p.department, all: '1'}">{{ categoryName }}</a>
          <span aria-hidden="true">/</span><span class="breadcrumb-product" aria-current="page" [title]="p.title">{{ p.title }}</span>
        </nav>
        <article class="product-detail">
          <div class="product-detail__image">
            @if (p.inStock === false) { <span class="stock-badge">Out of stock</span> }
            <app-wishlist-button [itemId]="p.id" [itemName]="p.title" />
            <img [appProductImage]="p.image" [alt]="p.title" />
          </div>
          <div class="product-detail__copy">
            <h1>{{ p.title }}</h1>
            <dl class="product-labels">
              @if (categoryName) { <div><dt>Category</dt><dd><a routerLink="/shop" [queryParams]="{category:p.department,all:'1'}">{{ categoryName }}</a></dd></div> }
              @if (departmentName) { <div><dt>Department</dt><dd><a routerLink="/shop" [queryParams]="{category:p.department,subcategory:p.subcategoryId}">{{ departmentName }}</a></dd></div> }
              @if (p.brand) { <div><dt>Brand</dt><dd><a routerLink="/shop" [queryParams]="{brand:p.brand}">{{ p.brand }}</a></dd></div> }
            </dl>
            <div class="product-prices"><strong>{{ cart.formatRs(p.price) }}</strong>@if (p.oldPrice > p.price) { <del>{{ cart.formatRs(p.oldPrice) }}</del><span class="saving">Save {{ cart.formatRs(p.oldPrice - p.price) }}</span> }</div>
            <div class="purchase-panel">
              <app-smile-add-btn label="Add" [showStockLabel]="false" [itemId]="p.id" [itemName]="p.title" [fullWidth]="true" (add)="add()" />
            </div>
            <div class="product-links"><a routerLink="/shop" [queryParams]="{category:p.department,subcategory:p.subcategoryId,all:p.subcategoryId ? null : '1'}">Explore this collection <i class="ph ph-arrow-right" aria-hidden="true"></i></a><button type="button" (click)="cart.openDrawer()" class="basket-drawer-link">View basket</button></div>
          </div>
        </article>
      } @else if (loadError) {
        <app-load-error heading="We couldn't load this product right now" [message]="loadError" (retry)="load(productId)" />
      } @else {
        <div class="not-found"><img src="assets/images/logo/brand-smile-clean.svg" alt="" /><h1>Product not found</h1><p>Explore the shop to find your everyday favourites.</p><a routerLink="/shop">Back to shop →</a></div>
      }
    </section>
  `,
  styleUrl: './catalog-product.component.scss',
})
export class CatalogProductComponent {
  private readonly route = inject(ActivatedRoute);
  readonly cart = inject(CartService);
  readonly storefront=inject(StorefrontService);
  private readonly changeDetector=inject(ChangeDetectorRef);
  product?: CatalogProduct;
  loadError='';
  productId='';
  private requestId=0;
  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(params => {
      this.load(params.get('id') ?? '');
    });
  }
  load(id:string):void {
    const request=++this.requestId;this.productId=id;this.loadError='';
    this.product = CATALOG.find(product => product.id === id);
    if(!/^[a-f0-9-]{36}$/i.test(id))return;
    void this.storefront.product(id).then(product=>{if(request===this.requestId)this.product=product;}).catch(error=>{
      if(request!==this.requestId)return;
      this.product=undefined;
      const missing=error instanceof CustomerApiError && error.status===404 && error.code!=='service_unavailable';
      if(!missing)this.loadError=loadErrorMessage(error);
    }).finally(()=>{if(request===this.requestId)this.changeDetector.markForCheck();});
  }
  get categoryName():string { return this.product?.categoryName || this.storefront.categories().find(c=>c.id===this.product?.department)?.name || ''; }
  get departmentName():string { return this.product?.subcategoryName || this.storefront.categories().find(c=>c.id===this.product?.department)?.subcategories.find(d=>d.id===this.product?.subcategoryId)?.name || ''; }
  add(): void {
    const product = this.product;
    if (product) this.cart.addItem({ id: product.id, name: product.title, category: this.categoryName, price: product.price, image: product.image, rating: product.rating });
  }
}
