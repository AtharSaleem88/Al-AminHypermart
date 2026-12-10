import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ShopComponent } from './shop.component';

describe('Shop routes and filters', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([{path: 'shop', component: ShopComponent}])] }));
  it('defaults mobile browsing to the first category and preserves it when clearing refinements', async () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);
    const harness = await RouterTestingHarness.create();
    const shop = await harness.navigateByUrl('/shop', ShopComponent);
    await harness.fixture.whenStable(); harness.detectChanges();
    expect(shop.category).toBe(shop.departments[0].id);
    await harness.navigateByUrl('/shop?category=frozen&offers=1');
    shop.clear();
    await harness.fixture.whenStable(); harness.detectChanges();
    expect(shop.category).toBe('frozen');
    expect(shop.offers).toBeFalse();
    const brand = harness.routeNativeElement!.querySelector('.mobile-filter-panel .mobile-brand-filter') as HTMLSelectElement;
    brand.value = shop.brands.find(name => shop.countBrand(name) > 0)!;
    brand.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable(); harness.detectChanges();
    expect(shop.selectedBrands).toEqual([brand.value]);
  });
  it('restores department and price sorting from a direct URL', async () => {
    const harness = await RouterTestingHarness.create();
    const shop = await harness.navigateByUrl('/shop?category=frozen&sort=price-asc', ShopComponent);
    expect(shop.title).toBe('Frozen & Ready to Cook');
    expect(shop.visibleProducts.every(p => p.department === 'frozen')).toBeTrue();
    expect(shop.visibleProducts[0].price).toBeLessThanOrEqual(shop.visibleProducts[1].price);
    expect(harness.routeNativeElement!.querySelectorAll('app-product-card').length).toBe(shop.visibleProducts.length);
  });
  it('handles filter changes and subsequent browser-style navigation on the same route', async () => {
    const harness = await RouterTestingHarness.create();
    const shop = await harness.navigateByUrl('/shop?category=bakery', ShopComponent);
    shop.toggleBrand('Al-Amin Bakehouse');
    await TestBed.inject(Router).navigateByUrl('/shop?category=bakery&brand=Al-Amin%20Bakehouse');
    expect(shop.selectedBrands).toEqual(['Al-Amin Bakehouse']);
    expect(shop.filteredProducts.length).toBe(1);
    await harness.navigateByUrl('/shop?category=fruits');
    expect(shop.selectedBrands).toEqual([]);
    expect(shop.visibleProducts.every(p => p.department === 'fruits')).toBeTrue();
  });
  it('clamps invalid page/price values and shows an honest empty state', async () => {
    const harness = await RouterTestingHarness.create();
    const shop = await harness.navigateByUrl('/shop?category=bogus&page=999&min=-20&max=nope', ShopComponent);
    expect(shop.category).toBe(''); expect(shop.min).toBe(0); expect(shop.max).toBe(3000);
    expect(shop.page).toBe(shop.totalPages);
    await harness.navigateByUrl('/shop?q=not-a-real-product');
    expect(shop.resultStart).toBe(0); expect(shop.visibleProducts.length).toBe(0);
    expect(harness.routeNativeElement!.textContent).toContain('No products match just yet');
  });
  it('opens mobile filters, applies a brand and closes back to products', async () => {
    const harness = await RouterTestingHarness.create();
    const shop = await harness.navigateByUrl('/shop?category=drinks', ShopComponent);
    const element = harness.routeNativeElement!;
    (element.querySelector('.mobile-filter-button') as HTMLButtonElement).click();
    harness.detectChanges();
    const dialog = element.querySelector('#mobile-shop-filters') as HTMLDialogElement;
    expect(dialog.open).toBeTrue();
    const brand = Array.from(dialog.querySelectorAll('label')).find(label => label.textContent?.includes('Al-Amin Fresh Dairy'))!.querySelector('input')!;
    brand.click();
    await harness.fixture.whenStable(); harness.detectChanges();
    expect(shop.selectedBrands).toEqual(['Al-Amin Fresh Dairy']);
    expect(shop.filteredProducts.length).toBe(1);
    shop.finishFilters();
    await harness.fixture.whenStable(); harness.detectChanges();
    expect(dialog.open).toBeFalse();
    expect(element.querySelectorAll('.catalog-grid app-product-card').length).toBe(1);
  });
});
