import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ProductImageDirective } from './product-image.directive';

@Component({standalone:true,imports:[ProductImageDirective],template:'<img [appProductImage]="image" alt="Product" />'})
class ImageHost {image='https://images.example.test/product.webp';}
describe('Product images',()=>{
 it('uses the real image, falls back on failure, and resets when the product changes',()=>{
  const fixture=TestBed.createComponent(ImageHost);fixture.detectChanges();const img=fixture.nativeElement.querySelector('img');
  expect(img.getAttribute('src')).toBe(fixture.componentInstance.image);
  img.dispatchEvent(new Event('error'));fixture.detectChanges();expect(img.getAttribute('src')).toContain('brand-smile-clean.svg');
  fixture.componentInstance.image='https://images.example.test/new-product.webp';fixture.detectChanges();expect(img.getAttribute('src')).toContain('new-product.webp');fixture.destroy();
 });
});
