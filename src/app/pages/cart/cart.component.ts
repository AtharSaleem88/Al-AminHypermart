import { ProductImageDirective } from '../../component/product-image.directive';
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { MinOrderProgressComponent } from '../../component/min-order-progress/min-order-progress.component';
import { SmileAddBtnComponent } from '../../component/smile-add-btn/smile-add-btn.component';
import { ProductCardComponent } from '../../component/product-card/product-card.component';
import { CATALOG,findCatalogProduct } from '../../data/catalog';
import { productPath } from '../../data/shop-links';

@Component({
  selector: 'app-cart', standalone: true,
  imports: [ProductImageDirective, CommonModule, RouterLink, MinOrderProgressComponent, SmileAddBtnComponent, ProductCardComponent],
  templateUrl: './cart.component.html', styleUrl: './cart.component.scss',
})
export class CartComponent {
  constructor(){void this.cartService.refreshImages();}
  readonly cartService = inject(CartService);
  private readonly catalogIds = {has:(id:string)=>!!findCatalogProduct(id) || /^[a-f0-9-]{36}$/i.test(id)};
  productRoute(id: string, name: string): string { return this.catalogIds.has(id) ? productPath(id, name) : '/shop'; }
  productQuery(id: string, name: string): Record<string, string> { return this.catalogIds.has(id) ? {} : {q: name}; }
  get suggestions() {
    const inCart = new Set(this.cartService.items().map(p => p.id));
    return CATALOG.filter(p => p.inStock !== false && ['pantry', 'bakery', 'drinks'].includes(p.department) && !inCart.has(p.id)).sort((a, b) => a.price - b.price).slice(0, 3);
  }
}
