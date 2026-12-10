import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DEPARTMENTS, CATALOG } from '../../data/catalog';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './categories.component.html',
  styleUrls: ['./categories.component.scss']
})
export class CategoriesComponent {
  departments = DEPARTMENTS;
  private readonly subcategoryTerms: Record<string, string[]> = {
    vegetables: ['Gajar', 'Broccoli', 'Salad', 'Greens'],
    fruits: ['Apples', 'Bananas', 'Orchard'],
    meats: ['Beef', 'Chicken'], dairy: ['Milk', 'Eggs', 'Makkhan'],
    bakery: ['Croissants', 'Buns', 'Bread'], drinks: ['Juice', 'Tea', 'Milk'],
    seafood: ['Fish', 'Fillet'], snacks: ['Almonds', 'Crisps', 'Treats'],
    pantry: ['Rice', 'Atta', 'Oil', 'Essentials'], organic: ['Honey', 'Organic'],
    frozen: ['Kabab', 'Nuggets', 'Paratha', 'Samosa'],
  };
  getSubcategories(departmentId: string): { name: string; count: number }[] {
    return (this.subcategoryTerms[departmentId] ?? []).map(name => ({
      name, count: CATALOG.filter(p => p.department === departmentId && p.title.toLowerCase().includes(name.toLowerCase())).length,
    })).filter(item => item.count > 0).slice(0, 3);
  }

  getProductCount(departmentId: string): number {
    return CATALOG.filter(p => p.department === departmentId).length;
  }
}
