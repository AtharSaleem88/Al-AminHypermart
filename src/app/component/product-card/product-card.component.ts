import { ProductImageDirective } from '../product-image.directive';
import { WishlistButtonComponent } from '../../component/wishlist-button/wishlist-button.component';
import { Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogProduct, DEPARTMENTS } from '../../data/catalog';
import { CartService } from '../../services/cart.service';
import { SmileAddBtnComponent } from '../smile-add-btn/smile-add-btn.component';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [ProductImageDirective, WishlistButtonComponent, RouterLink, SmileAddBtnComponent],
  template: `
    <article class="catalog-card" [class.is-unavailable]="product.inStock === false">
      <a class="catalog-card__link" [routerLink]="['/shop/product', product.id]" tabindex="-1" aria-hidden="true"></a>
      @if (badge && product.inStock !== false) { <span class="product-badge">{{ badge }}</span> }
      <app-wishlist-button [itemId]="product.id" [itemName]="product.title" />
      <a class="catalog-card__image" [routerLink]="['/shop/product', product.id]" [attr.aria-label]="product.title">
        @if (product.inStock === false) { <span class="stock-badge">Out of stock</span> }
        <img [appProductImage]="product.image" [alt]="product.title" loading="lazy" />
      </a>
      <div class="catalog-card__body">
        <div class="catalog-card__prices"><strong>{{ cart.formatRs(product.price) }}</strong>
          @if (product.oldPrice > product.price) { <del>{{ cart.formatRs(product.oldPrice) }}</del> }
        </div>
        <h3><a [routerLink]="['/shop/product', product.id]" [title]="product.title">{{ product.title }}</a></h3>
        <app-smile-add-btn [showStockLabel]="false" label="Add" [fullWidth]="true" [itemId]="product.id" [itemName]="product.title" (add)="add()" />
      </div>
    </article>
  `,
  styleUrl: './product-card.component.scss',
})
export class ProductCardComponent {
  @Input() badge = '';
  @Input({ required: true }) product!: CatalogProduct;
  readonly cart = inject(CartService);
  get departmentName(): string { return DEPARTMENTS.find(d => d.id === this.product.department)?.name ?? 'Al-Amin Finds'; }
  add(): void {
    this.cart.addItem({ id: this.product.id, name: this.product.title, category: this.departmentName,
      price: this.product.price, image: this.product.image, rating: this.product.rating });
  }
}
