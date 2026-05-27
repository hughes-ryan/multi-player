import * as Home from './client/game/screens/home';
import * as Game from './client/game/screens/game';

import type { RouteName, ViewModule } from './shared/types';

const routes: Record<RouteName, ViewModule> = { Home, Game };

let currentView: ViewModule | null = null;

export function createRouter(container: HTMLElement) {
  function navigate(name: RouteName): void {
    if (currentView?.unmount) {
      currentView.unmount();
    }

    container.innerHTML = '';
    currentView = routes[name] || routes.Home;
    currentView.mount(container, navigate);
  }
  return { navigate };
}
