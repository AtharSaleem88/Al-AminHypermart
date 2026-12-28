import { Component, ElementRef, inject, afterNextRender } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { StorefrontService, departmentImageUrl } from '../../services/storefront.service';
import { shopPath } from '../../data/shop-links';
import { LoadErrorComponent } from '../../component/load-error.component';
import { ProductImageDirective } from '../../component/product-image.directive';

/** Soft backgrounds for the round images. Stepping by 3 keeps neighbours in the 3 and 5 column grids different. */
const TINTS = ['#E8DBF5', '#FFE3BF', '#D9F0DD', '#FBD9E2', '#D6E8FA', '#FFF0B8', '#D2EFEC', '#FBDCCB'];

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
  shopPath(category: string, department?: string): string { return shopPath(this.departments, category, department); }
  get selected() {
    const id = this.storefront.selectedCategoryId();
    return this.departments.find(category => category.id === id) ?? this.departments[0];
  }
  select(id: string, panel: HTMLElement): void { this.storefront.selectedCategoryId.set(id); panel.scrollTop = 0; }
  tint(index: number): string { return TINTS[index * 3 % TINTS.length]; }
  goBack(): void {
    // The first page opened in this visit has nothing of ours behind it, so go home instead of leaving the site.
    const state = this.location.getState() as { navigationId?: number } | null;
    if ((state?.navigationId ?? 1) > 1) this.location.back();
    else void this.router.navigateByUrl('/');
  }
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  constructor() {
    afterNextRender(() => {
      void this.storefront.loadCategories();
      // Coming back from the shop: bring the category chosen earlier into view.
      this.host.nativeElement.querySelector('.categories-rail__item.is-selected')?.scrollIntoView({ block: 'nearest' });
    });
  }
}
