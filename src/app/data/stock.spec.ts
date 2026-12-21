import { TestBed } from '@angular/core/testing';
import { CATALOG, registerLiveProducts, isProductAvailable, productAlternatives } from './catalog';
import { CartService } from '../services/cart.service';
const source={id:'stock-source',title:'Unavailable test item',department:'stock-category',price:100,oldPrice:100,image:'',brand:'',rating:0,inStock:false};
const replacement={...source,id:'stock-replacement',title:'Available test item',inStock:true};
describe('Live stock availability',()=>{
 beforeEach(()=>registerLiveProducts([source,replacement]));
 it('has no demo catalogue and offers only other live in-stock products',()=>{expect(CATALOG).toEqual([]);expect(isProductAvailable(source.id)).toBeFalse();expect(productAlternatives(source.id).map(p=>p.id)).toEqual([replacement.id]);});
 it('blocks unavailable items by ID or title',()=>{const cart=TestBed.inject(CartService);cart.clearCart();cart.addItem({id:source.id,name:source.title,price:100});cart.addItem({id:'alias',name:source.title,price:100});expect(cart.itemCount()).toBe(0);cart.addItem({id:replacement.id,name:replacement.title,price:100});expect(cart.itemCount()).toBe(1);cart.clearCart();});
 it('uses actual rupee prices without demo conversion or fallback prices',()=>{const cart=TestBed.inject(CartService);expect(cart.parsePriceToRs(49)).toBe(49);expect(cart.parsePriceToRs('Rs. 125.50')).toBe(125.5);expect(cart.parsePriceToRs(undefined)).toBe(0);});
});
