import { computeLayout, type LayoutSpec, type ScreenKind } from '@layout/index';
import { displayChangedEvent, fitCamera, getDisplay } from '@platform/display';
import { Scene } from 'phaser';
import { getGameConfig, getUrlFlags } from '../gameRegistry';

/** Registry key for the newest layout, read by the debug overlay and the layout report. */
export const layoutKey = 'layout';

/**
 * Base for every screen that follows the layout engine (RESPONSIVE.md section 4).
 * A subclass builds its objects in `create()`, then calls `startLayout()`.
 * `onLayout(spec)` runs once straight away and again after every viewport
 * change, so the scene moves its objects instead of restarting.
 */
export abstract class BaseScene extends Scene {
  /** Which kind of screen the layout engine should build. */
  protected abstract readonly screen: ScreenKind;
  private currentLayout?: LayoutSpec;

  /** The newest layout. Only valid after `startLayout()`. */
  protected get layout(): LayoutSpec {
    if (this.currentLayout === undefined) {
      throw new Error('startLayout() has not run yet.');
    }
    return this.currentLayout;
  }

  /** Render scale for text and other objects that keep their own resolution. */
  protected get renderScale(): number {
    return getDisplay(this.game).renderScale;
  }

  /** Places every object for the given layout. Called on start and on every viewport change. */
  protected abstract onLayout(spec: LayoutSpec): void;

  /** Lays the scene out now and on every later viewport change, until the scene shuts down. */
  protected startLayout(): void {
    this.relayout();
    this.game.events.on(displayChangedEvent, this.relayout);
    this.events.once('shutdown', () => this.game.events.off(displayChangedEvent, this.relayout));
  }

  /** Runs the layout again, for example after a settings change. */
  protected readonly relayout = (): void => {
    const display = getDisplay(this.game);
    fitCamera(this.cameras.main, display);
    const flags = getUrlFlags(this);
    const spec = computeLayout(
      {
        width: display.cssWidth,
        height: display.cssHeight,
        insets: display.insets,
        leftHanded: flags.leftHanded === true,
        largeText: flags.largeText === true,
        screen: this.screen,
      },
      getGameConfig(this).layout,
    );
    this.currentLayout = spec;
    this.registry.set(layoutKey, spec);
    this.onLayout(spec);
  };
}
