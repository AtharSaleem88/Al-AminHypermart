import { Directive, HostBinding, HostListener, Input, OnChanges } from '@angular/core';

@Directive({selector:'img[appProductImage]',standalone:true})
export class ProductImageDirective implements OnChanges {
  @Input() appProductImage:string|null|undefined='';
  private failed=false;
  private readonly fallback='assets/images/logo/brand-smile-clean.svg';
  @HostBinding('src') get source(){return this.failed || !this.appProductImage?.trim()?this.fallback:this.appProductImage;}
  @HostBinding('class.is-product-placeholder') get isPlaceholder(){return this.failed || !this.appProductImage?.trim() || /brand-smile(?:-clean)?\.(svg|png)$/i.test(this.appProductImage ?? '');}
  ngOnChanges(){this.failed=false;}
  @HostListener('error') onError(){this.failed=true;}
}
