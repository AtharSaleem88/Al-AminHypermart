import { AccountService } from '../../services/account.service';
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [],
  templateUrl: './bottom-nav.component.html',
  styleUrls: ['./bottom-nav.component.scss']
})
export class BottomNavComponent {
  dragTab:number|null=null;
  private gesture?:{id:number;x:number;y:number;start:number;step:number;dragging:boolean};
  private suppressClickUntil=0;
  get indicatorTab():number { return this.dragTab ?? this.activeTab; }
  startTabSwipe(event:PointerEvent):void {
    if(!event.isPrimary||(event.pointerType==='mouse'&&event.button!==0))return;
    const width=(event.currentTarget as HTMLElement).getBoundingClientRect().width;
    this.gesture={id:event.pointerId,x:event.clientX,y:event.clientY,start:Math.max(0,this.activeTab),step:width/5,dragging:false};
  }
  moveTabSwipe(event:PointerEvent):void {
    const g=this.gesture;if(!g||event.pointerId!==g.id)return;
    const dx=event.clientX-g.x,dy=event.clientY-g.y;
    if(!g.dragging&&Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>8){this.cancelTabSwipe();return;}
    if(!g.dragging&&Math.abs(dx)>8){g.dragging=true;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);}
    if(!g.dragging)return;
    event.preventDefault();
    this.dragTab=Math.max(0,Math.min(4,g.start+dx/g.step));
  }
  endTabSwipe(event:PointerEvent):void {
    const g=this.gesture;if(!g||event.pointerId!==g.id)return;
    const target=Math.round(this.dragTab??g.start);
    this.cancelTabSwipe();
    if(g.dragging){this.suppressClickUntil=Date.now()+400;if(target!==g.start)this.activateTab(target);}
  }
  cancelTabSwipe():void {this.gesture=undefined;this.dragTab=null;}
  selectTab(index:number,event:MouseEvent):void {
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(Date.now()<this.suppressClickUntil)return;
    this.activateTab(index);
  }
  private activateTab(index:number):void {
    if(index===1){this.openSearch();return;}
    if(index===3){this.cartService.openDrawer();return;}
    void this.router.navigateByUrl(index===0?'/':index===2?'/categories':'/account');
  }
  get activeTab():number {
    if(this.cartService.isDrawerOpen())return 3;
    const [path,query='']=this.router.url.split('?');const params=new URLSearchParams(query);
    if(path==='/basket')return 3;
    if(path==='/shop'&&(params.get('search')==='1'||(params.has('q')&&!params.has('category')&&!params.has('brand'))))return 1;
    if(path.startsWith('/categories')||path.startsWith('/shop'))return 2;
    if(path.startsWith('/account')||['/login','/create-account','/register','/forgot-password','/reset-password'].includes(path))return 4;
    return path==='/'||!path?0:-1;
  }

  constructor(public router: Router, public cartService: CartService, public account: AccountService) {}

  openSearch(): void {
    void this.router.navigate(['/shop'], {queryParams:{search:'1'}});
  }


  isRouteActive(route: string): boolean {
    if (route === '/') {
      return this.router.url.split('?')[0] === '/' || this.router.url === '';
    }
    return this.router.url.startsWith(route);
  }

}

