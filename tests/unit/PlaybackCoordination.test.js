import { afterEach, describe, expect, it, vi } from 'vitest';
import { notifyVolumeChange, pauseOtherPlayers } from '../../src/utils/PlaybackCoordination.js';

describe('PlaybackCoordination', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('pauses registered provider players and native fallback players', () => {
    const current = {
      container: document.createElement('div'),
      state: { playing: true }
    };
    current.container.className = 'vidply-player';
    const embed = {
      container: document.createElement('div'),
      state: { playing: true },
      pause: vi.fn()
    };
    embed.container.className = 'vidply-player';
    const nativeContainer = document.createElement('div');
    nativeContainer.className = 'vidply-player';
    const native = document.createElement('video');
    native.pause = vi.fn();
    Object.defineProperty(native, 'paused', { value: false, configurable: true });
    nativeContainer.appendChild(native);
    document.body.append(current.container, embed.container, nativeContainer);

    class TestPlayer {}
    TestPlayer.instances = [current, embed];
    Object.setPrototypeOf(current, TestPlayer.prototype);

    pauseOtherPlayers(current);

    expect(embed.pause).toHaveBeenCalledOnce();
    expect(native.pause).toHaveBeenCalledOnce();
  });

  it('reports provider volume changes when initial sync is allowed', () => {
    const player = {
      emit: vi.fn(),
      options: { onVolumeChange: vi.fn() },
      shouldSyncVolumeFromMedia: vi.fn(() => true)
    };

    notifyVolumeChange(player, 0.6);

    expect(player.emit).toHaveBeenCalledWith('volumechange', 0.6);
    expect(player.options.onVolumeChange).toHaveBeenCalledWith(0.6);
  });

  it('suppresses provider volume changes while initial settings are applied', () => {
    const player = {
      emit: vi.fn(),
      options: { onVolumeChange: vi.fn() },
      shouldSyncVolumeFromMedia: vi.fn(() => false)
    };

    notifyVolumeChange(player, 0.6);

    expect(player.emit).not.toHaveBeenCalled();
    expect(player.options.onVolumeChange).not.toHaveBeenCalled();
  });
});
