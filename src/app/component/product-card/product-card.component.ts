import { ProductImageDirective } from '../product-image.directive';
import { WishlistButtonComponent } from '../../component/wishlist-button/wishlist-button.component';
import { Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogProduct, DEPARTMENTS } from '../../data/catalog';
import { productPath } from '../../data/shop-links';
import { CartService } from '../../services/cart.service';
import { AlternativeSelectionService } from '../../services/alternative-selection.service';
import { SmileAddBtnComponent } from '../smile-add-btn/smile-add-btn.component';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [ProductImageDirective, WishlistButtonComponent, RouterLink, SmileAddBtnComponent],
  template: `
    <article class="catalog-card" [class.is-unavailable]="displayProduct.inStock === false">
      <a class="catalog-card__link" [routerLink]="productPath(displayProduct.id, displayProduct.title)" tabindex="-1" aria-hidden="true"></a>
      @if (selectedAlternative) { <span class="product-badge" [title]="'Alternative for ' + product.title">Alternative selected</span> }
      @else if (badge && displayProduct.inStock !== false) { <span class="product-badge">{{ badge }}</span> }
      <app-wishlist-button [itemId]="displayProduct.id" [itemName]="displayProduct.title" />
      <a class="catalog-card__image" [routerLink]="productPath(displayProduct.id, displayProduct.title)" [attr.aria-label]="displayProduct.title">
        @if (displayProduct.inStock === false) { <span class="stock-badge">Out of stock</span> }
        <img [appProductImage]="displayProduct.image" [alt]="displayProduct.title" loading="lazy" />
      </a>
      <div class="catalog-card__body">
        <div class="catalog-card__prices"><strong>{{ cart.formatRs(displayProduct.price) }}</strong>
          @if (displayProduct.oldPrice > displayProduct.price) { <del>{{ cart.formatRs(displayProduct.oldPrice) }}</del> }
        </div>
        <h3><a [routerLink]="productPath(displayProduct.id, displayProduct.title)" [title]="displayProduct.title">{{ displayProduct.title }}</a></h3>
        <app-smile-add-btn [showStockLabel]="false" label="Add" [fullWidth]="true" [itemId]="product.id" [itemName]="product.title" (add)="add()" />
      </div>
    </article>
  `,
  styleUrl: './product-card.component.scss',
})
export class ProductCardComponent {
  readonly productPath = productPath;
  @Input() badge = '';
  @Input({ required: true }) product!: CatalogProduct;
  readonly cart = inject(CartService);
  private readonly selections=inject(AlternativeSelectionService);
  get selectedAlternative(): CatalogProduct | undefined {
    if(this.product.inStock !== false)return undefined;
    const selected=this.selections.get(this.product.id);
    return selected && this.cart.getItemQuantity(selected.id)>0 ? selected : undefined;
  }
  get displayProduct(): CatalogProduct { return this.selectedAlternative ?? this.product; }
  get departmentName(): string { return DEPARTMENTS.find(d => d.id === this.product.department)?.name ?? 'Al-Amin Finds'; }
  add(): void {
    this.cart.addItem({ id: this.product.id, name: this.product.title, category: this.departmentName,
      price: this.product.price, image: this.product.image, rating: this.product.rating });
  }
}
