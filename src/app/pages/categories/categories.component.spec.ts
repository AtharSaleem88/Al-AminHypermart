import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StorefrontService } from '../../services/storefront.service';
import { CategoriesComponent } from './categories.component';

describe('Categories page', () => {
  const item = (id: string, subcategories: unknown[] = []) => ({ id, name: id, image: '', productCount: 1, subcategories });
  const items = (count: number) => Array.from({ length: count }, (_, i) => item('sub-' + i));

  function render(categories: unknown[]) {
    TestBed.configureTestingModule({
      imports: [CategoriesComponent],
      providers: [provideRouter([]), { provide: StorefrontService, useValue: {
        categories: signal(categories), loading: signal(false), error: signal(''), selectedCategoryId: signal(''), loadCategories: () => Promise.resolve(),
      } }],
    });
    const fixture = TestBed.createComponent(CategoriesComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('groups subcategories under their category and links to the right shop page', () => {
    const page: HTMLElement = render([item('bakery', items(2)), item('pets')]).nativeElement;
    const groups = page.querySelectorAll('.category-group');
    expect(groups.length).toBe(2);
    expect(groups[0].querySelector('.category-round')!.getAttribute('href')).toBe('/shop?category=bakery&subcategory=sub-0');
    expect(groups[1].querySelector('.category-round')!.getAttribute('href')).toBe('/shop?category=pets');
    expect(page.querySelector('.category-group button')).toBeNull();
  });

  it('shows the chosen category and its subcategories in the mobile layout', () => {
    const fixture = render([item('bakery', items(2)), item('pets', items(4)), item('dairy')]);
    const mobile: HTMLElement = fixture.nativeElement.querySelector('.categories-mobile');
    const rail = mobile.querySelectorAll<HTMLButtonElement>('.categories-rail__item');
    const tiles = () => mobile.querySelectorAll('.categories-tile');
    expect(rail.length).toBe(3);
    expect(rail[0].getAttribute('aria-current')).toBe('true');
    expect(tiles().length).toBe(2);
    rail[1].click(); fixture.detectChanges();
    expect(rail[0].getAttribute('aria-current')).toBeNull();
    expect(rail[1].getAttribute('aria-current')).toBe('true');
    expect(mobile.querySelector('h2')!.textContent).toBe('pets');
    expect(mobile.querySelector('.categories-panel__heading a')!.getAttribute('href')).toBe('/shop?category=pets');
    expect(tiles().length).toBe(4);
    expect(tiles()[3].getAttribute('href')).toBe('/shop?category=pets&subcategory=sub-3');
    rail[2].click(); fixture.detectChanges();
    expect(tiles().length).toBe(1);
    expect(tiles()[0].getAttribute('href')).toBe('/shop?category=dairy');
  });

  it('gives neighbouring images different background colours', () => {
    const page = render([item('one')]).componentInstance;
    for (let i = 0; i < 20; i++) for (const step of [1, 2, 3, 4, 5, 6]) expect(page.tint(i)).not.toBe(page.tint(i + step));
  });

  it('displays every department without expansion controls or category counts', () => {
    const fixture = render([item('one', items(10)), item('two', items(9))]);
    const groups: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.category-group');
    const count = (group: HTMLElement) => group.querySelectorAll('.category-round').length;
    expect(count(groups[0])).toBe(10); expect(count(groups[1])).toBe(9);
    expect(fixture.nativeElement.querySelector('.category-group button')).toBeNull();
    expect(fixture.nativeElement.querySelector('.categories-toolbar')).toBeNull();
    expect(fixture.nativeElement.querySelector('h1').textContent).toBe('SHOP BY CATEGORY');
    expect(groups[0].querySelector('.categories-heading-divider__title')).not.toBeNull();
  });
});
