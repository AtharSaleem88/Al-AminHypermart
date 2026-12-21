import { StorefrontService } from '../../services/storefront.service';
import { AccountService } from '../../services/account.service';
import { Component, HostListener, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './bottom-nav.component.html',
  styleUrls: ['./bottom-nav.component.scss']
})
export class BottomNavComponent implements OnDestroy {
  isSearchModalOpen: boolean = false;
  searchQuery: string = '';
  private searchTimer?:ReturnType<typeof setTimeout>;
  searchChanged(value:string):void {
    this.searchQuery=value;clearTimeout(this.searchTimer);
    if(value.trim())this.searchTimer=setTimeout(()=>this.onSearchSubmit(),450);
  }

  readonly storefront = inject(StorefrontService);
  get activeTab():number {
    if(this.cartService.isDrawerOpen())return 3;
    if(this.isSearchModalOpen)return 1;
    const [path,query='']=this.router.url.split('?');const params=new URLSearchParams(query);
    if(path==='/shop'&&(params.get('search')==='1'||(params.has('q')&&!params.has('category')&&!params.has('brand'))))return 1;
    if(path.startsWith('/categories')||path.startsWith('/shop'))return 2;
    if(path.startsWith('/account'))return 4;
    return path==='/'||!path?0:-1;
  }

  constructor(public router: Router, public cartService: CartService, public account: AccountService) {}

  openSearch(): void {
    clearTimeout(this.searchTimer);
    this.searchQuery = '';
    void this.storefront.loadCategories();
    this.isSearchModalOpen = true;
    document.body.classList.add('overflow-hidden');
  }

  closeSearch(): void {
    clearTimeout(this.searchTimer);
    this.searchQuery = '';
    this.isSearchModalOpen = false;
    document.body.classList.remove('overflow-hidden');
  }

  onSearchSubmit(): void {
    if (this.searchQuery.trim()) {
      const term = this.searchQuery.trim();
      this.closeSearch();
      void this.router.navigate(['/shop'], { queryParams: { q: term,search:'1' } });
    }
  }


  isRouteActive(route: string): boolean {
    if (route === '/') {
      return this.router.url.split('?')[0] === '/' || this.router.url === '';
    }
    return this.router.url.startsWith(route);
  }

  ngOnDestroy(): void {clearTimeout(this.searchTimer); if (this.isSearchModalOpen) document.body.classList.remove('overflow-hidden'); }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isSearchModalOpen) {
      this.closeSearch();
    }
  }
}

