import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ControlBar } from '../../src/controls/ControlBar.js';
import { Translator } from '../../src/i18n/i18n.js';

const i18n = new Translator();

describe('ControlBar menus', () => {
  let controlBar;
  let player;
  let button;

  beforeEach(() => {
    document.body.innerHTML = '';
    const element = document.createElement('video');
    const container = document.createElement('div');
    container.appendChild(element);
    document.body.appendChild(container);
    player = {
      i18n,
      element,
      container,
      options: { classPrefix: 'vidply' },
      state: { fullscreen: false }
    };
    controlBar = Object.create(ControlBar.prototype);
    controlBar.player = player;
    controlBar.openMenu = null;
    controlBar.openMenuButton = null;
    controlBar.positionMenu = vi.fn();
    controlBar.attachMenuCloseHandler = vi.fn();
    button = document.createElement('button');
    button.setAttribute('aria-expanded', 'true');
    container.appendChild(button);
  });

  it('removes an existing menu on the second call and clears tracking', () => {
    controlBar.showChaptersMenu(button);
    const menu = containerMenu();
    controlBar.openMenu = menu;
    controlBar.openMenuButton = button;

    controlBar.showChaptersMenu(button);

    expect(containerMenu()).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(controlBar.openMenu).toBeNull();
    expect(controlBar.openMenuButton).toBeNull();
  });

  function containerMenu() {
    return player.container.querySelector('.vidply-chapters-menu');
  }
});
