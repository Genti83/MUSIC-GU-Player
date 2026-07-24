import { bootstrapApplication, BootstrapContext } from '@angular/platform-browser';
import { AppComponent } from './app.component';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideServerRendering } from '@angular/platform-server';

const bootstrap = (context: BootstrapContext) => bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection(),
    provideServerRendering()
  ]
}, context);

export default bootstrap;
