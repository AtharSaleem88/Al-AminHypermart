import { Injectable, signal } from '@angular/core';
import { CatalogProduct } from '../data/catalog';

@Injectable({providedIn:'root'})
export class AlternativeSelectionService {
  private selections = signal<Record<string,CatalogProduct>>({});
  get(source:string): CatalogProduct | undefined { return this.selections()[source]; }
  remember(source:string,product:CatalogProduct): void {
    this.selections.update(current=>({...current,[source]:product}));
  }
}
