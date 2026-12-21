import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SecondheaderComponent } from './secondheader.component';

describe('SecondheaderComponent', () => {
  let component: SecondheaderComponent;
  let fixture: ComponentFixture<SecondheaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers:[provideRouter([])],
      imports: [SecondheaderComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SecondheaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
