import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductCardComponent } from './product-card.component';
import { CATALOG } from '../../data/catalog.test-fixtures';
import { productAlternatives } from '../../data/catalog';
import { CartService } from '../../services/cart.service';
import { AlternativeSelectionService } from '../../services/alternative-selection.service';

describe('Consistent catalogue cards', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [ProductCardComponent], providers: [provideRouter([])] }));
  it('shows one top stock label and retains the alternatives action', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', CATALOG.find(p => p.inStock === false)!);
    fixture.detectChanges();
    const card: HTMLElement = fixture.nativeElement;
    expect(card.querySelectorAll('.stock-badge').length).toBe(1);
    expect(card.querySelector('.stock-label')).toBeNull();
    expect(card.querySelector('.alternatives-toggle')?.textContent).toContain('See alternatives');
    fixture.destroy();
  });
  it('keeps the full title available and links to the correct product', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    const product = CATALOG.find(p => p.inStock !== false)!;
    fixture.componentRef.setInput('product', product);
    fixture.detectChanges();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('h3 a');
    expect(link.title).toBe(product.title);
    expect(link.getAttribute('href')).toBe('/shop/product/' + product.id);
    expect(fixture.nativeElement.querySelector('.stock-badge')).toBeNull();
    fixture.destroy();
  });
  it('shows the selected alternative and lets its quantity be changed directly on the card', () => {
    const source=CATALOG.find(p=>p.inStock===false)!;
    const selected=productAlternatives(source.id)[0];
    const cart=TestBed.inject(CartService);cart.clearCart();
    cart.addItem({id:selected.id,name:selected.title,price:selected.price,image:selected.image},2);
    TestBed.inject(AlternativeSelectionService).remember(source.id,selected);
    const fixture=TestBed.createComponent(ProductCardComponent);fixture.componentRef.setInput('product',source);fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h3 a').textContent).toBe(selected.title);
    expect(fixture.nativeElement.querySelector('.stock-badge')).toBeNull();
    expect(fixture.nativeElement.querySelector('.product-badge').textContent).toBe('Alternative selected');
    (fixture.nativeElement.querySelector('.selected-alternative .alternative-quantity button:last-child') as HTMLButtonElement).click();
    expect(cart.getItemQuantity(selected.id)).toBe(3);
    cart.removeItem(selected.id);fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h3 a').textContent).toBe(source.title);
    cart.dismissToast();fixture.destroy();
  });
});
