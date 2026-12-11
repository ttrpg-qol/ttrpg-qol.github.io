import { NgModule, Component } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouterModule } from '@angular/router';
import { MapMakerModule } from './map-maker/map-maker.module';
@Component({ selector: 'app-root', template: '<router-outlet></router-outlet>' })
export class AppComponent {}
@NgModule({ declarations: [AppComponent], imports: [BrowserModule, RouterModule.forRoot([{path: '', redirectTo: 'map-maker', pathMatch: 'full'}], {useHash: true}), MapMakerModule], bootstrap: [AppComponent] })
export class AppModule {}
