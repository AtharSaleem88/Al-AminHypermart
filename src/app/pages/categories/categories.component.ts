import { Component, inject, afterNextRender } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { StorefrontService, departmentImageUrl } from '../../services/storefront.service';
import { LoadErrorComponent } from '../../component/load-error.component';
import { ProductImageDirective } from '../../component/product-image.directive';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [LoadErrorComponent, ProductImageDirective, CommonModule, RouterLink],
  templateUrl: './categories.component.html',
  styleUrls: ['./categories.component.scss']
})
export class CategoriesComponent {
  readonly departmentImage=departmentImageUrl;
  private readonly storefront = inject(StorefrontService);
  readonly loading = this.storefront.loading;
  readonly error = this.storefront.error;
  retry(): void { void this.storefront.loadCategories(); }
  get departments() { return this.storefront.categories(); }
  constructor() { afterNextRender(() => { void this.storefront.loadCategories(); }); }
  getSubcategories(id: string) { return this.departments.find(d=>d.id===id)?.subcategories ?? []; }
  getProductCount(id: string) { return this.departments.find(d=>d.id===id)?.productCount ?? 0; }
}
